import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { testDatabase } from './database';

const dispose = testDatabase();
let prisma: typeof import('../src/lib/prisma').prisma;
let server: Server;
let base: string;

before(async () => {
  ({ prisma } = await import('../src/lib/prisma'));
  const { createApp } = await import('../src/app');
  server = createApp().listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  await prisma.$disconnect();
  dispose();
});

const seedArgs = ['--import', 'tsx', path.resolve(__dirname, '../prisma/seed.ts')];

test('seed refuses implicit execution and production even when demo opt-in is set', async () => {
  for (const overrides of [
    { NODE_ENV: 'test', DEMO_SEED: '', DEMO_SEED_PASSWORD: '' },
    { NODE_ENV: 'production', DEMO_SEED: 'true', DEMO_SEED_PASSWORD: 'synthetic-seed-password' },
  ]) {
    const result = spawnSync(process.execPath, seedArgs, { env: { ...process.env, ...overrides }, encoding: 'utf8' });
    assert.notEqual(result.status, 0, result.stdout);
    assert.equal(await prisma.user.count(), 0);
    assert.equal(await prisma.household.count(), 0);
    assert.equal(await prisma.billType.count(), 0);
    assert.equal(await prisma.rt.count(), 0);
  }
});

test('explicit synthetic seed preserves edited accounts, households and tariffs on replay', async () => {
  const seed = () => execFileSync(process.execPath, seedArgs, {
    env: { ...process.env, DEMO_SEED: 'true', DEMO_SEED_PASSWORD: 'synthetic-seed-password' }, stdio: 'pipe',
  });
  seed();
  const rt = await prisma.rt.findUniqueOrThrow({ where: { id: 'demo-rt' } });
  assert.equal(rt.name, 'RT Demo');
  const user = await prisma.user.findFirstOrThrow();
  assert.equal(user.rtId, 'demo-rt');
  const household = await prisma.household.findFirstOrThrow();
  const type = await prisma.billType.findFirstOrThrow();
  assert.match(household.houseNumber, /^SYN-/);
  assert.equal(household.phone, null);
  await prisma.user.update({ where: { id: user.id }, data: { fullName: 'Edited account' } });
  await prisma.household.update({ where: { id: household.id }, data: { headOfFamily: 'Edited household', status: 'Vacant' } });
  await prisma.billType.update({ where: { id: type.id }, data: { ratePerUnit: '123.45', isActive: false } });
  const before = JSON.stringify(await Promise.all([prisma.user.findMany(), prisma.household.findMany(), prisma.billType.findMany()]));
  seed();
  assert.equal(JSON.stringify(await Promise.all([prisma.user.findMany(), prisma.household.findMany(), prisma.billType.findMany()])), before);
});

test('seed reuses the existing demo admin RT on a migrated legacy database', async () => {
  const legacy = await prisma.rt.create({ data: { id: 'rt-pertama', name: 'RT Pertama' } });
  await prisma.user.update({ where: { username: 'demo-admin' }, data: { rtId: legacy.id } });
  await prisma.billType.updateMany({ where: { rtId: 'demo-rt' }, data: { rtId: legacy.id } });
  await prisma.household.updateMany({ where: { rtId: 'demo-rt' }, data: { rtId: legacy.id } });
  await prisma.rt.delete({ where: { id: 'demo-rt' } });
  const counts = () => Promise.all([prisma.rt.count(), prisma.user.count(), prisma.billType.count(), prisma.household.count()]);
  const before = await counts();
  execFileSync(process.execPath, seedArgs, {
    env: { ...process.env, DEMO_SEED: 'true', DEMO_SEED_PASSWORD: 'synthetic-seed-password' }, stdio: 'pipe',
  });
  assert.deepEqual(await counts(), before);
  assert.equal(await prisma.rt.count(), 1);
  assert.equal((await prisma.rt.findUniqueOrThrow({ where: { id: 'rt-pertama' } })).name, 'RT Pertama');
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { username: 'demo-admin' } })).rtId, 'rt-pertama');
  assert.equal(await prisma.billType.count({ where: { rtId: 'rt-pertama' } }), 3);
  assert.equal(await prisma.household.count({ where: { rtId: 'rt-pertama' } }), 5);
});

test('readiness reports unavailable schema as 503 and recovers after database repair', async () => {
  assert.equal((await fetch(`${base}/health`)).status, 200);
  await prisma.$executeRawUnsafe('ALTER TABLE "User" RENAME TO "UnavailableUser"');
  try {
    const response = await fetch(`${base}/health`);
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { ok: false, error: 'Database unavailable' });
  } finally {
    await prisma.$executeRawUnsafe('ALTER TABLE "UnavailableUser" RENAME TO "User"');
  }
  assert.equal((await fetch(`${base}/health`)).status, 200);
});
