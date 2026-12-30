import { Prisma } from '@prisma/client';
import { HttpError } from '../types';

export const MAX_MONEY = new Prisma.Decimal('999999999.99');

export function money(value: string | number | Prisma.Decimal): Prisma.Decimal {
  if (!(value instanceof Prisma.Decimal) && !/^\d+(\.\d{1,2})?$/.test(String(value))) {
    throw new HttpError(400, 'Nominal harus berupa angka nol atau lebih, dengan paling banyak dua angka desimal');
  }
  const amount = new Prisma.Decimal(value);
  if (!amount.isFinite() || amount.isNegative() || amount.decimalPlaces() > 2 || amount.gt(MAX_MONEY)) {
    throw new HttpError(400, 'Nominal harus antara 0 dan 999.999.999,99, dengan paling banyak dua angka desimal');
  }
  return amount;
}

export function meterAmount(rate: Prisma.Decimal, initial: number, final: number): Prisma.Decimal {
  return money(money(rate).mul(final - initial));
}
