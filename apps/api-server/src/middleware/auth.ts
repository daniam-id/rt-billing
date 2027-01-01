import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { HttpError } from '../types';
import { prisma } from '../lib/prisma';
import { z } from 'zod';

export interface AuthPayload {
  userId: string;
  username: string;
  role: string;
  rtId: string;
}

const claimsSchema = z.object({
  userId: z.string().min(1),
  username: z.string().min(1),
  role: z.string().min(1),
  sessionVersion: z.number().int(),
  exp: z.number().int(),
  iat: z.number().int(),
});

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(new HttpError(401, 'Silakan masuk terlebih dahulu'));
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    return next(new HttpError(401, 'Silakan masuk terlebih dahulu'));
  }

  let claims: z.infer<typeof claimsSchema>;
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    const parsed = claimsSchema.safeParse(decoded);
    if (!parsed.success) return next(new HttpError(401, 'Sesi sudah berakhir. Silakan masuk kembali'));
    claims = parsed.data;
  } catch {
    return next(new HttpError(401, 'Sesi sudah berakhir. Silakan masuk kembali'));
  }

  try {
    const user = await prisma.user.findUnique({ where: { id: claims.userId } });
    if (!user || user.sessionVersion !== claims.sessionVersion) {
      return next(new HttpError(401, 'Sesi sudah berakhir. Silakan masuk kembali'));
    }
    req.user = { userId: user.id, username: user.username, role: user.role, rtId: user.rtId };
  } catch (error) {
    return next(error);
  }
  next();
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(new HttpError(401, 'Silakan masuk terlebih dahulu'));
    return;
  }
  if (req.user.role !== 'admin') {
    next(new HttpError(403, 'Anda tidak memiliki izin untuk melakukan tindakan ini'));
    return;
  }
  next();
}
