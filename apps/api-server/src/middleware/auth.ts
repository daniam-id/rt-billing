import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { HttpError } from '../types';
import { z } from 'zod';

export interface AuthPayload {
  userId: string;
  username: string;
  role: string;
}

const claimsSchema = z.object({
  userId: z.string().min(1),
  username: z.string().min(1),
  role: z.string().min(1),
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

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(new HttpError(401, 'Missing or invalid Authorization header'));
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    return next(new HttpError(401, 'Empty bearer token'));
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    const claims = claimsSchema.safeParse(decoded);
    if (!claims.success) return next(new HttpError(401, 'Invalid or expired token'));
    req.user = claims.data;
    next();
  } catch {
    next(new HttpError(401, 'Invalid or expired token'));
  }
}
