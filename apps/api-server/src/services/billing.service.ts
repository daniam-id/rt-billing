import { prisma } from '../lib/prisma';
import { HttpError } from '../types';
import { z } from 'zod';
import { ledgerTransaction } from '../lib/ledger-transaction';
import { meterAmount, money } from '../lib/money';
import { effectivePaymentStat } from '../lib/overdue';

const PERIOD_MESSAGE = 'Periode harus berformat TTTT-BB antara tahun 2000 dan 2100, misalnya 2026-06';
export const periodSchema = z.string().regex(/^(20\d{2}|2100)-(0[1-9]|1[0-2])$/, PERIOD_MESSAGE);
const meterValue = z.number().int().min(0).max(2147483647);
function hasMeterNotesControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if ((code < 0x20 || (code >= 0x7f && code <= 0x9f)) && code !== 0x09 && code !== 0x0a) return true;
  }
  return false;
}

const meterNotesSchema = z
  .string()
  .max(500, 'Catatan maksimal 500 karakter')
  .refine((value) => !hasMeterNotesControlCharacter(value), 'Catatan tidak boleh berisi karakter kontrol')
  .nullable()
  .optional();
export const meterSchema = z.object({
  initialMeter: meterValue,
  finalMeter: meterValue,
  notes: meterNotesSchema,
}).strict().refine((input) => input.finalMeter >= input.initialMeter, {
  message: 'Meter akhir tidak boleh kurang dari meter awal', path: ['finalMeter'],
});

export function assertPeriod(period: unknown): asserts period is string {
  if (!periodSchema.safeParse(period).success) {
    throw new HttpError(400, PERIOD_MESSAGE);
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
      throw new HttpError(409, `Tagihan periode ${periodMonth} sudah dibuat`);
    }

    const [households, billTypes] = await Promise.all([
      tx.household.findMany({ where: { rtId, status: 'Active' }, select: { id: true } }),
      tx.billType.findMany({ where: { rtId, isActive: true } }),
    ]);

    if (households.length === 0 || billTypes.length === 0) {
      throw new HttpError(400, 'Belum ada warga aktif atau jenis iuran aktif. Lengkapi keduanya sebelum membuat tagihan');
    }

    for (const type of billTypes) {
      money(type.ratePerUnit);
      if (type.chargeType !== 'Flat' && type.chargeType !== 'Variable') {
        throw new HttpError(400, 'Jenis perhitungan iuran tidak didukung');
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
        `Periode ${periodMonth} tidak dapat diatur ulang karena sudah memiliki ${paidCount} tagihan lunas`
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
  if (!result.success) throw new HttpError(400, 'Angka meter tidak valid', result.error.flatten());
  const parsed = result.data;
  return ledgerTransaction(async (tx) => {
    const record = await tx.billRecord.findUnique({
      where: { id, rtId },
    });
    if (!record) throw new HttpError(404, 'Tagihan tidak ditemukan. Muat ulang halaman');
    if (record.paymentStat === 'Paid') throw new HttpError(409, 'Tagihan yang sudah lunas tidak dapat diubah');
    if (record.chargeTypeSnapshot !== 'Variable') {
      throw new HttpError(400, 'Angka meter hanya berlaku untuk iuran per meter, seperti PDAM');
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
    if (!record) throw new HttpError(404, 'Tagihan tidak ditemukan. Muat ulang halaman');
    if (record.paymentStat === 'Paid') {
      return record; // idempotent
    }
    money(record.totalAmount);
    if (record.chargeTypeSnapshot === 'Variable') {
      // Prisma Int reads truncate legacy SQLite REAL values; validate their original storage values.
      const [storedMeters] = await tx.$queryRaw<{ initialMeter: number | null; finalMeter: number | null }[]>`
        SELECT "initialMeter", "finalMeter" FROM "BillRecord" WHERE "id" = ${id} AND "rtId" = ${rtId}`;
      const meters = meterSchema.safeParse(storedMeters);
      if (!meters.success) throw new HttpError(400, 'Isi dan simpan meter awal dan akhir sebelum menandai lunas');
      const expected = meterAmount(record.ratePerUnitSnapshot, meters.data.initialMeter, meters.data.finalMeter);
      if (!expected.eq(record.totalAmount)) throw new HttpError(400, 'Nominal tagihan tidak sesuai dengan angka meter. Simpan ulang angka meter');
    } else if (record.chargeTypeSnapshot !== 'Flat') {
      throw new HttpError(400, 'Jenis perhitungan iuran tidak didukung');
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
