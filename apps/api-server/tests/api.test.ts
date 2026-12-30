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
let token: string;
const envelope = z.object({ ok: z.boolean() });
const entity = z.object({
  id: z.string(), ratePerUnit: z.string().optional(), isActive: z.boolean().optional(),
  paymentStat: z.string().optional(), totalAmount: z.string().optional(), paidAt: z.string().nullable().optional(),
}).passthrough();
const entityResponse = z.object({ ok: z.literal(true), data: entity });
const rowsResponse = z.object({ ok: z.literal(true), data: z.array(entity) });
async function json<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  return schema.parse(await response.json());
}

before(async () => {
  ({ prisma } = await import('../src/lib/prisma'));
  const { createApp } = await import('../src/app');
  server = createApp().listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  await prisma.rt.create({ data: { id: 'rt-test', name: 'RT Test' } });
  await prisma.user.create({ data: { id: 'test-admin', rtId: 'rt-test', username: 'synthetic-admin', passwordHash: await bcrypt.hash('synthetic-password', 12) } });
  await prisma.user.create({ data: { id: 'email-admin', rtId: 'rt-test', username: 'pengurus@contoh.id', passwordHash: await bcrypt.hash('synthetic-password', 12) } });
  await prisma.user.create({ data: { id: 'no-password', rtId: 'rt-test', username: 'no-password', passwordHash: null } });
  await prisma.billType.createMany({ data: [
    { id: 'flat', rtId: 'rt-test', name: 'Test Flat', chargeType: 'Flat', ratePerUnit: '100.25' },
    { id: 'water', rtId: 'rt-test', name: 'Test Water', chargeType: 'Variable', ratePerUnit: '0.1' },
  ] });
});
after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect(); dispose();
});

async function request(route: string, method = 'GET', body?: unknown, bearer: string | null = token) {
  return fetch(`${base}${route}`, {
    method, headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

test('login validates credentials and protected routes reject missing, expired and invalid tokens', async () => {
  for (const body of [{}, { username: 'synthetic-admin', password: 'wrong' }, { username: 'absent', password: 'wrong' }]) {
    const response = await request('/auth/login', 'POST', body, null);
    assert.equal(response.status, 'username' in body ? 401 : 400);
    assert.equal((await json(response, envelope)).ok, false);
  }
  const wrong = await request('/auth/login', 'POST', { username: 'synthetic-admin', password: 'wrong' }, null);
  const wrongBody = await json(wrong, z.object({ ok: z.literal(false), error: z.string() }));
  const noPassword = await request('/auth/login', 'POST', { username: 'no-password', password: 'synthetic-password' }, null);
  assert.equal(noPassword.status, 401);
  assert.deepEqual(await json(noPassword, z.object({ ok: z.literal(false), error: z.string() })), wrongBody);
  const response = await request('/auth/login', 'POST', { username: 'synthetic-admin', password: 'synthetic-password' }, null);
  assert.equal(response.status, 200);
  const result = await json(response, z.object({ ok: z.literal(true), data: z.object({
    token: z.string(), user: z.object({ username: z.string() }).passthrough(),
  }) }));
  token = result.data.token;
  assert.equal(result.ok, true);
  assert.equal(result.data.user.username, 'synthetic-admin');
  assert.equal(result.data.user.passwordHash, undefined);
  const expired = jwt.sign({ userId: 'test-admin', username: 'synthetic-admin', role: 'admin', sessionVersion: 0 }, process.env.JWT_SECRET!, { expiresIn: -1 });
  const missingClaims = jwt.sign({ role: 'admin' }, process.env.JWT_SECRET!, { expiresIn: '1h' });
  for (const bearer of [null, 'invalid', expired, missingClaims]) {
    for (const [route, method, body] of [
      ['/households', 'GET'], ['/bill-types', 'GET'], ['/bill-types/flat', 'PUT', { ratePerUnit: '1' }],
      ['/billing/records', 'GET'], ['/billing/initialize', 'POST', { period: '2026-12' }],
      ['/billing/reset/2026-12', 'DELETE'], ['/billing/pay/missing', 'PUT'],
      ['/billing/meter/missing', 'PUT', { initialMeter: 0, finalMeter: 1 }], ['/dashboard?period=2026-12', 'GET'],
    ] as const) {
      const denied = await request(route, method, body, bearer);
      assert.equal(denied.status, 401, route);
      assert.equal((await json(denied, envelope)).ok, false);
    }
  }
});

test('login normalizes email usernames and keeps legacy usernames unchanged', async () => {
  const email = await request('/auth/login', 'POST', { username: ' Pengurus@Contoh.ID ', password: 'synthetic-password' }, null);
  assert.equal(email.status, 200);
  const result = await json(email, z.object({ ok: z.literal(true), data: z.object({
    token: z.string(), user: z.object({ username: z.string() }).passthrough(),
  }) }));
  assert.equal(result.data.user.username, 'pengurus@contoh.id');
  const legacy = await request('/auth/login', 'POST', { username: 'synthetic-admin', password: 'synthetic-password' }, null);
  assert.equal(legacy.status, 200);
});

test('household CRUD preserves Restrict and reports conflicts and missing IDs', async () => {
  const created = await request('/households', 'POST', { houseNumber: 'SYN-1', headOfFamily: 'Synthetic' });
  assert.equal(created.status, 201);
  const { data: household } = await json(created, entityResponse);
  assert.equal((await request('/households', 'POST', { houseNumber: 'SYN-1', headOfFamily: 'Duplicate' })).status, 409);
  assert.equal((await request(`/households/${household.id}`, 'PUT', { status: 'Vacant' })).status, 200);
  assert.equal((await request(`/households/${household.id}`)).status, 200);
  assert.equal((await request(`/households/${household.id}`, 'DELETE')).status, 204);
  assert.equal((await request(`/households/${household.id}`)).status, 404);
  const second = await request('/households', 'POST', { houseNumber: 'SYN-2', headOfFamily: 'Ledger fixture' });
  const { data: linked } = await json(second, entityResponse);
  assert.equal((await request('/billing/initialize', 'POST', { period: '2026-12' })).status, 201);
  const restricted = await request(`/households/${linked.id}`, 'DELETE');
  assert.equal(restricted.status, 409);
  assert.equal((await json(restricted, envelope)).ok, false);
  assert.ok(await prisma.household.findUnique({ where: { id: linked.id } }));
});

test('period query/body/path inputs reject invalid months, arrays and objects', async () => {
  for (const suffix of ['2026-00', '2026-13', '2026-1', '', '2026-12x', '2026-12&period=2026-11', '2026-12&period[]=2026-11']) {
    for (const route of [`/billing/records?period=${suffix}`, `/dashboard?period=${suffix}`]) {
      assert.equal((await request(route)).status, 400, route);
    }
  }
  assert.equal((await request('/billing/records?period[x]=2026-12')).status, 400);
  for (const period of ['2026-00', '2026-13', ['2026-12'], { value: '2026-12' }]) {
    assert.equal((await request('/billing/initialize', 'POST', { period })).status, 400);
  }
  assert.equal((await request('/billing/reset/2026-13', 'DELETE')).status, 400);
});

test('tariff API rereads changes, validates bounds and forbids retroactive metadata writes', async () => {
  const list = await request('/bill-types');
  assert.equal(list.status, 200);
  assert.equal((await json(list, rowsResponse)).data.length, 2);
  for (const body of [
    {}, { ratePerUnit: '-1' }, { ratePerUnit: '0.001' }, { ratePerUnit: '1000000000' },
    { ratePerUnit: 'NaN' }, { ratePerUnit: 'Infinity' }, { ratePerUnit: [] },
    { isActive: 'true' }, { chargeType: 'Flat', ratePerUnit: '5' }, { name: 'Changed' },
  ]) {
    assert.equal((await request('/bill-types/water', 'PUT', body)).status, 400, JSON.stringify(body));
    assert.equal((await prisma.billType.findUniqueOrThrow({ where: { id: 'water' } })).ratePerUnit.toString(), '0.1');
  }
  assert.equal((await request('/bill-types/missing', 'PUT', { isActive: false })).status, 404);
  const update = await request('/bill-types/water', 'PUT', { ratePerUnit: '1.25', isActive: false });
  assert.equal(update.status, 200);
  assert.equal((await json(update, entityResponse)).data.ratePerUnit, '1.25');
  const saved = (await json(await request('/bill-types'), rowsResponse)).data.find((row) => row.id === 'water');
  assert.ok(saved);
  assert.equal(saved.ratePerUnit, '1.25');
  assert.equal(saved.isActive, false);
  const rows = await prisma.billRecord.findMany({ where: { billTypeId: 'water' } });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].ratePerUnitSnapshot.toString(), '0.1');
  assert.equal((await request('/bill-types/water', 'PUT', { isActive: true })).status, 200);
  assert.equal((await request('/billing/initialize', 'POST', { period: '2027-01' })).status, 201);
  assert.equal((await prisma.billRecord.findFirstOrThrow({ where: { billTypeId: 'water', periodMonth: '2027-01' } })).ratePerUnitSnapshot.toString(), '1.25');
});

test('bill type creation validates and stays unique per RT', async () => {
  const body = { name: ' Kas RT ', chargeType: 'Flat', ratePerUnit: '10000', unit: null };
  const created = await request('/bill-types', 'POST', body);
  assert.equal(created.status, 201);
  const { data } = await json(created, entityResponse);
  assert.equal(data.name, 'Kas RT');
  assert.equal(data.isActive, true);
  const duplicate = await request('/bill-types', 'POST', body);
  assert.equal(duplicate.status, 409);
  assert.equal((await json(duplicate, z.object({ ok: z.literal(false), error: z.string() }))).error, 'Nama iuran sudah dipakai');
  for (const bad of [{ name: ' ' }, { name: 'x'.repeat(101) }, { chargeType: 'Lain' }, { ratePerUnit: '-1' }, { ratePerUnit: '0.001' }])
    assert.equal((await request('/bill-types', 'POST', { ...body, name: 'Baru', ...bad })).status, 400);
});

test('payment response and GET records confirm a lost-response replay without changing ledger', async () => {
  const row = await prisma.billRecord.findFirstOrThrow({ where: { billTypeId: 'water', periodMonth: '2026-12' } });
  assert.equal((await request(`/billing/pay/${row.id}`, 'PUT', { expectedAmount: '0' })).status, 400);
  for (const body of [{}, { initialMeter: 1 }, { initialMeter: -1, finalMeter: 2 }, { initialMeter: 1, finalMeter: 0 }, { initialMeter: 0.5, finalMeter: 1 }]) {
    assert.equal((await request(`/billing/meter/${row.id}`, 'PUT', body)).status, 400);
  }
  assert.equal((await request(`/billing/meter/${row.id}`, 'PUT', { initialMeter: 10, finalMeter: 13 })).status, 200);
  const expectedAmount = '0.3';
  const paidResponse = await request(`/billing/pay/${row.id}`, 'PUT', { expectedAmount });
  assert.equal(paidResponse.status, 200);
  const { data: paid } = await json(paidResponse, entityResponse);
  assert.equal(paid.id, row.id);
  assert.equal(paid.paymentStat, 'Paid');
  assert.equal(paid.totalAmount, '0.3');
  assert.ok(paid.paidAt);
  const replay = await request(`/billing/pay/${row.id}`, 'PUT', { expectedAmount });
  assert.deepEqual((await json(replay, entityResponse)).data, { ...paid, alreadyPaid: true });
  const confirmed = (await json(await request('/billing/records?period=2026-12'), rowsResponse)).data.find((r) => r.id === row.id);
  assert.ok(confirmed);
  assert.equal(confirmed.totalAmount, paid.totalAmount);
  assert.equal(confirmed.paidAt, paid.paidAt);
  assert.equal(confirmed.ratePerUnitSnapshot, '0.1');
  assert.equal(confirmed.chargeTypeSnapshot, 'Variable');
  assert.equal((await request(`/billing/meter/${row.id}`, 'PUT', { initialMeter: 0, finalMeter: 1 })).status, 409);
  assert.equal((await request('/billing/reset/2026-12', 'DELETE')).status, 400);
  assert.equal((await request('/billing/reset/2027-01', 'DELETE')).status, 200);
  assert.equal((await request('/billing/pay/missing', 'PUT', { expectedAmount: '0' })).status, 404);
});

test('API records, meter updates and KPI expose the same overdue status', async () => {
  const rt = await prisma.rt.create({ data: { id: 'rt-overdue-api', name: 'RT Overdue API' } });
  await prisma.user.create({
    data: {
      id: 'overdue-admin', rtId: rt.id, username: 'overdue-admin',
      passwordHash: await bcrypt.hash('synthetic-password', 12),
    },
  });
  await prisma.household.create({
    data: { id: 'overdue-house', rtId: rt.id, houseNumber: 'OV-01', headOfFamily: 'Synthetic Overdue' },
  });
  await prisma.billType.createMany({ data: [
    { id: 'overdue-flat', rtId: rt.id, name: 'Overdue Flat', chargeType: 'Flat', ratePerUnit: '100.25' },
    { id: 'overdue-water', rtId: rt.id, name: 'Overdue Water', chargeType: 'Variable', ratePerUnit: '1.25' },
  ] });
  const login = await request('/auth/login', 'POST', { username: 'overdue-admin', password: 'synthetic-password' }, null);
  assert.equal(login.status, 200);
  const overdueToken = (await json(login, z.object({
    ok: z.literal(true), data: z.object({ token: z.string() }),
  }))).data.token;
  const overdueRequest = (route: string, method = 'GET', body?: unknown) =>
    request(route, method, body, overdueToken);

  assert.equal((await overdueRequest('/billing/initialize', 'POST', { period: '2020-01' })).status, 201);
  const past = await json(await overdueRequest('/billing/records?period=2020-01'), rowsResponse);
  assert.equal(past.data.length, 2);
  assert.ok(past.data.every((row) => row.paymentStat === 'Overdue'));
  const kpiSchema = z.object({
    ok: z.literal(true),
    data: z.object({
      totalBilled: z.number(), totalCollected: z.number(), totalArrears: z.number(),
      paidCount: z.number(), pendingCount: z.number(), overdueCount: z.number(), totalCount: z.number(),
    }),
  });
  const kpi = await json(await overdueRequest('/dashboard?period=2020-01'), kpiSchema);
  assert.deepEqual(kpi.data, {
    totalBilled: 100.25, totalCollected: 0, totalArrears: 100.25,
    paidCount: 0, pendingCount: 0, overdueCount: 2, totalCount: 2,
  });
  const water = past.data.find((row) => row.billTypeId === 'overdue-water')!;
  const meter = await overdueRequest(`/billing/meter/${water.id}`, 'PUT', { initialMeter: 0, finalMeter: 1 });
  assert.equal(meter.status, 200);
  assert.equal((await json(meter, entityResponse)).data.paymentStat, 'Overdue');
  const flat = past.data.find((row) => row.billTypeId === 'overdue-flat')!;
  const paid = await overdueRequest(`/billing/pay/${flat.id}`, 'PUT', { expectedAmount: String(flat.totalAmount) });
  assert.equal(paid.status, 200);
  assert.equal((await json(paid, entityResponse)).data.paymentStat, 'Paid');
  const after = await json(await overdueRequest('/dashboard?period=2020-01'), kpiSchema);
  assert.equal(after.data.totalBilled, 101.5);
  assert.equal(after.data.totalCollected, 100.25);
  assert.equal(after.data.totalArrears, 1.25);
  assert.equal(after.data.paidCount, 1);
  assert.equal(after.data.overdueCount, 1);
  assert.equal(after.data.pendingCount, 0);

  assert.equal((await overdueRequest('/billing/initialize', 'POST', { period: '2099-01' })).status, 201);
  const future = await json(await overdueRequest('/billing/records?period=2099-01'), rowsResponse);
  assert.ok(future.data.every((row) => row.paymentStat === 'Pending'));
});

test('errors that reach the admin are written in Indonesian', async () => {
  const errorBody = z.object({ ok: z.literal(false), error: z.string(), details: z.unknown() });
  const login = await json(await request('/auth/login', 'POST', { username: 'synthetic-admin', password: 'synthetic-password' }, null),
    z.object({ data: z.object({ token: z.string() }) }).passthrough());
  const bearer = login.data.token;
  const house = await json(await request('/households', 'POST', { houseNumber: 'ID-01', headOfFamily: 'Warga Bahasa' }, bearer), entityResponse);
  const period = '2031-01';
  assert.equal((await request('/billing/initialize', 'POST', { period }, bearer)).status, 201);
  const rows = (await json(await request(`/billing/records?period=${period}`, 'GET', undefined, bearer), rowsResponse)).data
    .filter((row) => row.householdId === house.data.id);
  const flat = rows.find((row) => row.chargeTypeSnapshot === 'Flat')!;
  const water = rows.find((row) => row.chargeTypeSnapshot === 'Variable')!;
  assert.equal((await request(`/billing/pay/${flat.id}`, 'PUT', { expectedAmount: String(flat.totalAmount) }, bearer)).status, 200);

  const cases: [string, string, unknown, number, RegExp][] = [
    ['/billing/initialize', 'POST', { period }, 409, /sudah dibuat/],
    ['/billing/initialize', 'POST', { period: 'x' }, 400, /Periode harus/],
    ['/billing/initialize', 'POST', {}, 400, /Wajib diisi/],
    [`/billing/reset/${period}`, 'DELETE', undefined, 400, /tidak dapat diatur ulang/],
    [`/billing/pay/${water.id}`, 'PUT', { expectedAmount: '0' }, 400, /simpan meter awal dan akhir/],
    ['/billing/pay/none', 'PUT', { expectedAmount: '0' }, 404, /Tagihan tidak ditemukan/],
    [`/billing/meter/${water.id}`, 'PUT', { initialMeter: 9, finalMeter: 2 }, 400, /Meter akhir tidak boleh/],
    [`/billing/meter/${water.id}`, 'PUT', { initialMeter: 'a', finalMeter: 2 }, 400, /Nilai tidak valid/],
    [`/billing/meter/${flat.id}`, 'PUT', { initialMeter: 1, finalMeter: 2 }, 409, /sudah lunas/],
    ['/households', 'POST', { houseNumber: '', headOfFamily: 'X' }, 400, /Nomor rumah wajib/],
    [`/households/${house.data.id}`, 'DELETE', undefined, 409, /sudah memiliki tagihan/],
    ['/households/none', 'DELETE', undefined, 404, /tidak ditemukan/],
    ['/bill-types/water', 'PUT', { ratePerUnit: -1 }, 400, /Nominal harus/],
    ['/bill-types/water', 'PUT', { name: 'x' }, 400, /tidak dikenal/],
    ['/none', 'GET', undefined, 404, /tidak ditemukan/],
  ];
  for (const [route, method, body, status, message] of cases) {
    const response = await request(route, method, body, bearer);
    const result = await json(response, errorBody);
    assert.equal(response.status, status, `${method} ${route}: ${result.error}`);
    assert.match(result.error, message);
  }
  const anonymous = await request('/households', 'GET', undefined, null);
  assert.match((await json(anonymous, errorBody)).error, /Silakan masuk/);
});
