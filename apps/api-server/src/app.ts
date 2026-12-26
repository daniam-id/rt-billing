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

export function createApp(options: { rateLimits?: Partial<RateLimits> } = {}) {
  const app = express();
  app.set('trust proxy', env.TRUST_PROXY);
  const limiters = createRateLimiters(options.rateLimits);

  // Security & parsing
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  if (env.NODE_ENV !== 'test') app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));

  // Health check (public)
  app.get('/health', async (_req: Request, res: Response) => {
    try {
      await prisma.user.count();
      res.json(ok({ status: 'ok', timestamp: new Date().toISOString() }));
    } catch (error) {
      console.error('[readiness]', { name: error instanceof Error ? error.name : 'UnknownError' });
      res.status(503).json({ ok: false, error: 'Database unavailable' });
    }
  });

  // Public auth routes
  app.use('/api/v1/auth', createAuthRouter(limiters));

  // All other routes require JWT
  app.use('/api/v1', requireAuth);

  app.use('/api/v1/households', householdRoutes);
  app.use('/api/v1/billing', billingRoutes);
  app.use('/api/v1/dashboard', dashboardRoutes);
  app.use('/api/v1/bill-types', billTypeRoutes);
  app.use('/api/v1/rt', rtRoutes);
  app.use('/api/v1/account', createAccountRouter(limiters));

  // 404 for unknown routes
  app.use((req: Request, _res: Response, next: NextFunction) => {
    next(new HttpError(404, `Route not found: ${req.method} ${req.path}`));
  });

  // Global error handler
  app.use(errorHandler);

  return app;
}
