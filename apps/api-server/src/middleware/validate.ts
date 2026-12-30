import { Request, Response, NextFunction } from 'express';
import { z, ZodIssueCode, ZodSchema } from 'zod';
import { HttpError } from '../types';

// Fallback for schema rules without their own message; Zod's defaults are English.
z.setErrorMap((issue) => ({
  message: issue.code === ZodIssueCode.invalid_type && issue.received === 'undefined' ? 'Wajib diisi'
    : issue.code === ZodIssueCode.unrecognized_keys ? 'Data berisi kolom yang tidak dikenal'
    : 'Nilai tidak valid',
}));

type Source = 'body' | 'query' | 'params';

export function validate(schema: ZodSchema, source: Source = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const flat = result.error.flatten();
      return next(new HttpError(400, result.error.issues[0]?.message ?? 'Data yang dikirim tidak valid', flat.fieldErrors));
    }
    (req as unknown as Record<Source, unknown>)[source] = result.data;
    next();
  };
}
