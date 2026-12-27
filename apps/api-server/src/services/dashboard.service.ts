import { prisma } from '../lib/prisma';
import { assertPeriod } from './billing.service';
import { HttpError } from '../types';
import { Prisma } from '@prisma/client';
import { effectivePaymentStat } from '../lib/overdue';

export interface DashboardKPI {
  period: string;
  totalBilled: number;
  totalCollected: number;
  totalArrears: number;
  collectionRate: number; // 0..1
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
  totalCount: number;
}

export async function getDashboard(rtId: string, period: string, now: Date = new Date()): Promise<DashboardKPI> {
  assertPeriod(period);

  const records = await prisma.billRecord.findMany({
    where: { rtId, periodMonth: period },
    select: { totalAmount: true, paymentStat: true },
  });

  let totalBilled = new Prisma.Decimal(0);
  let totalCollected = new Prisma.Decimal(0);
  let totalArrears = new Prisma.Decimal(0);
  let paidCount = 0;
  let pendingCount = 0;
  let overdueCount = 0;

  for (const r of records) {
    const amt = r.totalAmount;
    totalBilled = totalBilled.plus(amt);
    const status = effectivePaymentStat(r.paymentStat, period, now);
    if (status === 'Paid') {
      totalCollected = totalCollected.plus(amt);
      paidCount++;
    } else if (status === 'Overdue') {
      totalArrears = totalArrears.plus(amt);
      overdueCount++;
    } else if (status === 'Pending') {
      pendingCount++;
    }
  }

  const collectionRate = totalBilled.gt(0) ? totalCollected.div(totalBilled).toDecimalPlaces(4).toNumber() : 0;

  return {
    period,
    totalBilled: numericTotal(totalBilled),
    totalCollected: numericTotal(totalCollected),
    totalArrears: numericTotal(totalArrears),
    collectionRate,
    paidCount,
    pendingCount,
    overdueCount,
    totalCount: records.length,
  };
}

function numericTotal(amount: Prisma.Decimal): number {
  // Fifteen significant digits preserve decimal cents in the existing JSON number contract.
  if (amount.abs().gt('9999999999999.99')) {
    throw new HttpError(422, 'Dashboard total exceeds the safe numeric response range');
  }
  return amount.toDecimalPlaces(2).toNumber();
}

export async function listAvailablePeriods(rtId: string): Promise<string[]> {
  const rows = await prisma.billRecord.findMany({
    where: { rtId },
    distinct: ['periodMonth'],
    select: { periodMonth: true },
    orderBy: { periodMonth: 'desc' },
  });
  return rows.map((r) => r.periodMonth);
}

export async function ensurePeriod(period: string): Promise<void> {
  assertPeriod(period);
}
