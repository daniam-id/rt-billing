import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';

test('snapshot migration preserves legacy Paid/Pending ledger values and backfills current tariff provenance', async (t) => {
  const directory = mkdtempSync(path.join(tmpdir(), 'rt-billing-migration-'));
  const databaseUrl = `file:${path.join(directory, 'legacy.db')}`;
  const original = path.resolve(__dirname, '../prisma');
  const baseline = path.join(directory, 'prisma');
  const initial = '20260614062328_init';
  mkdirSync(path.join(baseline, 'migrations', initial), { recursive: true });
  copyFileSync(path.join(original, 'schema.prisma'), path.join(baseline, 'schema.prisma'));
  copyFileSync(path.join(original, 'migrations/migration_lock.toml'), path.join(baseline, 'migrations/migration_lock.toml'));
  copyFileSync(path.join(original, 'migrations', initial, 'migration.sql'), path.join(baseline, 'migrations', initial, 'migration.sql'));
  const prismaCli = require.resolve('prisma/build/index.js');
  const deploy = (schema: string) => execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy', '--schema', schema], {
    env: { ...process.env, DATABASE_URL: databaseUrl, NODE_ENV: 'test' }, stdio: 'pipe',
  });
  deploy(path.join(baseline, 'schema.prisma'));
  const db = new PrismaClient({ datasources: { db: { url: databaseUrl } }, log: [] });
  try {
    await db.household.create({ data: { id: 'legacy-house', houseNumber: 'SYN-LEGACY', headOfFamily: 'Synthetic' } });
    await db.billType.create({ data: { id: 'legacy-type', name: 'Synthetic legacy', chargeType: 'Variable', ratePerUnit: '1.25' } });
    for (const status of ['Paid', 'Pending']) {
      await db.$executeRaw`INSERT INTO "BillRecord" ("id", "householdId", "billTypeId", "periodMonth", "totalAmount", "initialMeter", "finalMeter", "paymentStat", "paidAt", "notes", "createdAt", "updatedAt")
        VALUES (${status}, 'legacy-house', 'legacy-type', ${status === 'Paid' ? '2026-11' : '2026-12'}, 14.75, 10, 20, ${status}, ${status === 'Paid' ? new Date('2026-11-01T00:00:00Z') : null}, 'Preserve', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`;
    }
    const before = await db.$queryRaw`SELECT * FROM "BillRecord" ORDER BY "id"`;
    await db.$disconnect();
    deploy(path.join(original, 'schema.prisma'));
    const after = await db.$queryRaw`SELECT "id", "householdId", "billTypeId", "periodMonth", "totalAmount", "initialMeter", "finalMeter", "paymentStat", "paidAt", "notes", "createdAt", "updatedAt" FROM "BillRecord" ORDER BY "id"`;
    assert.deepEqual(after, before);
    const rows = await db.billRecord.findMany();
    assert.equal(rows.length, 2);
    for (const row of rows) {
      assert.equal(row.ratePerUnitSnapshot.toString(), '1.25');
      assert.equal(row.chargeTypeSnapshot, 'Variable');
    }
    assert.deepEqual(await db.$queryRaw`PRAGMA foreign_key_check`, []);
    deploy(path.join(original, 'schema.prisma'));
    assert.equal(await db.billRecord.count(), 2);
    const version = await db.$queryRaw<{ version: string }[]>`SELECT sqlite_version() AS version`;
    t.diagnostic(`SQLite ${version[0].version}; Prisma 5.22.0; two migration deploys preserved both ledger rows`);
  } finally {
    await db.$disconnect();
    rmSync(directory, { recursive: true, force: true });
  }
});
