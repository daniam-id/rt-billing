import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate';
import * as service from '../services/dashboard.service';
import { periodSchema } from '../services/billing.service';
import { ok } from '../types';

const router = Router();

const querySchema = z.object({
  period: periodSchema,
});

router.get(
  '/',
  validate(querySchema, 'query'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await service.getDashboard(req.user!.rtId, req.query.period as string);
      res.json(ok(data));
    } catch (err) {
      next(err);
    }
  }
);

router.get('/periods', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await service.listAvailablePeriods(req.user!.rtId);
    res.json(ok(data));
  } catch (err) {
    next(err);
  }
});

export default router;
