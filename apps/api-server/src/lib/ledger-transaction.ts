import { Prisma } from '@prisma/client';
import { prisma } from './prisma';

export function ledgerTransaction<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    // SQLite deferred transactions must acquire the writer lock before any status reads.
    // This no-op UPDATE locks across connections/processes without changing ledger rows.
    await tx.$executeRaw`UPDATE "BillRecord" SET "id" = "id" WHERE 0`;
    return operation(tx);
  }, { maxWait: 10000, timeout: 15000 });
}
