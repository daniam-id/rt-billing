import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { HttpError } from '../types';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({
      ok: false,
      error: err.message,
      details: err.details,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      ok: false,
      error: 'Validation failed',
      details: err.flatten().fieldErrors,
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({ ok: false, error: 'Data dengan nilai yang sama sudah terdaftar' });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({ ok: false, error: 'Record not found' });
      return;
    }
    if (err.code === 'P2003') {
      res.status(409).json({ ok: false, error: 'Cannot delete a resource referenced by billing records' });
      return;
    }
    if (err.code === 'P1008' || err.code === 'P2028' || err.code === 'P2034' ||
        (err.code === 'P2010' && err.meta?.code === '5')) {
      console.warn('[database-contention]', { code: err.code });
      res.status(503).json({ ok: false, error: 'Database busy; retry the request' });
      return;
    }
  }

  console.error('[unhandled]', { name: err instanceof Error ? err.name : 'UnknownError' });
  res.status(500).json({ ok: false, error: 'Internal server error' });
}
