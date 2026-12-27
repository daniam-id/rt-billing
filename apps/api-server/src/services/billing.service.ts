import { prisma } from '../lib/prisma';
import { HttpError } from '../types';
import { z } from 'zod';
import { ledgerTransaction } from '../lib/ledger-transaction';
import { meterAmount, money } from '../lib/money';
import { effectivePaymentStat } from '../lib/overdue';

export const periodSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'period must be YYYY-MM');
const meterValue = z.number().int().min(0).max(2147483647);
export const meterSchema = z.object({
  initialMeter: meterValue,
  finalMeter: meterValue,
  notes: z.string().optional().nullable(),
}).strict().refine((input) => input.finalMeter >= input.initialMeter, {
  message: 'Final meter must be greater than or equal to initial meter', path: ['finalMeter'],
});

export function assertPeriod(period: unknown): asserts period is string {
  if (!periodSchema.safeParse(period).success) {
    throw new HttpError(400, 'Invalid period format. Expected YYYY-MM');
  }
}

export interface InitializeResult {
  periodMonth: string;
  created: number;
  skipped: number;
}

export async function initializePeriod(rtId: string, periodMonth: string): Promise<InitializeResult> {
  assertPeriod(periodMonth);

  return ledgerTransaction(async (tx) => {
    const existing = await tx.billRecord.findFirst({
      where: { rtId, periodMonth },
      select: { id: true },
    });
    if (existing) {
      throw new HttpError(409, `Period ${periodMonth} has already been initialized`);
    }

    const [households, billTypes] = await Promise.all([
      tx.household.findMany({ where: { rtId, status: 'Active' }, select: { id: true } }),
      tx.billType.findMany({ where: { rtId, isActive: true } }),
    ]);

    if (households.length === 0 || billTypes.length === 0) {
      throw new HttpError(400, 'No active households or bill types available');
    }

    for (const type of billTypes) {
      money(type.ratePerUnit);
      if (type.chargeType !== 'Flat' && type.chargeType !== 'Variable') {
        throw new HttpError(400, 'Unsupported bill charge type');
      }
    }
    const records = households.flatMap((h) =>
      billTypes.map((bt) => ({
        rtId,
        householdId: h.id,
        billTypeId: bt.id,
        periodMonth,
        ratePerUnitSnapshot: bt.ratePerUnit,
        chargeTypeSnapshot: bt.chargeType,
        totalAmount: bt.chargeType === 'Flat' ? bt.ratePerUnit : 0,
        paymentStat: 'Pending',
      }))
    );

    const result = await tx.billRecord.createMany({ data: records });

    return {
      periodMonth,
      created: result.count,
      skipped: 0,
    };
  });
}

export interface ResetResult {
  periodMonth: string;
  deleted: number;
}

export async function resetPeriod(rtId: string, periodMonth: string): Promise<ResetResult> {
  assertPeriod(periodMonth);

  return ledgerTransaction(async (tx) => {
    const paidCount = await tx.billRecord.count({
      where: { rtId, periodMonth, paymentStat: 'Paid' },
    });
    if (paidCount > 0) {
      throw new HttpError(
        400,
        `Cannot reset period ${periodMonth}: ${paidCount} paid record(s) exist`
      );
    }

    const result = await tx.billRecord.deleteMany({ where: { rtId, periodMonth } });
    return { periodMonth, deleted: result.count };
  });
}

export interface MeterUpdateInput {
  initialMeter: number;
  finalMeter: number;
  notes?: string | null;
}

export async function updateMeter(rtId: string, id: string, input: MeterUpdateInput, now: Date = new Date()) {
  const result = meterSchema.safeParse(input);
  if (!result.success) throw new HttpError(400, 'Invalid meter readings', result.error.flatten());
  const parsed = result.data;
  return ledgerTransaction(async (tx) => {
    const record = await tx.billRecord.findUnique({
      where: { id, rtId },
    });
    if (!record) throw new HttpError(404, 'Bill record not found');
    if (record.paymentStat === 'Paid') throw new HttpError(409, 'Paid bill records cannot be changed');
    if (record.chargeTypeSnapshot !== 'Variable') {
      throw new HttpError(400, 'Meter can only be set on variable-rate (e.g. PDAM) bills');
    }

    const totalAmount = meterAmount(record.ratePerUnitSnapshot, parsed.initialMeter, parsed.finalMeter);

    const updated = await tx.billRecord.update({
      where: { id, rtId },
      data: {
        initialMeter: parsed.initialMeter,
        finalMeter: parsed.finalMeter,
        totalAmount,
        notes: parsed.notes === undefined ? undefined : parsed.notes || null,
      },
    });
    return { ...updated, paymentStat: effectivePaymentStat(updated.paymentStat, updated.periodMonth, now) };
  });
}

export async function markPaid(rtId: string, id: string) {
  return ledgerTransaction(async (tx) => {
    const record = await tx.billRecord.findUnique({ where: { id, rtId } });
    if (!record) throw new HttpError(404, 'Bill record not found');
    if (record.paymentStat === 'Paid') {
      return record; // idempotent
    }
    money(record.totalAmount);
    if (record.chargeTypeSnapshot === 'Variable') {
      // Prisma Int reads truncate legacy SQLite REAL values; validate their original storage values.
      const [storedMeters] = await tx.$queryRaw<{ initialMeter: number | null; finalMeter: number | null }[]>`
        SELECT "initialMeter", "finalMeter" FROM "BillRecord" WHERE "id" = ${id} AND "rtId" = ${rtId}`;
      const meters = meterSchema.safeParse(storedMeters);
      if (!meters.success) throw new HttpError(400, 'Valid initial and final meters are required before payment');
      const expected = meterAmount(record.ratePerUnitSnapshot, meters.data.initialMeter, meters.data.finalMeter);
      if (!expected.eq(record.totalAmount)) throw new HttpError(400, 'Bill amount does not match its meter readings');
    } else if (record.chargeTypeSnapshot !== 'Flat') {
      throw new HttpError(400, 'Unsupported bill charge type');
    }

    return tx.billRecord.update({
      where: { id, rtId },
      data: { paymentStat: 'Paid', paidAt: new Date() },
    });
  });
}

export async function listRecords(rtId: string, periodMonth?: string, now: Date = new Date()) {
  if (periodMonth !== undefined) assertPeriod(periodMonth);
  const records = await prisma.billRecord.findMany({
    where: { rtId, ...(periodMonth ? { periodMonth } : {}) },
    include: { household: true, billType: true },
    orderBy: [{ periodMonth: 'desc' }, { household: { houseNumber: 'asc' } }],
  });
  return records.map((record) => ({
    ...record,
    paymentStat: effectivePaymentStat(record.paymentStat, record.periodMonth, now),
  }));
}
