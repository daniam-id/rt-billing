import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate';
import * as accountService from '../services/account.service';
import { emailSchema } from '../lib/identity';
import { ok } from '../types';
import type { RateLimiters } from '../lib/rate-limits';

const emailChangeSchema = z.object({
  newEmail: emailSchema,
  password: z.string().min(1, 'Password sekarang wajib diisi'),
});

const EMAIL_CHANGE_MESSAGE =
  'Jika email baru dapat digunakan, kami telah mengirim link verifikasi ke email tersebut.';

export function createAccountRouter(limiters: RateLimiters): Router {
  const router = Router();

  router.post(
    '/email',
    limiters.mail,
    validate(emailChangeSchema),
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        await accountService.requestEmailChange(req.user!.userId, req.body.newEmail, req.body.password);
        res.status(202).json(ok({ message: EMAIL_CHANGE_MESSAGE }));
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
