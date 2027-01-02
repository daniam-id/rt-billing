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
const LOOPBACK_HOSTNAMES = new Set(['localhost', '::1']);
const UNSPECIFIED_HOSTNAMES = new Set(['::']);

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

interface ParsedOrigin {
  protocol: 'http:' | 'https:';
  hostname: string;
  origin: string;
}

function parseOrigin(value: string): ParsedOrigin | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.username || url.password) return null;
  if (url.pathname !== '/' || url.search || url.hash) return null;
  return { protocol: url.protocol, hostname: url.hostname.toLowerCase(), origin: url.origin };
}

function normalizeHostname(hostname: string): string {
  const trimmed = hostname.toLowerCase().replace(/\.+$/, '');
  return trimmed.startsWith('[') && trimmed.endsWith(']') ? trimmed.slice(1, -1) : trimmed;
}

function isIpv4Host(hostname: string, firstOctet: number): boolean {
  const parts = hostname.split('.');
  return parts.length === 4 &&
    parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255) &&
    Number(parts[0]) === firstOctet;
}

function isLoopbackHost(hostname: string): boolean {
  const normalized = normalizeHostname(hostname);
  return LOOPBACK_HOSTNAMES.has(normalized) || isIpv4Host(normalized, 127);
}

function isUnspecifiedHost(hostname: string): boolean {
  const normalized = normalizeHostname(hostname);
  return UNSPECIFIED_HOSTNAMES.has(normalized) || isIpv4Host(normalized, 0);
}

function normalizeCorsOrigins(raw: string | undefined, production: boolean): { value: string; error?: string } {
  const source = raw?.trim();
  if (!source) {
    if (production) return { value: '', error: 'CORS_ORIGIN must be set explicitly in production' };
    return { value: 'http://localhost:3000' };
  }
  const entries = source.split(',').map((entry) => entry.trim());
  if (entries.some((entry) => entry.length === 0)) {
    return { value: '', error: 'CORS_ORIGIN must contain a comma-separated list of origins' };
  }
  if (entries.some((entry) => entry.includes('*'))) {
    return { value: '', error: 'CORS_ORIGIN must not contain a wildcard origin' };
  }
  const origins: string[] = [];
  for (const entry of entries) {
    const parsed = parseOrigin(entry);
    if (!parsed) {
      return {
        value: '',
        error: 'CORS_ORIGIN must contain valid origins without credentials, paths, query, or fragments',
      };
    }
    if (production && parsed.protocol !== 'https:' && !isLoopbackHost(parsed.hostname)) {
      return {
        value: '',
        error: 'CORS_ORIGIN must use https origins in production; only explicit loopback http origins are allowed locally',
      };
    }
    if (!origins.includes(parsed.origin)) origins.push(parsed.origin);
  }
  return { value: origins.join(',') };
}

function normalizeProductionWebUrl(raw: string | undefined): { value: string; error?: string } {
  const source = raw?.trim();
  if (!source) return { value: '', error: 'WEB_URL is required in production as an explicit https URL' };
  const parsed = parseOrigin(source);
  if (!parsed || parsed.protocol !== 'https:' || isLoopbackHost(parsed.hostname) || isUnspecifiedHost(parsed.hostname)) {
    return { value: '', error: 'WEB_URL must be an explicit https URL in production' };
  }
  return { value: parsed.origin };
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().positive().default(3001),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    JWT_SECRET: z.string().min(1, 'JWT_SECRET is required'),
    JWT_EXPIRES_IN: z
      .string()
      .default('24h')
      .refine(isValidJwtExpiresIn, { message: JWT_EXPIRES_IN_MESSAGE })
      .transform((value) => (/^\d+$/.test(value) ? Number(value) : value)),
    CORS_ORIGIN: z.string().optional(),
    REGISTRATION_OPEN: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    WEB_URL: z.string().trim().optional(),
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
    TRUST_PROXY: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const production = data.NODE_ENV === 'production';
    if (production && data.JWT_SECRET === PLACEHOLDER_JWT_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must not use the .env.example placeholder value in production',
      });
    } else if (production && data.JWT_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must be at least 32 characters in production',
      });
    } else if (!production && data.JWT_SECRET.length < 16) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must be at least 16 characters',
      });
    }

    if (production) {
      const webUrl = normalizeProductionWebUrl(data.WEB_URL);
      if (webUrl.error) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['WEB_URL'], message: webUrl.error });
      }
    } else if (data.WEB_URL !== undefined && data.WEB_URL.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['WEB_URL'],
        message: 'WEB_URL must not be empty',
      });
    }

    const cors = normalizeCorsOrigins(data.CORS_ORIGIN, production);
    if (cors.error) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['CORS_ORIGIN'], message: cors.error });
    }

    const trustProxy = data.TRUST_PROXY?.trim();
    if (production && !trustProxy) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['TRUST_PROXY'],
        message: 'TRUST_PROXY must be set explicitly in production (0 for a direct connection, 1 behind one reverse proxy)',
      });
    } else if (trustProxy && (!/^\d+$/.test(trustProxy) || Number(trustProxy) > 10)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['TRUST_PROXY'],
        message: 'TRUST_PROXY must be an integer between 0 and 10',
      });
    }

    if (data.SMTP_URL && !data.MAIL_FROM) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MAIL_FROM'],
        message: 'MAIL_FROM is required when SMTP_URL is set',
      });
    }
    if (!production || !data.REGISTRATION_OPEN) return;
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
  })
  .transform((data) => {
    const production = data.NODE_ENV === 'production';
    const cors = normalizeCorsOrigins(data.CORS_ORIGIN, production);
    const trustProxy = data.TRUST_PROXY?.trim();
    const webUrl = production
      ? normalizeProductionWebUrl(data.WEB_URL).value
      : (data.WEB_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
    return {
      ...data,
      WEB_URL: webUrl,
      CORS_ORIGIN: cors.value,
      TRUST_PROXY: trustProxy ? Number(trustProxy) : 0,
    };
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
