import type { PrismaClient } from '@prisma/client';
import type * as Billing from '../src/services/billing.service';

export const actor = { userId: 'test-actor', username: 'bendahara@contoh.id', role: 'admin' };

// An officer who looks at the current bill, then acts on exactly what they saw.
export function officer(prisma: PrismaClient, billing: typeof Billing, rtId = 'rt-test') {
  const look = async (id: string) => {
    const bill = await prisma.billRecord.findUnique({ where: { id } });
    return { expectedAmount: bill?.totalAmount.toFixed() ?? '0', expectedPaidAt: bill?.paidAt?.toISOString() ?? null };
  };
  return {
    look,
    pay: async (id: string) => billing.markPaid(rtId, id, actor, { expectedAmount: (await look(id)).expectedAmount }),
    void: async (id: string, reason: string) => billing.voidPayment(rtId, id, actor, { reason, ...(await look(id)) }),
  };
}
