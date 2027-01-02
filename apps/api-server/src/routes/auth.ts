import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate';
import * as authService from '../services/auth.service';
import * as accountService from '../services/account.service';
import { emailSchema } from '../lib/identity';
import { env } from '../config/env';
import { HttpError, ok } from '../types';
import type { RateLimiters } from '../lib/rate-limits';

const loginSchema = z.object({
  username: z.string().min(1, 'Email atau nama pengguna wajib diisi').max(254, 'Email atau nama pengguna maksimal 254 karakter'),
  password: z.string().min(1, 'Password wajib diisi').max(200, 'Password maksimal 200 karakter'),
});

const forgotPasswordSchema = z.object({ email: emailSchema });
const tokenSchema = z.object({ token: z.string().min(1, 'Token wajib diisi').max(256, 'Token tidak valid') });
const setPasswordSchema = z.object({
  token: z.string().min(1, 'Token wajib diisi').max(256, 'Token tidak valid'),
  password: accountService.passwordSchema,
});

const EMAIL_SENT_MESSAGE = 'Cek email Anda untuk membuat password.';

function requireRegistrationOpen(_req: Request, _res: Response, next: NextFunction): void {
  if (!env.REGISTRATION_OPEN) {
    next(new HttpError(403, 'Pendaftaran segera dibuka'));
    return;
  }
  next();
}

export function createAuthRouter(limiters: RateLimiters): Router {
  const router = Router();

  router.get('/registration', (_req: Request, res: Response) => {
    res.json(ok({ open: env.REGISTRATION_OPEN }));
  });

  router.post(
    '/login',
    limiters.login,
    limiters.loginAccount,
    validate(loginSchema, 'body'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const result = await authService.login(req.body);
        res.status(200).json(ok(result));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/register',
    requireRegistrationOpen,
    limiters.mail,
    validate(accountService.registerSchema, 'body'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        await accountService.register(req.body);
        res.status(202).json(ok({ message: EMAIL_SENT_MESSAGE }));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/forgot-password',
    limiters.mail,
    validate(forgotPasswordSchema, 'body'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        await accountService.requestPasswordLink(req.body.email);
        res.status(202).json(ok({ message: EMAIL_SENT_MESSAGE }));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/password-link',
    limiters.password,
    validate(tokenSchema, 'body'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        res.json(ok(await accountService.inspectLink(req.body.token)));
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/set-password',
    limiters.password,
    validate(setPasswordSchema, 'body'),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        await accountService.setPassword(req.body.token, req.body.password);
        res.status(204).end();
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
