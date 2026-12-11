import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import authRoutes from './routes/auth';
import { requireAuth } from './middleware/auth';
import { errorHandler } from './middleware/errorHandler';
import { HttpError, ok } from './types';
import householdRoutes from './routes/households';
import billingRoutes from './routes/billing';
import dashboardRoutes from './routes/dashboard';
import billTypeRoutes from './routes/bill-types';
import { prisma } from './lib/prisma';

export function createApp() {
  const app = express();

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

  // Public auth route
  app.use('/api/v1/auth', authRoutes);

  // All other routes require JWT
  app.use('/api/v1', requireAuth);

  app.use('/api/v1/households', householdRoutes);
  app.use('/api/v1/billing', billingRoutes);
  app.use('/api/v1/dashboard', dashboardRoutes);
  app.use('/api/v1/bill-types', billTypeRoutes);

  // 404 for unknown routes
  app.use((req: Request, _res: Response, next: NextFunction) => {
    next(new HttpError(404, `Route not found: ${req.method} ${req.path}`));
  });

  // Global error handler
  app.use(errorHandler);

  return app;
}
