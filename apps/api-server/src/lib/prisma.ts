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
