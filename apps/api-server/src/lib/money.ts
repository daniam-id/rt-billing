import { Prisma } from '@prisma/client';
import { HttpError } from '../types';

export const MAX_MONEY = new Prisma.Decimal('999999999.99');

export function money(value: string | number | Prisma.Decimal): Prisma.Decimal {
  if (!(value instanceof Prisma.Decimal) && !/^\d+(\.\d{1,2})?$/.test(String(value))) {
    throw new HttpError(400, 'Money must be a non-negative decimal with at most two fractional digits');
  }
  const amount = new Prisma.Decimal(value);
  if (!amount.isFinite() || amount.isNegative() || amount.decimalPlaces() > 2 || amount.gt(MAX_MONEY)) {
    throw new HttpError(400, 'Money must be between 0 and 999999999.99 with at most two fractional digits');
  }
  return amount;
}

export function meterAmount(rate: Prisma.Decimal, initial: number, final: number): Prisma.Decimal {
  return money(money(rate).mul(final - initial));
}
