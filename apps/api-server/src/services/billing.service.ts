import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { HttpError } from '../types';
import { z } from 'zod';
import { ledgerTransaction } from '../lib/ledger-transaction';
import { meterAmount, money } from '../lib/money';
import { effectivePaymentStat } from '../lib/overdue';

export const periodSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Periode harus berformat TTTT-BB, misalnya 2026-06');
const meterValue = z.number().int().min(0).max(2147483647);
export const meterSchema = z.object({
  initialMeter: meterValue,
  finalMeter: meterValue,
  notes: z.string().optional().nullable(),
  // The readings on the officer's screen. A mismatch means someone else saved in between.
  seen: z.object({ initialMeter: z.number().int().nullable(), finalMeter: z.number().int().nullable() }).strict().optional(),
}).strict().refine((input) => input.finalMeter >= input.initialMeter, {
  message: 'Meter akhir tidak boleh kurang dari meter awal', path: ['finalMeter'],
});

// What the officer agreed to on screen. The server refuses to record anything else.
const seenAmount = z.string().regex(/^\d+(\.\d+)?$/, 'Nominal yang dilihat tidak valid. Muat ulang halaman');

export const payBillSchema = z.object({ expectedAmount: seenAmount }).strict();

export const voidPaymentSchema = z.object({
  expectedAmount: seenAmount,
  expectedPaidAt: z.string().datetime().nullable(),
  reason: z.string().trim().min(5, 'Tulis alasan pembatalan, minimal 5 huruf').max(500, 'Alasan maksimal 500 huruf'),
}).strict();

export interface Actor {
  userId: string;
  username: string;
  role: string;
}

const PAYMENT_ROLES = ['admin'];

function assertCanManagePayments(actor: Actor): void {
  if (!PAYMENT_ROLES.includes(actor.role)) throw new HttpError(403, 'Anda tidak berwenang mengubah pembayaran');
}

const byHouseNumber = new Intl.Collator('id', { numeric: true, sensitivity: 'base' });

export function compareHouseNumbers(a: string, b: string): number {
  return byHouseNumber.compare(a, b);
}

export interface PreviousReading {
  periodMonth: string;
  initialMeter: number | null;
  finalMeter: number | null;
}

// The bill right before this period, read or not. An unread month must not be skipped: its usage would be billed twice.
async function previousReadings(client: Prisma.TransactionClient, rtId: string, periodMonth: string): Promise<Map<string, PreviousReading>> {
  const rows = await client.billRecord.findMany({
    where: { rtId, periodMonth: { lt: periodMonth }, chargeTypeSnapshot: 'Variable' },
    select: { householdId: true, billTypeId: true, periodMonth: true, initialMeter: true, finalMeter: true },
    orderBy: { periodMonth: 'asc' },
  });
  return new Map(rows.map(({ householdId, billTypeId, ...reading }) => [`${householdId}:${billTypeId}`, reading]));
}

export function assertPeriod(period: unknown): asserts period is string {
  if (!periodSchema.safeParse(period).success) {
    throw new HttpError(400, 'Periode harus berformat TTTT-BB, misalnya 2026-06');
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
    const meters = await previousReadings(tx, rtId, periodMonth);
    const records = households.flatMap((h) =>
      billTypes.map((bt) => ({
        rtId,
        householdId: h.id,
        billTypeId: bt.id,
        periodMonth,
        ratePerUnitSnapshot: bt.ratePerUnit,
        chargeTypeSnapshot: bt.chargeType,
        totalAmount: bt.chargeType === 'Flat' ? bt.ratePerUnit : 0,
        initialMeter: bt.chargeType === 'Variable' ? meters.get(`${h.id}:${bt.id}`)?.finalMeter ?? null : null,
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

// Bills households added after the period was created, at the rates their neighbours were charged.
export async function completePeriod(rtId: string, periodMonth: string): Promise<{ periodMonth: string; created: number; households: number }> {
  assertPeriod(periodMonth);

  return ledgerTransaction(async (tx) => {
    const types = await tx.billRecord.findMany({
      where: { rtId, periodMonth },
      distinct: ['billTypeId'],
      select: { billTypeId: true, ratePerUnitSnapshot: true, chargeTypeSnapshot: true },
    });
    if (types.length === 0) throw new HttpError(409, `Tagihan periode ${periodMonth} belum dibuat`);
    const households = await tx.household.findMany({
      where: { rtId, status: 'Active', billRecords: { none: { periodMonth } } },
      select: { id: true },
    });
    const meters = await previousReadings(tx, rtId, periodMonth);
    const result = await tx.billRecord.createMany({
      data: households.flatMap((h) => types.map((type) => ({
        rtId,
        householdId: h.id,
        periodMonth,
        ...type,
        totalAmount: type.chargeTypeSnapshot === 'Flat' ? type.ratePerUnitSnapshot : 0,
        initialMeter: type.chargeTypeSnapshot === 'Variable' ? meters.get(`${h.id}:${type.billTypeId}`)?.finalMeter ?? null : null,
      }))),
    });
    return { periodMonth, created: result.count, households: households.length };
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

    if (await tx.paymentEvent.count({ where: { rtId, periodMonth } })) {
      throw new HttpError(409, `Periode ${periodMonth} tidak dapat diatur ulang karena memiliki riwayat pembayaran`);
    }

    const result = await tx.billRecord.deleteMany({ where: { rtId, periodMonth } });
    return { periodMonth, deleted: result.count };
  });
}

export interface MeterUpdateInput {
  initialMeter: number;
  finalMeter: number;
  notes?: string | null;
  seen?: { initialMeter: number | null; finalMeter: number | null };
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

    if (parsed.seen && (parsed.seen.initialMeter !== record.initialMeter || parsed.seen.finalMeter !== record.finalMeter)) {
      throw new HttpError(409, `Meter ini sudah diubah pengguna lain menjadi ${record.initialMeter ?? '-'} → ${record.finalMeter ?? '-'}. Periksa angka terbaru sebelum menyimpan`);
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

    // An unread next month simply opens where this one closed. A month already read keeps its bill and is reported instead.
    const next = await tx.billRecord.findFirst({
      where: { rtId, householdId: record.householdId, billTypeId: record.billTypeId, periodMonth: { gt: record.periodMonth } },
      orderBy: { periodMonth: 'asc' },
    });
    if (next && next.finalMeter === null && next.paymentStat !== 'Paid') {
      await tx.billRecord.update({ where: { id: next.id, rtId }, data: { initialMeter: parsed.finalMeter } });
    }
    return {
      ...updated,
      paymentStat: effectivePaymentStat(updated.paymentStat, updated.periodMonth, now),
      nextPeriodToCheck: next && next.finalMeter !== null && next.initialMeter !== parsed.finalMeter ? next.periodMonth : null,
    };
  });
}

async function eventCopy(tx: Prisma.TransactionClient, id: string) {
  const { periodMonth, household, billType } = await tx.billRecord.findUniqueOrThrow({
    where: { id }, select: { periodMonth: true, household: true, billType: true },
  });
  return { periodMonth, houseNumber: household.houseNumber, headOfFamily: household.headOfFamily, billTypeName: billType.name };
}

function assertSeenAmount(expected: string, actual: Prisma.Decimal): void {
  if (!actual.eq(expected)) throw new HttpError(409, 'Nominal tagihan sudah berubah sejak halaman ini dimuat. Periksa nominal terbaru sebelum melanjutkan');
}

export async function markPaid(rtId: string, id: string, actor: Actor, input: { expectedAmount: string }) {
  assertCanManagePayments(actor);
  const { expectedAmount } = payBillSchema.parse(input);
  return ledgerTransaction(async (tx) => {
    const record = await tx.billRecord.findUnique({ where: { id, rtId } });
    if (!record) throw new HttpError(404, 'Tagihan tidak ditemukan. Muat ulang halaman');
    assertSeenAmount(expectedAmount, record.totalAmount);
    if (record.paymentStat === 'Paid') {
      return { ...record, alreadyPaid: true }; // idempotent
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

    const paidAt = new Date();
    await tx.paymentEvent.create({
      data: {
        rtId, billRecordId: id, type: 'Paid', amount: record.totalAmount, paidAt,
        statusBefore: effectivePaymentStat(record.paymentStat, record.periodMonth, paidAt), statusAfter: 'Paid',
        actorId: actor.userId, actorName: actor.username, ...await eventCopy(tx, id),
      },
    });
    const updated = await tx.billRecord.update({
      where: { id, rtId },
      data: { paymentStat: 'Paid', paidAt },
    });
    return { ...updated, alreadyPaid: false };
  });
}

export async function voidPayment(rtId: string, id: string, actor: Actor, input: { reason: string; expectedAmount: string; expectedPaidAt: string | null }, now: Date = new Date()) {
  assertCanManagePayments(actor);
  const { reason, expectedAmount, expectedPaidAt } = voidPaymentSchema.parse(input);
  return ledgerTransaction(async (tx) => {
    const record = await tx.billRecord.findUnique({ where: { id, rtId } });
    if (!record) throw new HttpError(404, 'Tagihan tidak ditemukan. Muat ulang halaman');
    if (record.paymentStat !== 'Paid') throw new HttpError(409, 'Tagihan ini belum lunas, jadi tidak ada pembayaran untuk dibatalkan');
    assertSeenAmount(expectedAmount, record.totalAmount);
    if ((record.paidAt?.getTime() ?? null) !== (expectedPaidAt === null ? null : Date.parse(expectedPaidAt))) {
      throw new HttpError(409, 'Pembayaran ini sudah dicatat ulang sejak halaman dimuat. Muat ulang sebelum membatalkan');
    }

    const statusAfter = effectivePaymentStat('Pending', record.periodMonth, now);
    await tx.paymentEvent.create({
      data: {
        rtId, billRecordId: id, type: 'Voided', amount: record.totalAmount, paidAt: record.paidAt,
        statusBefore: 'Paid', statusAfter, reason, actorId: actor.userId, actorName: actor.username, ...await eventCopy(tx, id),
      },
    });
    const updated = await tx.billRecord.update({
      where: { id, rtId },
      data: { paymentStat: 'Pending', paidAt: null },
    });
    return { ...updated, paymentStat: statusAfter };
  });
}

export async function listPaymentEvents(rtId: string, periodMonth: string) {
  assertPeriod(periodMonth);
  return prisma.paymentEvent.findMany({
    where: { rtId, periodMonth },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
}

export async function listRecords(rtId: string, periodMonth?: string, now: Date = new Date()) {
  if (periodMonth !== undefined) assertPeriod(periodMonth);
  const records = await prisma.billRecord.findMany({
    where: { rtId, ...(periodMonth ? { periodMonth } : {}) },
    include: { household: true, billType: true },
    orderBy: [{ periodMonth: 'desc' }, { billType: { name: 'asc' } }],
  });
  records.sort((a, b) => b.periodMonth.localeCompare(a.periodMonth) || compareHouseNumbers(a.household.houseNumber, b.household.houseNumber));
  const previous = periodMonth ? await previousReadings(prisma, rtId, periodMonth) : null;
  return records.map((record) => ({
    ...record,
    previousReading: previous?.get(`${record.householdId}:${record.billTypeId}`) ?? null,
    paymentStat: effectivePaymentStat(record.paymentStat, record.periodMonth, now),
  }));
}
