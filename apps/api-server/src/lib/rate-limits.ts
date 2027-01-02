import { createHash } from 'node:crypto';
import { rateLimit, ipKeyGenerator, type RateLimitRequestHandler } from 'express-rate-limit';
import type { Request, Response } from 'express';
import { fail } from '../types';

export interface RateLimits {
  login: number;
  loginAccount: number;
  mail: number;
  password: number;
}

export interface RateLimiters {
  login: RateLimitRequestHandler;
  loginAccount: RateLimitRequestHandler;
  mail: RateLimitRequestHandler;
  password: RateLimitRequestHandler;
}

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;
const DEFAULTS: RateLimits = { login: 10, loginAccount: 20, mail: 5, password: 20 };
const MAX_LOGIN_USERNAME_LENGTH = 254;

function limitHandler(_req: Request, res: Response): void {
  res.status(429).json(fail('Terlalu banyak percobaan. Coba lagi nanti.'));
}

export function loginAccountKey(req: Request): string {
  const username = typeof req.body?.username === 'string'
    ? req.body.username.trim().toLowerCase().slice(0, MAX_LOGIN_USERNAME_LENGTH)
    : '';
  if (username.length > 0) {
    return `account:${createHash('sha256').update(username).digest('hex')}`;
  }
  return ipKeyGenerator(req.ip ?? '');
}

export function createRateLimiters(overrides: Partial<RateLimits> = {}): RateLimiters {
  const limits = { ...DEFAULTS, ...overrides };
  return {
    login: rateLimit({
      windowMs: FIFTEEN_MINUTES,
      limit: limits.login,
      skipSuccessfulRequests: true,
      handler: limitHandler,
    }),
    loginAccount: rateLimit({
      windowMs: FIFTEEN_MINUTES,
      limit: limits.loginAccount,
      skipSuccessfulRequests: true,
      keyGenerator: loginAccountKey,
      handler: limitHandler,
    }),
    mail: rateLimit({
      windowMs: ONE_HOUR,
      limit: limits.mail,
      handler: limitHandler,
    }),
    password: rateLimit({
      windowMs: FIFTEEN_MINUTES,
      limit: limits.password,
      handler: limitHandler,
    }),
  };
}
