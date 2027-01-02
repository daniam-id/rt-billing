import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { testDatabase } from './database';

const dispose = testDatabase();
let prisma: typeof import('../src/lib/prisma').prisma;
let ensureSqliteJournalMode: typeof import('../src/lib/prisma').ensureSqliteJournalMode;
const dbPath = process.env.DATABASE_URL!.replace(/^file:/, '');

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
