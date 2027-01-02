import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import bcrypt from 'bcryptjs';
import { testDatabase } from './database';

const dispose = testDatabase();
let prisma: typeof import('../src/lib/prisma').prisma;
let sqliteUrlWithSingleConnection: typeof import('../src/lib/prisma').sqliteUrlWithSingleConnection;
let ensureSqliteJournalMode: typeof import('../src/lib/prisma').ensureSqliteJournalMode;
let server: Server;
let origin: string;
let token: string;

const RATE = '50000';

before(async () => {
  ({ prisma, sqliteUrlWithSingleConnection, ensureSqliteJournalMode } = await import('../src/lib/prisma'));
  await ensureSqliteJournalMode();
  const { createApp } = await import('../src/app');
  server = createApp({ rateLimits: { login: 1000, mail: 1000, password: 1000 } }).listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  await prisma.rt.create({ data: { id: 'rt-conc', name: 'RT Concurrent' } });
  const hash = await bcrypt.hash('synthetic-password-12', 12);
  await prisma.user.create({
    data: { id: 'conc-admin', rtId: 'rt-conc', username: 'conc-admin', passwordHash: hash },
  });
  const login = await fetch(`${origin}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'conc-admin', password: 'synthetic-password-12' }),
  });
  assert.equal(login.status, 200);
  token = ((await login.json()) as { data: { token: string } }).data.token;
  await prisma.household.createMany({
    data: Array.from({ length: 64 }, (_, index) => ({
      id: `conc-house-${index}`,
      rtId: 'rt-conc',
      houseNumber: `CONC-${String(index).padStart(3, '0')}`,
      headOfFamily: `Warga ${index}`,
    })),
  });
  await prisma.billType.create({
    data: { id: 'conc-flat', rtId: 'rt-conc', name: 'Iuran Flat', chargeType: 'Flat', ratePerUnit: RATE },
  });
  for (const period of ['2026-12', '2027-01']) {
    const init = await fetch(`${origin}/api/v1/billing/initialize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ period }),
    });
    assert.equal(init.status, 201);
  }
});

after(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
  await prisma.$disconnect();
  dispose();
});

test('sqlite URL helper appends connection_limit=1 and preserves existing query parameters', () => {
  assert.equal(sqliteUrlWithSingleConnection('file:./dev.db'), 'file:./dev.db?connection_limit=1');
  assert.equal(sqliteUrlWithSingleConnection('file:/data/rtbilling.db'), 'file:/data/rtbilling.db?connection_limit=1');
  assert.equal(
    sqliteUrlWithSingleConnection('file:./dev.db?socket_timeout=10&connection_limit=5'),
    'file:./dev.db?socket_timeout=10&connection_limit=1'
  );
  assert.equal(
    sqliteUrlWithSingleConnection('file:/data/rtbilling.db?connection_limit=1'),
    'file:/data/rtbilling.db?connection_limit=1'
  );
  assert.equal(
    sqliteUrlWithSingleConnection('file:./dev.db?busy_timeout=5000'),
    'file:./dev.db?busy_timeout=5000&connection_limit=1'
  );
  assert.equal(sqliteUrlWithSingleConnection('postgresql://u:p@h/db?schema=public'), 'postgresql://u:p@h/db?schema=public');
});

test('concurrency tests run with WAL journal mode active', async () => {
  const rows = await prisma.$queryRawUnsafe<Array<{ journal_mode: string }>>('PRAGMA journal_mode');
  assert.equal(rows[0]?.journal_mode, 'wal');
});

async function payConcurrently(period: string, count: number, wallLimitMs: number) {
  const records = await prisma.billRecord.findMany({
    where: { rtId: 'rt-conc', periodMonth: period },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  assert.equal(records.length, 64);
  const targets = records.slice(0, count).map((record) => record.id);
  let pending = count;
  const healthResults: { status: number; ms: number; duringLoad: boolean }[] = [];
  const started = Date.now();
  const payments = targets.map(async (id) => {
    try {
      const response = await fetch(`${origin}/api/v1/billing/pay/${id}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(Math.max(wallLimitMs * 2, 12000)),
      });
      await response.text();
      return response.status;
    } catch (error) {
      return `ERR:${String(error)}`;
    } finally {
      pending -= 1;
    }
  });
  const healthLoop = (async () => {
    while (pending > 0) {
      const duringLoad = pending > 0;
      const probeStarted = Date.now();
      try {
        const response = await fetch(`${origin}/health`, { signal: AbortSignal.timeout(2000) });
        await response.text();
        healthResults.push({ status: response.status, ms: Date.now() - probeStarted, duringLoad });
      } catch {
        healthResults.push({ status: 0, ms: Date.now() - probeStarted, duringLoad });
      }
      if (pending > 0) await new Promise((resolve) => setTimeout(resolve, 5));
    }
  })();
  const statuses = await Promise.all(payments);
  const elapsedMs = Date.now() - started;
  await healthLoop;
  return { statuses, elapsedMs, healthResults, targets };
}

function assertHealthDuringLoad(healthResults: { status: number; ms: number; duringLoad: boolean }[]) {
  assert.ok(healthResults.length > 0, 'no health probes ran');
  assert.ok(healthResults.some((probe) => probe.duringLoad), 'no health probe started during load');
  for (const probe of healthResults) {
    assert.equal(probe.status, 200, JSON.stringify(probe));
    assert.ok(probe.ms < 1000, `health latency ${probe.ms}ms exceeds 1000ms: ${JSON.stringify(probe)}`);
  }
}

test('16 concurrent HTTP payments all succeed quickly while /health stays responsive', { timeout: 30000 }, async () => {
  const { statuses, elapsedMs, healthResults, targets } = await payConcurrently('2027-01', 16, 5000);
  assert.deepEqual(statuses, Array(16).fill(200), JSON.stringify(statuses));
  assert.ok(elapsedMs <= 5000, `wall time ${elapsedMs}ms exceeds 5000ms`);
  assertHealthDuringLoad(healthResults);
  const paid = await prisma.billRecord.findMany({ where: { rtId: 'rt-conc', periodMonth: '2027-01', id: { in: targets } } });
  assert.equal(paid.length, 16);
  assert.ok(paid.every((row) => row.paymentStat === 'Paid' && row.paidAt !== null && row.totalAmount.toString() === RATE));
  assert.equal(await prisma.billRecord.count({ where: { rtId: 'rt-conc', periodMonth: '2027-01', paymentStat: 'Paid' } }), 16);
  const dashboard = await fetch(`${origin}/api/v1/dashboard?period=2027-01`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(dashboard.status, 200);
  const kpi = (await dashboard.json()) as { data: { paidCount: number; totalCollected: number; totalBilled: number } };
  assert.equal(kpi.data.paidCount, 16);
  assert.equal(kpi.data.totalCollected, 16 * Number(RATE));
  assert.equal(kpi.data.totalBilled, 64 * Number(RATE));
});

test('64 concurrent HTTP payments all succeed with reconciled totals and responsive /health', { timeout: 60000 }, async () => {
  const { statuses, elapsedMs, healthResults, targets } = await payConcurrently('2026-12', 64, 10000);
  assert.deepEqual(statuses, Array(64).fill(200), JSON.stringify(statuses));
  assert.ok(elapsedMs <= 10000, `wall time ${elapsedMs}ms exceeds 10000ms`);
  assertHealthDuringLoad(healthResults);
  const paid = await prisma.billRecord.findMany({ where: { rtId: 'rt-conc', periodMonth: '2026-12', id: { in: targets } } });
  assert.equal(paid.length, 64);
  assert.ok(paid.every((row) => row.paymentStat === 'Paid' && row.paidAt !== null && row.totalAmount.toString() === RATE));
  assert.equal(await prisma.billRecord.count({ where: { rtId: 'rt-conc', periodMonth: '2026-12', paymentStat: 'Paid' } }), 64);
  const dashboard = await fetch(`${origin}/api/v1/dashboard?period=2026-12`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(dashboard.status, 200);
  const kpi = (await dashboard.json()) as { data: { paidCount: number; totalCollected: number; totalBilled: number } };
  assert.equal(kpi.data.paidCount, 64);
  assert.equal(kpi.data.totalCollected, 64 * Number(RATE));
  assert.equal(kpi.data.totalBilled, 64 * Number(RATE));
});
