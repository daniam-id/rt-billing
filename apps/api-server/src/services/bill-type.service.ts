import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { money } from '../lib/money';

export const billTypeUpdateSchema = z.object({
  ratePerUnit: z.union([z.string().min(1).max(32), z.number().finite()]).optional(),
  isActive: z.boolean().optional(),
}).strict().refine((input) => input.ratePerUnit !== undefined || input.isActive !== undefined, {
  message: 'Provide ratePerUnit or isActive',
});

export async function listBillTypes(rtId: string) {
  return prisma.billType.findMany({ where: { rtId }, orderBy: { name: 'asc' } });
}

export async function updateBillType(rtId: string, id: string, input: z.infer<typeof billTypeUpdateSchema>) {
  const parsed = billTypeUpdateSchema.parse(input);
  return prisma.billType.update({
    where: { id, rtId },
    data: {
      ratePerUnit: parsed.ratePerUnit === undefined ? undefined : money(parsed.ratePerUnit),
      isActive: parsed.isActive,
    },
  });
}
