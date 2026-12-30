import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { money } from '../lib/money';
import { HttpError } from '../types';

const ratePerUnitSchema = z.union([z.string().min(1).max(32), z.number().finite()]);

export const billTypeUpdateSchema = z.object({
  ratePerUnit: ratePerUnitSchema.optional(),
  isActive: z.boolean().optional(),
}).strict().refine((input) => input.ratePerUnit !== undefined || input.isActive !== undefined, {
  message: 'Isi tarif atau status aktif yang ingin diubah',
});

export const billTypeCreateSchema = z.object({
  name: z.string().trim().min(1, 'Nama iuran wajib diisi').max(100, 'Nama iuran maksimal 100 karakter'),
  chargeType: z.enum(['Flat', 'Variable'], { message: 'Jenis iuran tidak valid' }),
  ratePerUnit: ratePerUnitSchema,
  unit: z.string().trim().min(1, 'Satuan wajib diisi').max(20, 'Satuan maksimal 20 karakter').nullable().optional(),
  isActive: z.boolean().default(true),
}).strict();

export const STARTER_BILL_TYPES = [
  { name: 'Iuran Keamanan', chargeType: 'Flat', ratePerUnit: '0', unit: null, isActive: false },
  { name: 'Iuran Kebersihan', chargeType: 'Flat', ratePerUnit: '0', unit: null, isActive: false },
  { name: 'PDAM', chargeType: 'Variable', ratePerUnit: '0', unit: 'm3', isActive: false },
] satisfies Array<z.infer<typeof billTypeCreateSchema>>;

export async function listBillTypes(rtId: string) {
  return prisma.billType.findMany({ where: { rtId }, orderBy: { name: 'asc' } });
}

export async function createBillType(rtId: string, input: z.infer<typeof billTypeCreateSchema>) {
  const parsed = billTypeCreateSchema.parse(input);
  try {
    return await prisma.billType.create({
      data: {
        rtId,
        name: parsed.name,
        chargeType: parsed.chargeType,
        ratePerUnit: money(parsed.ratePerUnit),
        unit: parsed.unit ?? null,
        isActive: parsed.isActive,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new HttpError(409, 'Nama iuran sudah dipakai');
    }
    throw error;
  }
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
