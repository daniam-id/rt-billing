import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { HttpError } from '../types';

const CLIENT_ERROR_MESSAGES: Record<string, string> = {
  'entity.parse.failed': 'Format data yang dikirim tidak valid',
  'entity.too.large': 'Ukuran data yang dikirim terlalu besar',
  'encoding.unsupported': 'Encoding data tidak didukung',
  'charset.unsupported': 'Encoding data tidak didukung',
  'request.aborted': 'Permintaan dibatalkan',
  'request.size.invalid': 'Ukuran data yang dikirim tidak valid',
  'entity.verify.failed': 'Data yang dikirim tidak valid',
};

const DATABASE_UNAVAILABLE_CODES = new Set([
  'P1000', 'P1001', 'P1002', 'P1003', 'P1011', 'P1017', 'P2021', 'P2022', 'P2024',
]);
const DATABASE_CONTENTION_CODES = new Set(['P1008', 'P2028', 'P2034']);
const DATABASE_UNAVAILABLE_MESSAGE = 'Layanan database sedang tidak tersedia. Coba lagi sebentar lagi';
const DATABASE_CONTENTION_MESSAGE = 'Server sedang sibuk. Coba lagi sebentar lagi';

interface ClientErrorLike {
  status: number;
  type?: string;
  name: string;
}

function requestIdOf(res: Response): string {
  const id = res.locals?.requestId;
  return typeof id === 'string' && id.length > 0 ? id : 'unknown';
}

function asClientError(err: unknown): ClientErrorLike | null {
  if (typeof err !== 'object' || err === null) return null;
  const candidate = err as { status?: unknown; statusCode?: unknown; expose?: unknown; type?: unknown; name?: unknown };
  const status = typeof candidate.status === 'number' ? candidate.status
    : typeof candidate.statusCode === 'number' ? candidate.statusCode : null;
  if (status === null || status < 400 || status >= 500 || candidate.expose !== true) return null;
  return {
    status,
    type: typeof candidate.type === 'string' ? candidate.type : undefined,
    name: typeof candidate.name === 'string' ? candidate.name : 'Error',
  };
}

function clientErrorMessage(error: ClientErrorLike): string {
  if (error.type && CLIENT_ERROR_MESSAGES[error.type]) return CLIENT_ERROR_MESSAGES[error.type];
  if (error.status === 413) return CLIENT_ERROR_MESSAGES['entity.too.large'];
  if (error.status === 415) return CLIENT_ERROR_MESSAGES['encoding.unsupported'];
  return 'Permintaan tidak valid';
}

function prismaErrorCode(err: unknown): string | undefined {
  if (err instanceof Prisma.PrismaClientKnownRequestError) return err.code;
  if (err instanceof Prisma.PrismaClientInitializationError) return err.errorCode ?? 'INITIALIZATION';
  return undefined;
}

function errorCodeOf(err: unknown): string | undefined {
  if (typeof err !== 'object' || err === null || !('code' in err)) return undefined;
  const code = (err as { code?: unknown }).code;
  return typeof code === 'string' && code.length > 0 ? code : undefined;
}

function sanitizeLogMessage(message: string): string {
  let singleLine = '';
  for (const char of message) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f) || code === 0x2028 || code === 0x2029) {
      singleLine += `\\u${code.toString(16).padStart(4, '0')}`;
    } else {
      singleLine += char;
    }
  }
  return singleLine.length > 300 ? `${singleLine.slice(0, 300)}...` : singleLine;
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  const requestId = requestIdOf(res);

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
      error: 'Data yang dikirim tidak valid',
      details: err.flatten().fieldErrors,
    });
    return;
  }

  const clientError = asClientError(err);
  if (clientError) {
    console.warn('[request-rejected]', {
      name: clientError.name,
      code: clientError.type ?? `HTTP_${clientError.status}`,
      status: clientError.status,
      requestId,
    });
    res.status(clientError.status).json({ ok: false, error: clientErrorMessage(clientError) });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({ ok: false, error: 'Data dengan nilai yang sama sudah terdaftar' });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({ ok: false, error: 'Data tidak ditemukan. Muat ulang halaman' });
      return;
    }
    if (err.code === 'P2003') {
      res.status(409).json({ ok: false, error: 'Data tidak dapat dihapus karena sudah memiliki tagihan' });
      return;
    }
    if (DATABASE_CONTENTION_CODES.has(err.code) || (err.code === 'P2010' && err.meta?.code === '5')) {
      console.warn('[database-contention]', { name: err.name, code: err.code, requestId });
      res.status(503).json({ ok: false, error: DATABASE_CONTENTION_MESSAGE });
      return;
    }
    if (DATABASE_UNAVAILABLE_CODES.has(err.code)) {
      console.error('[database-unavailable]', { name: err.name, code: err.code, requestId });
      res.status(503).json({ ok: false, error: DATABASE_UNAVAILABLE_MESSAGE });
      return;
    }
  }

  if (err instanceof Prisma.PrismaClientInitializationError) {
    console.error('[database-unavailable]', { name: err.name, code: prismaErrorCode(err), requestId });
    res.status(503).json({ ok: false, error: DATABASE_UNAVAILABLE_MESSAGE });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError ||
      err instanceof Prisma.PrismaClientUnknownRequestError ||
      err instanceof Prisma.PrismaClientRustPanicError ||
      err instanceof Prisma.PrismaClientValidationError) {
    const code = prismaErrorCode(err);
    console.error('[unhandled]', { name: err.name, ...(code ? { code } : {}), requestId });
    res.status(500).json({ ok: false, error: 'Terjadi kesalahan pada server. Coba lagi' });
    return;
  }

  const code = errorCodeOf(err);
  console.error('[unhandled]', {
    name: err instanceof Error ? err.name : 'UnknownError',
    ...(code ? { code } : {}),
    message: sanitizeLogMessage(err instanceof Error ? err.message : 'Unknown error'),
    requestId,
  });
  res.status(500).json({ ok: false, error: 'Terjadi kesalahan pada server. Coba lagi' });
}
