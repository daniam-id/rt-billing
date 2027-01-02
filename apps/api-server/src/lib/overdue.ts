const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export function overdueCutoff(periodMonth: string): Date | null {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(periodMonth);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  // Date.UTC maps years 0-99 to 1900-1999; reject them instead of shifting the cutoff.
  if (year < 100) return null;
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  // Due through 23:59:59 WIB on the 10th; Overdue from 00:00 WIB on the 11th (UTC+7).
  return new Date(Date.UTC(nextYear, nextMonth - 1, 11, 0, 0, 0, 0) - WIB_OFFSET_MS);
}

export function effectivePaymentStat(paymentStat: string, periodMonth: string, now: Date = new Date()): string {
  if (paymentStat !== 'Pending') return paymentStat;
  const cutoff = overdueCutoff(periodMonth);
  if (!cutoff) return paymentStat;
  return now.getTime() >= cutoff.getTime() ? 'Overdue' : 'Pending';
}
