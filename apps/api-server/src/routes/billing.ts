import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate';
import { requireAdmin } from '../middleware/auth';
import * as service from '../services/billing.service';
import { ok } from '../types';

const router = Router();

const periodSchema = z.object({
  period: service.periodSchema,
});

const meterSchema = service.meterSchema;

const idParam = z.object({ id: z.string().min(1).max(100, 'ID tidak valid') });

router.post(
  '/initialize',
  requireAdmin,
  validate(periodSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await service.initializePeriod(req.user!.rtId, req.body.period);
      res.status(201).json(ok(data));
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/reset/:period',
  requireAdmin,
  validate(periodSchema.pick({ period: true }), 'params'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await service.resetPeriod(req.user!.rtId, req.params.period);
      res.json(ok(data));
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/meter/:id',
  requireAdmin,
  validate(idParam, 'params'),
  validate(meterSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await service.updateMeter(req.user!.rtId, req.params.id, req.body);
      res.json(ok(data));
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/pay/:id',
  requireAdmin,
  validate(idParam, 'params'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await service.markPaid(req.user!.rtId, req.params.id);
      res.json(ok(data));
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/records',
  validate(z.object({ period: service.periodSchema.optional() }), 'query'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const period = typeof req.query.period === 'string' ? req.query.period : undefined;
      const data = await service.listRecords(req.user!.rtId, period);
      res.json(ok(data));
    } catch (err) {
      next(err);
    }
  }
);

export default router;
