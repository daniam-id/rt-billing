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

export function formatDateTime(value: string | null): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function meterTotal(rate: string, consumption: number): string {
  const { coefficient, scale } = decimalParts(rate);
  return decimalString(coefficient * BigInt(consumption), scale);
}

const meterValue = z.number().int().min(0).max(2147483647);
export const meterSchema = z.object({ initialMeter: meterValue, finalMeter: meterValue })
  .refine((value) => value.finalMeter >= value.initialMeter, 'Final meter must be at least the initial meter.');

export function metersReady(record: { initialMeter: number | null; finalMeter: number | null }): boolean {
  return meterSchema.safeParse(record).success;
}
