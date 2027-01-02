import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { testDatabase } from './database';

const dispose = testDatabase();
const apiRoot = path.resolve(__dirname, '..');
let prisma: typeof import('../src/lib/prisma').prisma;
let ensureSqliteJournalMode: typeof import('../src/lib/prisma').ensureSqliteJournalMode;
const dbPath = process.env.DATABASE_URL!.replace(/^file:/, '');
const startupSecret = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

before(async () => {
  ({ prisma, ensureSqliteJournalMode } = await import('../src/lib/prisma'));
});

after(async () => {
  await prisma.$disconnect();
  dispose();
});

async function journalMode(): Promise<string | undefined> {
  const rows = await prisma.$queryRawUnsafe<Array<{ journal_mode: string }>>('PRAGMA journal_mode');
  return rows[0]?.journal_mode;
}

test('startup helper enables WAL on a fresh database and is idempotent', async () => {
  assert.notEqual(await journalMode(), 'wal');
  await ensureSqliteJournalMode();
  assert.equal(await journalMode(), 'wal');
  await prisma.rt.create({ data: { id: 'wal-probe', name: 'WAL Probe' } });
  assert.ok(existsSync(`${dbPath}-wal`), 'WAL sidecar file should exist beside the database');
  assert.ok(existsSync(`${dbPath}-shm`), 'SHM sidecar file should exist beside the database');
  await ensureSqliteJournalMode();
  assert.equal(await journalMode(), 'wal');
});

test('startup helper skips non-file URLs and rejects a non-WAL result', async () => {
  await ensureSqliteJournalMode('postgresql://synthetic@localhost:5432/rt', {
    $queryRawUnsafe: (() => {
      throw new Error('non-file URLs must not be queried');
    }) as unknown as Pick<typeof prisma, '$queryRawUnsafe'>['$queryRawUnsafe'],
  });
  await ensureSqliteJournalMode('file:/tmp/synthetic.db', {
    $queryRawUnsafe: (async () => [{ journal_mode: 'WAL' }]) as unknown as Pick<
      typeof prisma, '$queryRawUnsafe'
    >['$queryRawUnsafe'],
  });
  for (const result of [[{ journal_mode: 'delete' }], [{ journal_mode: 'memory' }], [], [{}]]) {
    await assert.rejects(
      ensureSqliteJournalMode('file:/tmp/synthetic.db', {
        $queryRawUnsafe: (async () => result) as unknown as Pick<
          typeof prisma, '$queryRawUnsafe'
        >['$queryRawUnsafe'],
      }),
      { message: 'SQLite WAL journal mode is not enabled' }
    );
  }
});

function runStartup(databaseUrl: string) {
  return spawnSync(process.execPath, ['--import', 'tsx', path.join(apiRoot, 'src/index.ts')], {
    cwd: apiRoot,
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      NODE_ENV: 'production',
      PORT: '39999',
      DATABASE_URL: databaseUrl,
      JWT_SECRET: startupSecret,
      WEB_URL: 'https://app.example.test',
      CORS_ORIGIN: 'https://app.example.test',
      TRUST_PROXY: '0',
      REGISTRATION_OPEN: 'false',
      SMTP_URL: '',
      MAIL_FROM: '',
    },
    encoding: 'utf8',
    timeout: 20000,
  });
}

function assertSanitizedStartupFailure(
  result: ReturnType<typeof runStartup>,
  databaseUrl: string,
  expected: string
) {
  assert.equal(result.status, 1, `stdout: ${result.stdout}\nstderr: ${result.stderr}`);
  const output = `${result.stdout}\n${result.stderr}`;
  assert.ok(output.includes('[startup] failed'), output);
  assert.ok(output.includes(expected), output);
  assert.ok(!output.includes('Invalid environment variables'), output);
  assert.ok(!output.includes(startupSecret), 'startup failure must not log JWT_SECRET');
  assert.ok(!output.includes(databaseUrl), 'startup failure must not log DATABASE_URL');
  assert.ok(!output.includes(databaseUrl.replace(/^file:/, '')), 'startup failure must not log the database path');
  assert.ok(!output.includes('Unable to open'), output);
  assert.ok(!output.includes('not a database'), output);
}

test('startup exits 1 without leaking the database path or secret when WAL cannot be enabled', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'rt-billing-wal-corrupt-'));
  try {
    const corruptPath = path.join(directory, 'ledger.db');
    writeFileSync(corruptPath, 'this is not a sqlite database');
    const result = runStartup(`file:${corruptPath}`);
    assertSanitizedStartupFailure(result, `file:${corruptPath}`, 'P2010');
    assert.ok(result.stderr.includes('PrismaClientKnownRequestError'), result.stderr);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('startup exits 1 without leaking the database path or secret when the database cannot be opened', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'rt-billing-wal-missing-'));
  try {
    const databaseUrl = `file:${path.join(directory, 'missing', 'ledger.db')}`;
    const result = runStartup(databaseUrl);
    assertSanitizedStartupFailure(result, databaseUrl, 'PrismaClientInitializationError');
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('startup exits 1 without leaking details on a read-only database', (t) => {
  if (typeof process.getuid === 'function' && process.getuid() === 0) {
    t.skip('root ignores read-only file permissions');
    return;
  }
  const directory = mkdtempSync(path.join(tmpdir(), 'rt-billing-wal-readonly-'));
  const readonlyPath = path.join(directory, 'ledger.db');
  try {
    const prismaCli = require.resolve('prisma/build/index.js');
    execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
      cwd: apiRoot,
      env: { ...process.env, DATABASE_URL: `file:${readonlyPath}`, NODE_ENV: 'test' },
      stdio: 'pipe',
    });
    chmodSync(readonlyPath, 0o444);
    chmodSync(directory, 0o555);
    const result = runStartup(`file:${readonlyPath}`);
    assertSanitizedStartupFailure(result, `file:${readonlyPath}`, 'P2010');
  } finally {
    chmodSync(directory, 0o755);
    if (existsSync(readonlyPath)) chmodSync(readonlyPath, 0o644);
    rmSync(directory, { recursive: true, force: true });
  }
});
