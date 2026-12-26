import { z } from 'zod';

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export const emailSchema = z.string().trim().toLowerCase().email('Email tidak valid').max(254, 'Email tidak valid');
