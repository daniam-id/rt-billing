import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import jwt from 'jsonwebtoken';
import { testDatabase } from './database';
import { race } from './workers';

const dispose = testDatabase();
let prisma: typeof import('../src/lib/prisma').prisma;
let billing: typeof import('../src/services/billing.service');
let dashboard: typeof import('../src/services/dashboard.service');
let households: typeof import('../src/services/household.service');
let server: Server;
let base: string;
const actor = { userId: 'test-actor', username: 'bendahara@contoh.id', role: 'admin' };
const rt = 'rt-test';

before(async () => {
  ({ prisma } = await import('../src/lib/prisma'));
  billing = await import('../src/services/billing.service');
  dashboard = await import('../src/services/dashboard.service');
  households = await import('../src/services/household.service');
  const { createApp } = await import('../src/app');
  server = createApp().listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  await prisma.rt.create({ data: { id: rt, name: 'RT Test' } });
  await prisma.user.createMany({ data: [
    { id: actor.userId, rtId: rt, username: actor.username },
    { id: 'viewer', rtId: rt, username: 'warga@contoh.id', role: 'viewer' },
  ] });
  await prisma.household.createMany({ data: ['A-12', 'A-3', 'A-27'].map((houseNumber) => ({ id: houseNumber, rtId: rt, houseNumber, headOfFamily: `Warga ${houseNumber}` })) });
  await prisma.billType.createMany({ data: [
    { id: 'flat', rtId: rt, name: 'Keamanan', chargeType: 'Flat', ratePerUnit: '50000' },
    { id: 'water', rtId: rt, name: 'PDAM', chargeType: 'Variable', ratePerUnit: '3500.5', unit: 'm3' },
  ] });
});
after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect(); dispose();
});

const bill = (periodMonth: string, householdId: string, billTypeId: string) =>
  prisma.billRecord.findUniqueOrThrow({ where: { householdId_billTypeId_periodMonth: { householdId, billTypeId, periodMonth } } });

async function request(route: string, method: string, body?: unknown, userId: string | null = actor.userId) {
  const token = userId && jwt.sign({ userId, username: userId, role: 'admin', sessionVersion: 0 }, process.env.JWT_SECRET!, { expiresIn: '1h' });
  const response = await fetch(`${base}${route}`, {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() as { ok: boolean; data: never; error: string } };
}

test('voiding keeps the original payment in history and every total consistent', async () => {
  const period = '2099-01';
  await billing.initializePeriod(rt, period);
  const water = await bill(period, 'A-3', 'water');
  await billing.updateMeter(rt, water.id, { initialMeter: 10, finalMeter: 13 });
  const before = await dashboard.getDashboard(rt, period);
  const paid = await billing.markPaid(rt, water.id, actor);
  await billing.markPaid(rt, water.id, actor);

  const response = await request(`/billing/void/${water.id}`, 'POST', { reason: '  Salah pilih rumah  ' });
  assert.equal(response.status, 200);
  const after = await bill(period, 'A-3', 'water');
  assert.deepEqual([after.paymentStat, after.paidAt, after.totalAmount.toString(), after.initialMeter, after.finalMeter], ['Pending', null, '10501.5', 10, 13]);
  assert.deepEqual(await dashboard.getDashboard(rt, period), before);

  const second = await billing.markPaid(rt, water.id, actor);
  const events = await prisma.paymentEvent.findMany({ where: { billRecordId: water.id }, orderBy: { createdAt: 'asc' } });
  assert.deepEqual(events.map((e) => [e.type, e.statusBefore, e.statusAfter, e.amount.toString(), e.reason, e.actorId, e.actorName]), [
    ['Paid', 'Pending', 'Paid', '10501.5', null, actor.userId, actor.username],
    ['Voided', 'Paid', 'Pending', '10501.5', 'Salah pilih rumah', actor.userId, actor.username],
    ['Paid', 'Pending', 'Paid', '10501.5', null, actor.userId, actor.username],
  ]);
  assert.deepEqual(events.map((e) => e.paidAt), [paid.paidAt, paid.paidAt, second.paidAt]);
  const kpi = await dashboard.getDashboard(rt, period);
  const recorded = events.reduce((sum, e) => sum + (e.type === 'Paid' ? 1 : -1) * Number(e.amount), 0);
  assert.equal(kpi.totalCollected, recorded);

  const history = await request(`/billing/events?period=${period}`, 'GET');
  assert.equal(history.status, 200);
  assert.equal((history.body.data as unknown[]).length, 3);
});

test('an overdue bill returns to overdue after its payment is voided', async () => {
  await billing.initializePeriod(rt, '2020-01');
  const flat = await bill('2020-01', 'A-3', 'flat');
  await billing.markPaid(rt, flat.id, actor);
  assert.equal((await billing.voidPayment(rt, flat.id, actor, { reason: 'Uang belum diterima' })).paymentStat, 'Overdue');
  assert.equal((await dashboard.getDashboard(rt, '2020-01')).totalArrears, 150000);
  await assert.rejects(billing.resetPeriod(rt, '2020-01'), { status: 409 });
  assert.equal(await prisma.billRecord.count({ where: { periodMonth: '2020-01' } }), 6);
});

test('the server requires a reason, a paid bill and an authorised officer', async () => {
  const flat = await bill('2099-01', 'A-12', 'flat');
  const unpaid = await request(`/billing/void/${flat.id}`, 'POST', { reason: 'Belum lunas' });
  assert.equal(unpaid.status, 409);
  await billing.markPaid(rt, flat.id, actor);
  for (const body of [undefined, {}, { reason: '' }, { reason: '    ' }, { reason: 'abcd' }, { reason: 'x'.repeat(501) }, { reason: 'Alasan sah', actorId: 'viewer' }]) {
    assert.equal((await request(`/billing/void/${flat.id}`, 'POST', body)).status, 400, JSON.stringify(body));
  }
  assert.equal((await request(`/billing/void/${flat.id}`, 'POST', { reason: 'Tanpa masuk' }, null)).status, 401);
  // The token claims admin; the role stored in the database decides.
  assert.equal((await request(`/billing/void/${flat.id}`, 'POST', { reason: 'Bukan pengurus' }, 'viewer')).status, 403);
  assert.equal((await request(`/billing/pay/${(await bill('2099-01', 'A-27', 'flat')).id}`, 'PUT', undefined, 'viewer')).status, 403);
  assert.equal((await request('/billing/void/none', 'POST', { reason: 'Tidak ada' })).status, 404);
  assert.equal((await bill('2099-01', 'A-12', 'flat')).paymentStat, 'Paid');
});

test('payment and history are written together or not at all', async () => {
  const flat = await bill('2099-01', 'A-12', 'flat');
  await assert.rejects(billing.voidPayment(rt, flat.id, { ...actor, userId: 'missing-user' }, { reason: 'Gagal mencatat' }));
  assert.equal((await bill('2099-01', 'A-12', 'flat')).paymentStat, 'Paid');
  const pending = await bill('2099-01', 'A-27', 'flat');
  await assert.rejects(billing.markPaid(rt, pending.id, { ...actor, userId: 'missing-user' }));
  assert.equal((await bill('2099-01', 'A-27', 'flat')).paymentStat, 'Pending');
});

test('history rejects edits, deletion and a void without a reason inside the database', async () => {
  const event = await prisma.paymentEvent.findFirstOrThrow({ where: { type: 'Voided' } });
  await assert.rejects(prisma.paymentEvent.update({ where: { id: event.id }, data: { reason: 'Diubah' } }));
  await assert.rejects(prisma.paymentEvent.delete({ where: { id: event.id } }));
  await assert.rejects(prisma.$executeRaw`DELETE FROM "PaymentEvent"`);
  const { id, ...copy } = event;
  await assert.rejects(prisma.paymentEvent.create({ data: { ...copy, id: `${id}-2`, reason: ' ' } }));
  assert.deepEqual(await prisma.paymentEvent.findUnique({ where: { id: event.id } }), event);
});

test('concurrent voids record exactly one cancellation', async () => {
  const flat = await bill('2099-01', 'A-12', 'flat');
  const results = await race([1, 2, 3].map(() => ({ operation: 'void' as const, target: flat.id })));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409, 409]);
  assert.equal(await prisma.paymentEvent.count({ where: { billRecordId: flat.id, type: 'Voided' } }), 1);
});

test('opening meters come from the latest earlier period and late households join at the period rate', async () => {
  await billing.initializePeriod(rt, '2099-03');
  const water = await bill('2099-03', 'A-3', 'water');
  assert.deepEqual([water.initialMeter, water.finalMeter, water.totalAmount.toString()], [13, null, '0']);
  assert.equal((await bill('2099-03', 'A-12', 'water')).initialMeter, null);
  assert.equal((await bill('2099-03', 'A-3', 'flat')).initialMeter, null);
  const paid = await billing.markPaid(rt, (await bill('2099-03', 'A-3', 'flat')).id, actor);

  await prisma.billType.update({ where: { id: 'flat' }, data: { ratePerUnit: '99000' } });
  await prisma.billType.create({ data: { id: 'new', rtId: rt, name: 'Kas', chargeType: 'Flat', ratePerUnit: '10000' } });
  await prisma.household.createMany({ data: [
    { id: 'late', rtId: rt, houseNumber: 'B-1', headOfFamily: 'Warga baru' },
    { id: 'empty', rtId: rt, houseNumber: 'B-2', headOfFamily: 'Kosong', status: 'Vacant' },
  ] });
  const first = await request('/billing/complete', 'POST', { period: '2099-03' });
  assert.deepEqual([first.status, first.body.data], [200, { periodMonth: '2099-03', created: 2, households: 1 }]);
  assert.equal((await bill('2099-03', 'late', 'flat')).totalAmount.toString(), '50000');
  assert.equal(await prisma.billRecord.count({ where: { periodMonth: '2099-03', billTypeId: 'new' } }), 0);
  assert.deepEqual(await prisma.billRecord.findUnique({ where: { id: paid.id } }), paid);
  assert.equal((await billing.completePeriod(rt, '2099-03')).created, 0);
  await assert.rejects(billing.completePeriod(rt, '2099-09'), { status: 409 });
});

test('houses are listed in walking order', async () => {
  const expected = ['A-3', 'A-12', 'A-27', 'B-1', 'B-2'];
  assert.deepEqual((await households.listHouseholds(rt)).map((h) => h.houseNumber), expected);
  const rows = await billing.listRecords(rt, '2099-03');
  assert.deepEqual([...new Set(rows.map((r) => r.household.houseNumber))], expected.slice(0, 4));
});
