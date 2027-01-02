import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate';
import { requireAdmin } from '../middleware/auth';
import * as service from '../services/bill-type.service';
import { ok } from '../types';

const router = Router();

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await service.listBillTypes(req.user!.rtId)));
  } catch (error) {
    next(error);
  }
});

router.post('/', requireAdmin, validate(service.billTypeCreateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(201).json(ok(await service.createBillType(req.user!.rtId, req.body)));
    } catch (error) {
      next(error);
    }
  });

router.put('/:id', requireAdmin, validate(z.object({ id: z.string().min(1).max(100, 'ID tidak valid') }), 'params'),
  validate(service.billTypeUpdateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await service.updateBillType(req.user!.rtId, req.params.id, req.body)));
    } catch (error) {
      next(error);
    }
  });

export default router;
