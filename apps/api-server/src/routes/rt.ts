import { Router, Request, Response, NextFunction } from 'express';
import { validate } from '../middleware/validate';
import { requireAdmin } from '../middleware/auth';
import * as service from '../services/rt.service';
import { ok } from '../types';

const router = Router();

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json(ok(await service.getRt(req.user!.rtId, req.user!.userId)));
  } catch (error) {
    next(error);
  }
});

router.put('/', requireAdmin, validate(service.rtUpdateSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(ok(await service.updateRtName(req.user!.rtId, req.user!.userId, req.body)));
    } catch (error) {
      next(error);
    }
  });

export default router;
