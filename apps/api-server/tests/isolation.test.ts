import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { testDatabase } from './database';

const dispose = testDatabase();
let prisma: typeof import('../src/lib/prisma').prisma;
let server: Server;
let base: string;
let token1: string;
let token2: string;
let rt1House: string;
const rt1User = 'rt1-admin';
const password = 'synthetic-password-12';
const b = {} as {
  house: string;
  emptyHouse: string;
  flat: string;
  flatBill: string;
  waterBill: string;
};

const entity = z.object({ id: z.string(), rtId: z.string() }).passthrough();
const entityResponse = z.object({ ok: z.literal(true), data: entity });
const rowsResponse = z.object({ ok: z.literal(true), data: z.array(entity) });
const tokenResponse = z.object({ ok: z.literal(true), data: z.object({ token: z.string() }) });
async function json<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  return schema.parse(await response.json());
}

async function request(bearer: string | null, route: string, method = 'GET', body?: unknown) {
  return fetch(`${base}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const as1 = (route: string, method = 'GET', body?: unknown) => request(token1, route, method, body);
const as2 = (route: string, method = 'GET', body?: unknown) => request(token2, route, method, body);

async function login(username: string, secret: string) {
  const response = await request(null, '/auth/login', 'POST', { username, password: secret });
  assert.equal(response.status, 200);
  return (await json(response, tokenResponse)).data.token;
}

async function createHousehold(bearer: string, body: unknown) {
  const response = await request(bearer, '/households', 'POST', body);
  assert.equal(response.status, 201);
  return (await json(response, entityResponse)).data;
}

async function snapshot(rtId: string) {
  const [rt, users, households, billTypes, billRecords] = await Promise.all([
    prisma.rt.findUnique({ where: { id: rtId } }),
    prisma.user.findMany({ where: { rtId }, orderBy: { id: 'asc' } }),
    prisma.household.findMany({ where: { rtId }, orderBy: { id: 'asc' } }),
    prisma.billType.findMany({ where: { rtId }, orderBy: { id: 'asc' } }),
    prisma.billRecord.findMany({ where: { rtId }, orderBy: { id: 'asc' } }),
  ]);
  return JSON.stringify({ rt, users, households, billTypes, billRecords });
}

before(async () => {
  ({ prisma } = await import('../src/lib/prisma'));
  const { createApp } = await import('../src/app');
  server = createApp().listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;

  await prisma.rt.createMany({ data: [
    { id: 'rt-1', name: 'RT Satu' },
    { id: 'rt-2', name: 'RT Dua' },
  ] });
  const hash = await bcrypt.hash(password, 12);
  await prisma.user.createMany({ data: [
    { id: rt1User, rtId: 'rt-1', username: rt1User, passwordHash: hash },
    { id: 'rt2-admin', rtId: 'rt-2', username: 'rt2-admin', passwordHash: hash },
  ] });
  token1 = await login(rt1User, password);
  token2 = await login('rt2-admin', password);

  rt1House = (await createHousehold(token1, { houseNumber: 'A-01', headOfFamily: 'Warga RT 1' })).id;
  b.house = (await createHousehold(token2, { houseNumber: 'A-01', headOfFamily: 'Warga RT 2' })).id;
  b.emptyHouse = (await createHousehold(token2, { houseNumber: 'A-02', headOfFamily: 'Kosong', status: 'Vacant' })).id;

  await prisma.billType.createMany({ data: [
    { id: 'rt1-flat', rtId: 'rt-1', name: 'Iuran Keamanan', chargeType: 'Flat', ratePerUnit: '100' },
    { id: 'rt1-water', rtId: 'rt-1', name: 'PDAM', chargeType: 'Variable', ratePerUnit: '10' },
    { id: 'rt2-flat', rtId: 'rt-2', name: 'Iuran Keamanan', chargeType: 'Flat', ratePerUnit: '100' },
    { id: 'rt2-water', rtId: 'rt-2', name: 'PDAM', chargeType: 'Variable', ratePerUnit: '10' },
  ] });
  b.flat = 'rt2-flat';

  assert.equal((await as1('/billing/initialize', 'POST', { period: '2026-12' })).status, 201);
  assert.equal((await as2('/billing/initialize', 'POST', { period: '2026-12' })).status, 201);
  assert.equal((await as2('/billing/initialize', 'POST', { period: '2027-02' })).status, 201);

  const rt2Bills = await prisma.billRecord.findMany({ where: { rtId: 'rt-2', periodMonth: '2026-12' } });
  b.flatBill = rt2Bills.find((row) => row.billTypeId === 'rt2-flat')!.id;
  b.waterBill = rt2Bills.find((row) => row.billTypeId === 'rt2-water')!.id;
});

after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
  dispose();
});

test('RT 1 cannot read, change or delete RT 2 by id', async () => {
  const before = await snapshot('rt-2');
  for (const [method, route, body] of [
    ['GET', `/households/${b.house}`],
    ['PUT', `/households/${b.house}`, { headOfFamily: 'Diubah' }],
    ['DELETE', `/households/${b.emptyHouse}`],
    ['PUT', `/bill-types/${b.flat}`, { ratePerUnit: '1' }],
    ['PUT', `/billing/meter/${b.waterBill}`, { initialMeter: 1, finalMeter: 2 }],
    ['PUT', `/billing/pay/${b.flatBill}`],
  ] as const) {
    assert.equal((await as1(route, method, body)).status, 404, `${method} ${route}`);
  }
  assert.equal(await snapshot('rt-2'), before);
});

test('lists, KPI and periods contain only the caller RT', async () => {
  const households = await json(await as1('/households'), rowsResponse);
  assert.ok(households.data.length > 0);
  assert.ok(households.data.every((row) => row.rtId === 'rt-1'));
  const billTypes = await json(await as1('/bill-types'), rowsResponse);
  assert.ok(billTypes.data.length > 0);
  assert.ok(billTypes.data.every((row) => row.rtId === 'rt-1'));
  const records = await json(await as1('/billing/records'), rowsResponse);
  assert.ok(records.data.length > 0);
  assert.ok(records.data.every((row) => row.rtId === 'rt-1'));
  const dashboard = await json(await as1('/dashboard?period=2026-12'), z.object({
    ok: z.literal(true), data: z.object({ totalCount: z.number() }).passthrough(),
  }));
  assert.equal(dashboard.data.totalCount, 2);
  const periods = await json(await as1('/dashboard/periods'), z.object({
    ok: z.literal(true), data: z.array(z.string()),
  }));
  assert.deepEqual(periods.data, ['2026-12']);
  const rt2Periods = await json(await as2('/dashboard/periods'), z.object({
    ok: z.literal(true), data: z.array(z.string()),
  }));
  assert.deepEqual(rt2Periods.data, ['2027-02', '2026-12']);
});

test('reset in RT 1 keeps RT 2 bills for the same period', async () => {
  const before = await snapshot('rt-2');
  const response = await as1('/billing/reset/2026-12', 'DELETE');
  assert.equal(response.status, 200);
  const result = await json(response, z.object({
    ok: z.literal(true), data: z.object({ periodMonth: z.string(), deleted: z.number() }),
  }));
  assert.equal(result.data.deleted, 2);
  assert.equal(await snapshot('rt-2'), before);
});

test('rtId in body or query is ignored', async () => {
  const created = await as1('/households', 'POST', { rtId: 'rt-2', houseNumber: 'A-09', headOfFamily: 'X' });
  assert.equal(created.status, 201);
  const { data } = await json(created, entityResponse);
  assert.equal(data.rtId, 'rt-1');
  const stored = await prisma.household.findUniqueOrThrow({ where: { id: data.id } });
  assert.equal(stored.rtId, 'rt-1');
  const listed = await json(await as1('/households?rtId=rt-2'), rowsResponse);
  assert.ok(listed.data.every((row) => row.rtId === 'rt-1'));
  assert.ok(listed.data.some((row) => row.id === data.id));
});

test('RT 1 and RT 2 can each create a bill type with the same name', async () => {
  const body = { name: 'Kas RT', chargeType: 'Flat', ratePerUnit: '10000', unit: null };
  const first = await as1('/bill-types', 'POST', body);
  assert.equal(first.status, 201);
  const second = await as2('/bill-types', 'POST', body);
  assert.equal(second.status, 201);
  const rt1 = await json(first, entityResponse);
  const rt2 = await json(second, entityResponse);
  assert.equal(rt1.data.rtId, 'rt-1');
  assert.equal(rt2.data.rtId, 'rt-2');
  assert.notEqual(rt1.data.id, rt2.data.id);
  assert.equal((await as1('/bill-types', 'POST', body)).status, 409);
});

test('database rejects a bill mixing two RTs', async () => {
  const baseData = {
    periodMonth: '2030-01', ratePerUnitSnapshot: '1', chargeTypeSnapshot: 'Flat', totalAmount: '1',
  };
  await assert.rejects(
    prisma.billRecord.create({
      data: { ...baseData, id: 'mixed-type', rtId: 'rt-1', householdId: rt1House, billTypeId: b.flat },
    }),
    { code: 'P2003' }
  );
  await assert.rejects(
    prisma.billRecord.create({
      data: { ...baseData, id: 'mixed-house', rtId: 'rt-2', householdId: rt1House, billTypeId: b.flat },
    }),
    { code: 'P2003' }
  );
});

test('renaming RT 1 leaves RT 2 unchanged and allows equal names', async () => {
  const before = await snapshot('rt-2');
  const profileSchema = z.object({
    ok: z.literal(true),
    data: z.object({ id: z.string(), name: z.string(), username: z.string() }),
  });
  const profile = await json(await as1('/rt'), profileSchema);
  assert.deepEqual(profile.data, { id: 'rt-1', name: 'RT Satu', username: rt1User });

  const renamed = await as1('/rt', 'PUT', { name: 'RT Dua' });
  assert.equal(renamed.status, 200);
  const renamedBody = await json(renamed, profileSchema);
  assert.deepEqual(renamedBody.data, { id: 'rt-1', name: 'RT Dua', username: rt1User });
  assert.equal(await snapshot('rt-2'), before);

  const rt2 = await json(await as2('/rt'), profileSchema);
  assert.deepEqual(rt2.data, { id: 'rt-2', name: 'RT Dua', username: 'rt2-admin' });

  const invalid = await as1('/rt', 'PUT', { name: 'RT https://x.id' });
  assert.equal(invalid.status, 400);
  const unchanged = await json(await as1('/rt'), profileSchema);
  assert.equal(unchanged.data.name, 'RT Dua');

  assert.equal((await request(null, '/rt')).status, 401);
});

test('stale sessionVersion and tokens without it are rejected', async () => {
  await prisma.user.update({ where: { id: rt1User }, data: { sessionVersion: { increment: 1 } } });
  assert.equal((await as1('/households')).status, 401);
  const withoutVersion = jwt.sign(
    { userId: rt1User, username: rt1User, role: 'admin' },
    process.env.JWT_SECRET!, { expiresIn: '1h' }
  );
  assert.equal((await request(withoutVersion, '/households')).status, 401);
  const stale = jwt.sign(
    { userId: rt1User, username: rt1User, role: 'admin', sessionVersion: 0 },
    process.env.JWT_SECRET!, { expiresIn: '1h' }
  );
  assert.equal((await request(stale, '/households')).status, 401);
  const relogin = await request(null, '/auth/login', 'POST', { username: rt1User, password });
  assert.equal(relogin.status, 200);
  token1 = (await json(relogin, tokenResponse)).data.token;
  assert.equal((await as1('/households')).status, 200);
});

test('overdue status and arrears stay isolated per RT', async () => {
  await prisma.rt.createMany({ data: [
    { id: 'rt-overdue-1', name: 'RT Overdue 1' },
    { id: 'rt-overdue-2', name: 'RT Overdue 2' },
  ] });
  const hash = await bcrypt.hash(password, 12);
  await prisma.user.createMany({ data: [
    { id: 'overdue-user-1', rtId: 'rt-overdue-1', username: 'overdue-user-1', passwordHash: hash },
    { id: 'overdue-user-2', rtId: 'rt-overdue-2', username: 'overdue-user-2', passwordHash: hash },
  ] });
  await prisma.household.createMany({ data: [
    { id: 'overdue-house-1', rtId: 'rt-overdue-1', houseNumber: 'OV-01', headOfFamily: 'Warga Overdue 1' },
    { id: 'overdue-house-2', rtId: 'rt-overdue-2', houseNumber: 'OV-01', headOfFamily: 'Warga Overdue 2' },
  ] });
  await prisma.billType.createMany({ data: [
    { id: 'overdue-flat-1', rtId: 'rt-overdue-1', name: 'Overdue Flat', chargeType: 'Flat', ratePerUnit: '100' },
    { id: 'overdue-water-1', rtId: 'rt-overdue-1', name: 'Overdue Water', chargeType: 'Variable', ratePerUnit: '10' },
    { id: 'overdue-flat-2', rtId: 'rt-overdue-2', name: 'Overdue Flat', chargeType: 'Flat', ratePerUnit: '100' },
    { id: 'overdue-water-2', rtId: 'rt-overdue-2', name: 'Overdue Water', chargeType: 'Variable', ratePerUnit: '10' },
  ] });
  const overdueToken1 = await login('overdue-user-1', password);
  const overdueToken2 = await login('overdue-user-2', password);
  const asOverdue1 = (route: string, method = 'GET', body?: unknown) => request(overdueToken1, route, method, body);
  const asOverdue2 = (route: string, method = 'GET', body?: unknown) => request(overdueToken2, route, method, body);

  assert.equal((await asOverdue1('/billing/initialize', 'POST', { period: '2020-01' })).status, 201);
  assert.equal((await asOverdue2('/billing/initialize', 'POST', { period: '2020-01' })).status, 201);
  const billRows = z.object({
    ok: z.literal(true),
    data: z.array(z.object({
      id: z.string(), rtId: z.string(), billTypeId: z.string(), paymentStat: z.string(),
    })),
  });
  const kpiSchema = z.object({
    ok: z.literal(true),
    data: z.object({
      totalBilled: z.number(), totalCollected: z.number(), totalArrears: z.number(),
      paidCount: z.number(), pendingCount: z.number(), overdueCount: z.number(), totalCount: z.number(),
    }),
  });
  const rt1Records = await json(await asOverdue1('/billing/records?period=2020-01'), billRows);
  const rt2Records = await json(await asOverdue2('/billing/records?period=2020-01'), billRows);
  assert.equal(rt1Records.data.length, 2);
  assert.equal(rt2Records.data.length, 2);
  assert.ok(rt1Records.data.every((row) => row.rtId === 'rt-overdue-1' && row.paymentStat === 'Overdue'));
  assert.ok(rt2Records.data.every((row) => row.rtId === 'rt-overdue-2' && row.paymentStat === 'Overdue'));
  const rt1Kpi = await json(await asOverdue1('/dashboard?period=2020-01'), kpiSchema);
  const rt2Kpi = await json(await asOverdue2('/dashboard?period=2020-01'), kpiSchema);
  assert.equal(rt1Kpi.data.totalBilled, 100);
  assert.equal(rt1Kpi.data.totalArrears, 100);
  assert.equal(rt1Kpi.data.overdueCount, 2);
  assert.equal(rt2Kpi.data.totalBilled, 100);
  assert.equal(rt2Kpi.data.totalArrears, 100);
  assert.equal(rt2Kpi.data.overdueCount, 2);

  const rt1Flat = rt1Records.data.find((row) => row.billTypeId === 'overdue-flat-1')!;
  const rt2Flat = rt2Records.data.find((row) => row.billTypeId === 'overdue-flat-2')!;
  assert.equal((await asOverdue1(`/billing/pay/${rt1Flat.id}`, 'PUT')).status, 200);
  const rt1After = await json(await asOverdue1('/dashboard?period=2020-01'), kpiSchema);
  const rt2After = await json(await asOverdue2('/dashboard?period=2020-01'), kpiSchema);
  assert.equal(rt1After.data.totalArrears, 0);
  assert.equal(rt1After.data.totalCollected, 100);
  assert.equal(rt1After.data.paidCount, 1);
  assert.equal(rt1After.data.overdueCount, 1);
  assert.equal(rt2After.data.totalArrears, 100);
  assert.equal(rt2After.data.totalCollected, 0);
  assert.equal(rt2After.data.paidCount, 0);
  assert.equal(rt2After.data.overdueCount, 2);
  const rt2Stored = await prisma.billRecord.findUniqueOrThrow({ where: { id: rt2Flat.id } });
  assert.equal(rt2Stored.paymentStat, 'Pending');
});

test('cross-RT identifiers return the same 404 as nonexistent identifiers without mutating the owner RT', async () => {
  const before = await snapshot('rt-2');
  const cases: Array<{ method: string; route: string; missing: string; body?: unknown }> = [
    { method: 'GET', route: `/households/${b.house}`, missing: '/households/nonexistent-id' },
    { method: 'PUT', route: `/households/${b.house}`, missing: '/households/nonexistent-id', body: { headOfFamily: 'Diubah' } },
    { method: 'DELETE', route: `/households/${b.emptyHouse}`, missing: '/households/nonexistent-id' },
    { method: 'PUT', route: `/bill-types/${b.flat}`, missing: '/bill-types/nonexistent-id', body: { ratePerUnit: '1' } },
    {
      method: 'PUT',
      route: `/billing/meter/${b.waterBill}`,
      missing: '/billing/meter/nonexistent-id',
      body: { initialMeter: 1, finalMeter: 2 },
    },
    { method: 'PUT', route: `/billing/pay/${b.flatBill}`, missing: '/billing/pay/nonexistent-id' },
  ];
  for (const probe of cases) {
    const cross = await as1(probe.route, probe.method, probe.body);
    assert.equal(cross.status, 404, `${probe.method} ${probe.route}`);
    const crossBody = (await cross.json()) as Record<string, unknown>;
    assert.deepEqual(Object.keys(crossBody).sort(), ['error', 'ok']);
    const missing = await as1(probe.missing, probe.method, probe.body);
    assert.equal(missing.status, 404, `${probe.method} ${probe.missing}`);
    assert.deepEqual(await missing.json(), crossBody, `${probe.method} ${probe.route} must not reveal existence`);
  }
  assert.equal(await snapshot('rt-2'), before);
});

test('period queries and reset stay within the caller RT', async () => {
  const rt2Before = await snapshot('rt-2');
  const rt1Feb = await json(await as1('/billing/records?period=2027-02'), rowsResponse);
  assert.deepEqual(rt1Feb.data, []);
  const rt1FebKpi = await json(await as1('/dashboard?period=2027-02'), z.object({
    ok: z.literal(true),
    data: z.object({ totalCount: z.number(), totalBilled: z.number() }).passthrough(),
  }));
  assert.equal(rt1FebKpi.data.totalCount, 0);
  assert.equal(rt1FebKpi.data.totalBilled, 0);
  const reset = await as1('/billing/reset/2027-02', 'DELETE');
  assert.equal(reset.status, 200);
  const resetBody = await json(reset, z.object({
    ok: z.literal(true), data: z.object({ periodMonth: z.string(), deleted: z.number() }),
  }));
  assert.equal(resetBody.data.deleted, 0);
  assert.equal(await snapshot('rt-2'), rt2Before);
  const rt2Feb = await json(await as2('/billing/records?period=2027-02'), rowsResponse);
  assert.ok(rt2Feb.data.length > 0);
  assert.ok(rt2Feb.data.every((row) => row.rtId === 'rt-2'));
});
