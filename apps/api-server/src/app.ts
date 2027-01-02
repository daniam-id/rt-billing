import { randomUUID } from 'node:crypto';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { createAuthRouter } from './routes/auth';
import { createAccountRouter } from './routes/account';
import { createRateLimiters, type RateLimits } from './lib/rate-limits';
import { requireAuth } from './middleware/auth';
import { errorHandler } from './middleware/errorHandler';
import { HttpError, ok } from './types';
import householdRoutes from './routes/households';
import billingRoutes from './routes/billing';
import dashboardRoutes from './routes/dashboard';
import billTypeRoutes from './routes/bill-types';
import rtRoutes from './routes/rt';
import { prisma } from './lib/prisma';

const PRODUCTION_ACCESS_LOG_FORMAT =
  ':remote-addr - :remote-user [:date[clf]] ":method :url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent" requestId=:request-id';
const DEVELOPMENT_ACCESS_LOG_FORMAT =
  ':method :url :status :response-time ms - :res[content-length] requestId=:request-id';

morgan.token('request-id', (_req, res) => {
  const locals = (res as { locals?: { requestId?: unknown } }).locals;
  return typeof locals?.requestId === 'string' ? locals.requestId : '-';
});

export function createApp(options: { rateLimits?: Partial<RateLimits> } = {}) {
  const app = express();
  app.set('trust proxy', env.TRUST_PROXY);
  const limiters = createRateLimiters(options.rateLimits);

  app.use((_req: Request, res: Response, next: NextFunction) => {
    const requestId = randomUUID();
    res.locals.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    next();
  });
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  if (env.NODE_ENV !== 'test') {
    app.use(morgan(env.NODE_ENV === 'production' ? PRODUCTION_ACCESS_LOG_FORMAT : DEVELOPMENT_ACCESS_LOG_FORMAT));
  }

  app.get('/health', async (_req: Request, res: Response) => {
    try {
      await prisma.user.count();
      res.json(ok({ status: 'ok', timestamp: new Date().toISOString() }));
    } catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error &&
        typeof (error as { code?: unknown }).code === 'string' ? (error as { code: string }).code : undefined;
      console.error('[readiness]', {
        name: error instanceof Error ? error.name : 'UnknownError',
        code,
        requestId: res.locals.requestId,
      });
      res.status(503).json({ ok: false, error: 'Database unavailable' });
    }
  });

  app.use('/api/v1/auth', createAuthRouter(limiters));

  app.use('/api/v1', requireAuth);

  app.use('/api/v1/households', householdRoutes);
  app.use('/api/v1/billing', billingRoutes);
  app.use('/api/v1/dashboard', dashboardRoutes);
  app.use('/api/v1/bill-types', billTypeRoutes);
  app.use('/api/v1/rt', rtRoutes);
  app.use('/api/v1/account', createAccountRouter(limiters));

  app.use((req: Request, _res: Response, next: NextFunction) => {
    next(new HttpError(404, `Alamat API tidak ditemukan: ${req.method} ${req.path}`));
  });

  app.use(errorHandler);

  return app;
}
