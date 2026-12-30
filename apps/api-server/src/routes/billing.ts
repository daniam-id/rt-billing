import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate';
import * as service from '../services/billing.service';
import { ok } from '../types';

const router = Router();

const periodSchema = z.object({
  period: service.periodSchema,
});

const meterSchema = service.meterSchema;

const idParam = z.object({ id: z.string().min(1) });

router.post(
  '/initialize',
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

router.post(
  '/complete',
  validate(periodSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await service.completePeriod(req.user!.rtId, req.body.period);
      res.json(ok(data));
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/reset/:period',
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
  validate(idParam, 'params'),
  validate(service.payBillSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await service.markPaid(req.user!.rtId, req.params.id, req.user!, req.body);
      res.json(ok(data));
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/void/:id',
  validate(idParam, 'params'),
  validate(service.voidPaymentSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await service.voidPayment(req.user!.rtId, req.params.id, req.user!, req.body);
      res.json(ok(data));
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/events',
  validate(periodSchema, 'query'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await service.listPaymentEvents(req.user!.rtId, String(req.query.period));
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
