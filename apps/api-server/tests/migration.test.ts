import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';

const prismaCli = require.resolve('prisma/build/index.js');

function deploy(schema: string, databaseUrl: string) {
  execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy', '--schema', schema], {
    env: { ...process.env, DATABASE_URL: databaseUrl, NODE_ENV: 'test' }, stdio: 'pipe',
  });
}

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
  deploy(path.join(baseline, 'schema.prisma'), databaseUrl);
  const db = new PrismaClient({ datasources: { db: { url: databaseUrl } }, log: [] });
  try {
    await db.$executeRaw`INSERT INTO "Household" ("id", "houseNumber", "headOfFamily", "createdAt", "updatedAt")
      VALUES ('legacy-house', 'SYN-LEGACY', 'Synthetic', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`;
    await db.$executeRaw`INSERT INTO "BillType" ("id", "name", "chargeType", "ratePerUnit", "createdAt", "updatedAt")
      VALUES ('legacy-type', 'Synthetic legacy', 'Variable', '1.25', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`;
    for (const status of ['Paid', 'Pending']) {
      await db.$executeRaw`INSERT INTO "BillRecord" ("id", "householdId", "billTypeId", "periodMonth", "totalAmount", "initialMeter", "finalMeter", "paymentStat", "paidAt", "notes", "createdAt", "updatedAt")
        VALUES (${status}, 'legacy-house', 'legacy-type', ${status === 'Paid' ? '2026-11' : '2026-12'}, 14.75, 10, 20, ${status}, ${status === 'Paid' ? new Date('2026-11-01T00:00:00Z') : null}, 'Preserve', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`;
    }
    const before = await db.$queryRaw`SELECT * FROM "BillRecord" ORDER BY "id"`;
    await db.$disconnect();
    deploy(path.join(original, 'schema.prisma'), databaseUrl);
    const after = await db.$queryRaw`SELECT "id", "householdId", "billTypeId", "periodMonth", "totalAmount", "initialMeter", "finalMeter", "paymentStat", "paidAt", "notes", "createdAt", "updatedAt" FROM "BillRecord" ORDER BY "id"`;
    assert.deepEqual(after, before);
    const rows = await db.billRecord.findMany();
    assert.equal(rows.length, 2);
    for (const row of rows) {
      assert.equal(row.ratePerUnitSnapshot.toString(), '1.25');
      assert.equal(row.chargeTypeSnapshot, 'Variable');
    }
    assert.deepEqual(await db.$queryRaw`PRAGMA foreign_key_check`, []);
    deploy(path.join(original, 'schema.prisma'), databaseUrl);
    assert.equal(await db.billRecord.count(), 2);
    const version = await db.$queryRaw<{ version: string }[]>`SELECT sqlite_version() AS version`;
    t.diagnostic(`SQLite ${version[0].version}; Prisma 5.22.0; two migration deploys preserved both ledger rows`);
  } finally {
    await db.$disconnect();
    rmSync(directory, { recursive: true, force: true });
  }
});

const legacyColumns: Record<string, string[]> = {
  User: ['id', 'username', 'passwordHash', 'fullName', 'role', 'createdAt', 'updatedAt'],
  Household: ['id', 'houseNumber', 'headOfFamily', 'phone', 'address', 'status', 'notes', 'createdAt', 'updatedAt'],
  BillType: ['id', 'name', 'chargeType', 'ratePerUnit', 'unit', 'description', 'isActive', 'createdAt', 'updatedAt'],
  BillRecord: [
    'id', 'householdId', 'billTypeId', 'periodMonth', 'totalAmount', 'ratePerUnitSnapshot',
    'chargeTypeSnapshot', 'initialMeter', 'finalMeter', 'paymentStat', 'paidAt', 'notes',
    'createdAt', 'updatedAt',
  ],
};

async function legacyRows(db: PrismaClient, table: string) {
  const columns = legacyColumns[table].map((column) => `"${column}"`).join(', ');
  return db.$queryRawUnsafe(`SELECT ${columns} FROM "${table}" ORDER BY "id"`);
}

test('multi-RT migration assigns legacy rows to one RT without changing values', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'rt-billing-migration-'));
  const databaseUrl = `file:${path.join(directory, 'legacy.db')}`;
  const original = path.resolve(__dirname, '../prisma');
  const baseline = path.join(directory, 'prisma');
  const legacyMigrations = ['20260614062328_init', '20261211024000_ledger_tariff_snapshot'];
  mkdirSync(path.join(baseline, 'migrations'), { recursive: true });
  copyFileSync(path.join(original, 'schema.prisma'), path.join(baseline, 'schema.prisma'));
  copyFileSync(path.join(original, 'migrations/migration_lock.toml'), path.join(baseline, 'migrations/migration_lock.toml'));
  for (const name of legacyMigrations) {
    mkdirSync(path.join(baseline, 'migrations', name), { recursive: true });
    copyFileSync(path.join(original, 'migrations', name, 'migration.sql'), path.join(baseline, 'migrations', name, 'migration.sql'));
  }
  deploy(path.join(baseline, 'schema.prisma'), databaseUrl);
  const db = new PrismaClient({ datasources: { db: { url: databaseUrl } }, log: [] });
  try {
    await db.$executeRaw`INSERT INTO "User" ("id", "username", "passwordHash", "fullName", "role", "createdAt", "updatedAt")
      VALUES ('legacy-user', 'legacy-admin', 'synthetic-legacy-hash', 'Legacy Admin', 'admin', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`;
    await db.$executeRaw`INSERT INTO "Household" ("id", "houseNumber", "headOfFamily", "phone", "address", "status", "notes", "createdAt", "updatedAt")
      VALUES ('legacy-house-1', 'SYN-01', 'Synthetic One', NULL, NULL, 'Active', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`;
    await db.$executeRaw`INSERT INTO "Household" ("id", "houseNumber", "headOfFamily", "phone", "address", "status", "notes", "createdAt", "updatedAt")
      VALUES ('legacy-house-2', 'SYN-02', 'Synthetic Two', '0812', NULL, 'Vacant', 'Preserve', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`;
    await db.$executeRaw`INSERT INTO "BillType" ("id", "name", "chargeType", "ratePerUnit", "unit", "description", "isActive", "createdAt", "updatedAt")
      VALUES ('legacy-type', 'Iuran Legacy', 'Flat', '100.25', NULL, 'Legacy', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`;
    await db.$executeRaw`INSERT INTO "BillRecord" ("id", "householdId", "billTypeId", "periodMonth", "totalAmount", "ratePerUnitSnapshot", "chargeTypeSnapshot", "initialMeter", "finalMeter", "paymentStat", "paidAt", "notes", "createdAt", "updatedAt")
      VALUES ('legacy-paid', 'legacy-house-1', 'legacy-type', '2026-11', '100.25', '100.25', 'Flat', NULL, NULL, 'Paid', '2026-11-05T00:00:00.000Z', 'Paid note', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`;
    await db.$executeRaw`INSERT INTO "BillRecord" ("id", "householdId", "billTypeId", "periodMonth", "totalAmount", "ratePerUnitSnapshot", "chargeTypeSnapshot", "initialMeter", "finalMeter", "paymentStat", "paidAt", "notes", "createdAt", "updatedAt")
      VALUES ('legacy-pending', 'legacy-house-2', 'legacy-type', '2026-12', '100.25', '100.25', 'Flat', NULL, NULL, 'Pending', NULL, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`;
    const before: Record<string, unknown> = {};
    for (const table of Object.keys(legacyColumns)) before[table] = await legacyRows(db, table);
    await db.$disconnect();
    deploy(path.join(original, 'schema.prisma'), databaseUrl);
    const rts = await db.rt.findMany();
    assert.equal(rts.length, 1);
    assert.equal(rts[0].name, 'RT Pertama');
    for (const table of Object.keys(legacyColumns)) {
      assert.deepEqual(await legacyRows(db, table), before[table]);
      const [{ n }] = await db.$queryRawUnsafe<{ n: bigint }[]>(
        `SELECT count(*) AS n FROM "${table}" WHERE "rtId" IS NOT '${rts[0].id}'`);
      assert.equal(Number(n), 0);
    }
    assert.deepEqual(await db.$queryRaw`PRAGMA foreign_key_check`, []);
  } finally {
    await db.$disconnect();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('multi-RT migration leaves an empty database without an RT', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'rt-billing-migration-'));
  const databaseUrl = `file:${path.join(directory, 'empty.db')}`;
  const original = path.resolve(__dirname, '../prisma');
  deploy(path.join(original, 'schema.prisma'), databaseUrl);
  const db = new PrismaClient({ datasources: { db: { url: databaseUrl } }, log: [] });
  try {
    assert.equal(await db.rt.count(), 0);
  } finally {
    await db.$disconnect();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('payment history migration leaves existing ledger rows untouched and invents no history', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'rt-billing-migration-'));
  const databaseUrl = `file:${path.join(directory, 'legacy.db')}`;
  const original = path.resolve(__dirname, '../prisma');
  const baseline = path.join(directory, 'prisma');
  mkdirSync(path.join(baseline, 'migrations'), { recursive: true });
  for (const name of ['schema.prisma', 'migrations/migration_lock.toml']) copyFileSync(path.join(original, name), path.join(baseline, name));
  for (const name of ['20260614062328_init', '20261211024000_ledger_tariff_snapshot', '20261225120000_multi_rt']) {
    mkdirSync(path.join(baseline, 'migrations', name));
    copyFileSync(path.join(original, 'migrations', name, 'migration.sql'), path.join(baseline, 'migrations', name, 'migration.sql'));
  }
  deploy(path.join(baseline, 'schema.prisma'), databaseUrl);
  const db = new PrismaClient({ datasources: { db: { url: databaseUrl } }, log: [] });
  try {
    await db.rt.create({ data: { id: 'rt', name: 'RT' } });
    await db.household.create({ data: { id: 'house', rtId: 'rt', houseNumber: 'A-1', headOfFamily: 'Synthetic' } });
    await db.billType.create({ data: { id: 'type', rtId: 'rt', name: 'Kas', chargeType: 'Flat', ratePerUnit: '14.75' } });
    for (const [id, periodMonth, paymentStat, paidAt] of [['paid', '2026-10', 'Paid', new Date()], ['undated', '2026-11', 'Paid', null], ['open', '2026-12', 'Pending', null]] as const) {
      await db.billRecord.create({ data: { id, rtId: 'rt', householdId: 'house', billTypeId: 'type', periodMonth, paymentStat, paidAt, totalAmount: '14.75', ratePerUnitSnapshot: '14.75', chargeTypeSnapshot: 'Flat' } });
    }
    const before = await db.$queryRaw`SELECT * FROM "BillRecord" ORDER BY "id"`;
    await db.$disconnect();
    deploy(path.join(original, 'schema.prisma'), databaseUrl);
    assert.deepEqual(await db.$queryRaw`SELECT * FROM "BillRecord" ORDER BY "id"`, before);
    assert.equal(await db.paymentEvent.count(), 0);
    assert.deepEqual(await db.$queryRaw`PRAGMA foreign_key_check`, []);
    const triggers = await db.$queryRaw<{ name: string }[]>`SELECT "name" FROM "sqlite_master" WHERE "type" = 'trigger' ORDER BY "name"`;
    assert.deepEqual(triggers.map((t) => t.name), ['PaymentEvent_no_delete', 'PaymentEvent_no_replace', 'PaymentEvent_no_update']);
  } finally {
    await db.$disconnect();
    rmSync(directory, { recursive: true, force: true });
  }
});
