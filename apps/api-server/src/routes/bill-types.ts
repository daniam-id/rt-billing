import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate';
import * as service from '../services/bill-type.service';
import { ok } from '../types';

const router = Router();

router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await service.listBillTypes()));
  } catch (error) {
    next(error);
  }
});

router.put('/:id', validate(z.object({ id: z.string().min(1) }), 'params'),
  validate(service.billTypeUpdateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await service.updateBillType(req.params.id, req.body)));
    } catch (error) {
      next(error);
    }
  });

export default router;
