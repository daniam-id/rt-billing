import * as dotenv from 'dotenv';
import * as path from 'path';
import { z } from 'zod';

// Search for .env in this order:
// 1. Monorepo root (../../../../ from this file in dev or prod)
// 2. Current working directory
// 3. apps/api-server local
const rootEnv = path.resolve(__dirname, '../../../../.env');
const localEnv = path.resolve(process.cwd(), '.env');
const apiLocalEnv = path.resolve(__dirname, '../../.env');

if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ path: rootEnv });
  dotenv.config({ path: localEnv });
  dotenv.config({ path: apiLocalEnv });
}

const PLACEHOLDER_JWT_SECRET = 'change-me-in-production-use-a-long-random-string';
const JWT_EXPIRES_IN_MESSAGE = 'JWT_EXPIRES_IN must be at least 1 second, given as a number of seconds or a duration such as 15m, 24h, or 7d';
const JWT_DURATION_PATTERN = /^(\d+(?:\.\d+)?|\.\d+)(ms|s|m|h|d|w|y)$/i;
const JWT_UNIT_MS: Record<string, number> = {
  ms: 1,
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
  w: 604_800_000,
  y: 31_557_600_000,
};
const MIN_JWT_EXPIRES_IN_MS = 1000;

function isValidJwtExpiresIn(value: string): boolean {
  if (/^\d+$/.test(value)) {
    const seconds = Number(value);
    return Number.isSafeInteger(seconds) && seconds > 0;
  }
  const match = JWT_DURATION_PATTERN.exec(value);
  if (!match) return false;
  const amount = Number(match[1]);
  const milliseconds = amount * JWT_UNIT_MS[match[2].toLowerCase()];
  return Number.isFinite(milliseconds) && milliseconds >= MIN_JWT_EXPIRES_IN_MS;
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().positive().default(3001),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
    JWT_EXPIRES_IN: z
      .string()
      .default('24h')
      .refine(isValidJwtExpiresIn, { message: JWT_EXPIRES_IN_MESSAGE })
      .transform((value) => (/^\d+$/.test(value) ? Number(value) : value)),
    CORS_ORIGIN: z.string().default('http://localhost:3000'),
    REGISTRATION_OPEN: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    WEB_URL: z
      .string()
      .trim()
      .min(1)
      .default('http://localhost:3000')
      .transform((value) => value.replace(/\/+$/, '')),
    SMTP_URL: z
      .string()
      .optional()
      .transform((value) => value?.trim() || undefined)
      .refine((value) => !value || /^smtps?:\/\//.test(value), {
        message: 'SMTP_URL must start with smtp:// or smtps://',
      }),
    MAIL_FROM: z
      .string()
      .optional()
      .transform((value) => value?.trim() || undefined),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && data.JWT_SECRET === PLACEHOLDER_JWT_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must not use the .env.example placeholder value in production',
      });
    }
    if (data.SMTP_URL && !data.MAIL_FROM) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MAIL_FROM'],
        message: 'MAIL_FROM is required when SMTP_URL is set',
      });
    }
    if (data.NODE_ENV !== 'production' || !data.REGISTRATION_OPEN) return;
    if (!data.SMTP_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['SMTP_URL'],
        message: 'SMTP_URL is required when registration is open in production',
      });
    }
    if (!data.MAIL_FROM && !data.SMTP_URL) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MAIL_FROM'],
        message: 'MAIL_FROM is required when registration is open in production',
      });
    }
    if (!data.WEB_URL.startsWith('https://')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['WEB_URL'],
        message: 'WEB_URL must be an explicit https URL when registration is open in production',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  console.error(parsed.error.flatten().fieldErrors);
  console.error('\n💡 Tip: copy .env.example to .env in the project root:');
  console.error('   cp .env.example .env\n');
  process.exit(1);
}

export const env = parsed.data;
export type Env = z.infer<typeof envSchema>;
