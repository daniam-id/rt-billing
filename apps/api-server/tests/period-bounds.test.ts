import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { testDatabase } from './database';
import { overdueCutoff } from '../src/lib/overdue';

const dispose = testDatabase();
let prisma: typeof import('../src/lib/prisma').prisma;
let server: Server;
let base: string;
let token: string;

const password = 'synthetic-password-123';
const errorEnvelope = z.object({ ok: z.literal(false), error: z.string().min(1) });
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

async function json<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  return schema.parse(await response.json());
}

async function request(route: string, method = 'GET', body?: unknown, bearer: string | null = token) {
  return fetch(`${base}${route}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function expectBadRequest(response: Response, label: string) {
  assert.equal(response.status, 400, label);
  await json(response, errorEnvelope);
}

before(async () => {
  ({ prisma } = await import('../src/lib/prisma'));
  const { createApp } = await import('../src/app');
  server = createApp({ rateLimits: { login: 1000, mail: 1000, password: 1000 } }).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;

  await prisma.rt.create({ data: { id: 'rt-period', name: 'RT Periode' } });
  await prisma.user.create({
    data: {
      id: 'period-admin', rtId: 'rt-period', username: 'period-admin',
      passwordHash: await bcrypt.hash(password, 12),
    },
  });
  const login = await request('/auth/login', 'POST', { username: 'period-admin', password }, null);
  assert.equal(login.status, 200);
  token = (await json(login, z.object({
    ok: z.literal(true), data: z.object({ token: z.string() }),
  }))).data.token;

  await prisma.household.create({
    data: { id: 'period-house', rtId: 'rt-period', houseNumber: 'P-01', headOfFamily: 'Warga Periode' },
  });
  await prisma.billType.create({
    data: {
      id: 'period-flat', rtId: 'rt-period', name: 'Iuran Periode',
      chargeType: 'Flat', ratePerUnit: '1000',
    },
  });
});

after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
  dispose();
});

test('periods outside 2000-2100 are rejected with 400 on every period endpoint', async () => {
  const rejected = ['0000-01', '0099-12', '0100-01', '1999-12', '2101-01', '9999-12', '2026-00', '2026-13', '26-01'];
  for (const period of rejected) {
    await expectBadRequest(await request('/billing/initialize', 'POST', { period }), `initialize ${period}`);
    await expectBadRequest(await request(`/billing/reset/${period}`, 'DELETE'), `reset ${period}`);
    await expectBadRequest(await request(`/billing/records?period=${period}`), `records ${period}`);
    await expectBadRequest(await request(`/dashboard?period=${period}`), `dashboard ${period}`);
  }
  assert.equal(await prisma.billRecord.count({ where: { rtId: 'rt-period' } }), 0);
});

test('2000-01 and 2100-12 are accepted by initialize, records and dashboard', async () => {
  for (const period of ['2000-01', '2100-12']) {
    const init = await request('/billing/initialize', 'POST', { period });
    assert.equal(init.status, 201, `initialize ${period}`);
    const initBody = await json(init, z.object({
      ok: z.literal(true), data: z.object({ periodMonth: z.string(), created: z.number() }),
    }));
    assert.equal(initBody.data.periodMonth, period);
    assert.equal(initBody.data.created, 1);

    const records = await request(`/billing/records?period=${period}`);
    assert.equal(records.status, 200, `records ${period}`);
    const recordsBody = await json(records, z.object({
      ok: z.literal(true), data: z.array(z.object({ periodMonth: z.string() }).passthrough()),
    }));
    assert.equal(recordsBody.data.length, 1);
    assert.equal(recordsBody.data[0].periodMonth, period);

    const dashboard = await request(`/dashboard?period=${period}`);
    assert.equal(dashboard.status, 200, `dashboard ${period}`);
    const dashboardBody = await json(dashboard, z.object({
      ok: z.literal(true), data: z.object({ period: z.string(), totalCount: z.number() }),
    }));
    assert.equal(dashboardBody.data.period, period);
    assert.equal(dashboardBody.data.totalCount, 1);
  }
});

test('overdueCutoff handles supported boundary years and rejects years below 100', () => {
  assert.deepEqual(overdueCutoff('2000-01'), new Date(Date.UTC(2000, 1, 11) - WIB_OFFSET_MS));
  assert.deepEqual(overdueCutoff('2000-12'), new Date(Date.UTC(2001, 0, 11) - WIB_OFFSET_MS));
  assert.deepEqual(overdueCutoff('2100-12'), new Date(Date.UTC(2101, 0, 11) - WIB_OFFSET_MS));
  assert.equal(overdueCutoff('0000-01'), null);
  assert.equal(overdueCutoff('0099-12'), null);
  assert.equal(overdueCutoff('not-a-period'), null);
  assert.equal(overdueCutoff('2000-00'), null);
  assert.deepEqual(overdueCutoff('0100-01'), new Date(Date.UTC(100, 1, 11) - WIB_OFFSET_MS));
});

test('overlong tokens, ids, usernames and passwords are rejected with 400', async () => {
  const overlongToken = 't'.repeat(257);
  await expectBadRequest(await request('/auth/password-link', 'POST', { token: overlongToken }, null), 'password-link token');
  await expectBadRequest(
    await request('/auth/set-password', 'POST', { token: overlongToken, password: 'password-valid-123' }, null),
    'set-password token'
  );
  const maxToken = await request('/auth/password-link', 'POST', { token: 't'.repeat(256) }, null);
  assert.equal(maxToken.status, 400);
  assert.equal((await json(maxToken, errorEnvelope)).error, 'Link tidak berlaku atau sudah dipakai');

  const overlongId = 'i'.repeat(101);
  await expectBadRequest(await request(`/households/${overlongId}`, 'GET'), 'get household id');
  await expectBadRequest(await request(`/households/${overlongId}`, 'PUT', { headOfFamily: 'X' }), 'put household id');
  await expectBadRequest(await request(`/households/${overlongId}`, 'DELETE'), 'delete household id');
  await expectBadRequest(
    await request(`/billing/meter/${overlongId}`, 'PUT', { initialMeter: 0, finalMeter: 1 }),
    'meter id'
  );
  await expectBadRequest(await request(`/billing/pay/${overlongId}`, 'PUT'), 'pay id');
  await expectBadRequest(await request(`/bill-types/${overlongId}`, 'PUT', { ratePerUnit: '1' }), 'bill-type id');

  const maxId = await request(`/households/${'i'.repeat(100)}`, 'GET');
  assert.equal(maxId.status, 404);
  const maxMeter = await request(`/billing/meter/${'i'.repeat(100)}`, 'PUT', { initialMeter: 0, finalMeter: 1 });
  assert.equal(maxMeter.status, 404);
  const maxBillType = await request(`/bill-types/${'i'.repeat(100)}`, 'PUT', { ratePerUnit: '1' });
  assert.equal(maxBillType.status, 404);

  await expectBadRequest(
    await request('/auth/login', 'POST', { username: 'u'.repeat(255), password: 'wrong-password-123' }, null),
    'login username 255'
  );
  await expectBadRequest(
    await request('/auth/login', 'POST', { username: 'period-admin', password: 'p'.repeat(201) }, null),
    'login password 201'
  );
  const maxUsername = await request('/auth/login', 'POST', { username: 'u'.repeat(254), password: 'wrong-password-123' }, null);
  assert.equal(maxUsername.status, 401);
  const maxPassword = await request('/auth/login', 'POST', { username: 'period-admin', password: 'p'.repeat(200) }, null);
  assert.equal(maxPassword.status, 401);
});
