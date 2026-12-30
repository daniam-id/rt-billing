import { z } from 'zod';

function decimalParts(value: string | number) {
  const match = /^(-?)(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(String(value));
  if (!match) throw new Error('Invalid monetary value');
  const fraction = match[3] ?? '';
  const exponent = Number(match[4] ?? 0);
  const coefficient = BigInt(`${match[1]}${match[2]}${fraction}`) * BigInt(10) ** BigInt(Math.max(0, exponent - fraction.length));
  return { coefficient, scale: Math.max(0, fraction.length - exponent) };
}

function decimalString(coefficient: bigint, scale: number): string {
  const negative = coefficient < BigInt(0);
  const digits = (negative ? -coefficient : coefficient).toString().padStart(scale + 1, '0');
  return `${negative ? '-' : ''}${scale ? `${digits.slice(0, -scale)}.${digits.slice(-scale)}` : digits}`;
}

export function formatIDR(value: string | number): string {
  const { coefficient, scale } = decimalParts(value);
  const [whole, fraction = ''] = decimalString(coefficient, scale).split('.');
  const formatted = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(BigInt(whole!));
  return `${whole === '-0' ? '-' : ''}${formatted},${fraction.padEnd(2, '0')}`;
}

// Dots group thousands and a comma starts the decimals, so "55.000" is 55000 and never 55.
export const rateSchema = z
  .string()
  .trim()
  .regex(/^(?:\d+|[1-9]\d{0,2}(?:\.\d{3})+)(?:,\d{1,2})?$/, 'Tulis tarif seperti 55.000 atau 3.500,50. Titik untuk ribuan, koma untuk desimal.')
  .transform((value) => Number(value.replace(/\./g, '').replace(',', '.')))
  .pipe(z.number().max(999999999.99, 'Tarif maksimal 999.999.999,99.'));

export function rateInput(value: string): string {
  const [whole = '', fraction] = value.split('.');
  return `${whole.replace(/\B(?=(\d{3})+$)/g, '.')}${fraction ? `,${fraction}` : ''}`;
}

export function formatDateTime(value: string | null): string {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function meterTotal(rate: string, consumption: number): string {
  const { coefficient, scale } = decimalParts(rate);
  return decimalString(coefficient * BigInt(consumption), scale);
}

const meterValue = z.number().int().min(0).max(2147483647);
export const meterSchema = z.object({ initialMeter: meterValue, finalMeter: meterValue })
  .refine((value) => value.finalMeter >= value.initialMeter, 'Meter akhir tidak boleh kurang dari meter awal.');

// Digits only. A pasted "1.250" or "1e3" is refused instead of being read as another number.
export function parseMeter(value: string): number {
  return /^\d+$/.test(value.trim()) ? Number(value) : NaN;
}

interface Reading { periodMonth: string; initialMeter: number | null; finalMeter: number | null }

// A typo such as 1170 for 117 is legal but must be confirmed. 100 m3 is far above a household's month.
export function unusualUsage(usage: number, previous: Reading | null | undefined): string | null {
  const last = previous?.initialMeter != null && previous.finalMeter != null ? previous.finalMeter - previous.initialMeter : null;
  const count = new Intl.NumberFormat('id-ID').format;
  if (last !== null ? usage <= Math.max(30, last * 3) : usage <= 100) return null;
  return last !== null
    ? `Pemakaian ${count(usage)}, jauh di atas bulan sebelumnya (${count(last)}).`
    : `Pemakaian ${count(usage)} sangat besar untuk satu bulan.`;
}

export function openingWarning(initial: number | null, previous: Reading | null | undefined): string | null {
  if (!previous) return null;
  if (previous.finalMeter === null) return `Meter ${previous.periodMonth} belum diisi. Isi dahulu supaya pemakaian tidak ditagih dua kali.`;
  if (initial === null || previous.finalMeter === initial) return null;
  return `Meter awal ${initial} tidak sama dengan meter akhir ${previous.periodMonth}, yaitu ${previous.finalMeter}.`;
}

export function metersReady(record: { initialMeter: number | null; finalMeter: number | null }): boolean {
  return meterSchema.safeParse(record).success;
}
