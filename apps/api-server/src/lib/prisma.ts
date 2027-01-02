import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';

export function sqliteUrlWithSingleConnection(databaseUrl: string): string {
  if (!databaseUrl.startsWith('file:')) return databaseUrl;
  const separator = databaseUrl.indexOf('?');
  const base = separator === -1 ? databaseUrl : databaseUrl.slice(0, separator);
  const query = separator === -1 ? '' : databaseUrl.slice(separator + 1);
  const params = query
    .split('&')
    .filter((param) => param.length > 0 && !/^connection_limit(=|$)/.test(param));
  params.push('connection_limit=1');
  return `${base}?${params.join('&')}`;
}

export const prisma = new PrismaClient({
  log: [],
  datasourceUrl: sqliteUrlWithSingleConnection(env.DATABASE_URL),
});

type JournalModeClient = Pick<PrismaClient, '$queryRawUnsafe'>;

export async function ensureSqliteJournalMode(
  databaseUrl: string = env.DATABASE_URL,
  client: JournalModeClient = prisma
): Promise<void> {
  if (!databaseUrl.startsWith('file:')) return;
  const rows = await client.$queryRawUnsafe<Array<{ journal_mode?: unknown }>>('PRAGMA journal_mode=WAL');
  const mode = Array.isArray(rows) ? rows[0]?.journal_mode : undefined;
  if (typeof mode !== 'string' || mode.toLowerCase() !== 'wal') {
    throw new Error('SQLite WAL journal mode is not enabled');
  }
}
