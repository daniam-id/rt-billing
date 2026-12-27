import { z } from 'zod';
import type { Prisma } from '@prisma/client';

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export const emailSchema = z.string().trim().toLowerCase().email('Email tidak valid').max(254, 'Email tidak valid');

export async function findEmailIdentityMatches(client: Prisma.TransactionClient, email: string) {
  const normalized = normalizeEmail(email);
  const rows = await client.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "User" WHERE lower("username") = ${normalized} ORDER BY "id" ASC
  `;
  if (rows.length === 0) return [];
  return client.user.findMany({
    where: { id: { in: rows.map((row) => row.id) } },
    include: { rt: true },
    orderBy: { id: 'asc' },
  });
}

export async function findUniqueEmailIdentity(client: Prisma.TransactionClient, email: string) {
  const matches = await findEmailIdentityMatches(client, email);
  return matches.length === 1 ? matches[0] : null;
}
