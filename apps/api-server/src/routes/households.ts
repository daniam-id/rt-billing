import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate';
import { requireAdmin } from '../middleware/auth';
import * as service from '../services/household.service';
import { HttpError, ok } from '../types';

const router = Router();

const createSchema = z.object({
  houseNumber: z.string().min(1, 'Nomor rumah wajib diisi'),
  headOfFamily: z.string().min(1, 'Nama kepala keluarga wajib diisi'),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  status: z.enum(['Active', 'Vacant']).default('Active'),
  notes: z.string().optional().nullable(),
});

const updateSchema = createSchema.partial();

const idParam = z.object({ id: z.string().min(1) });

router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await service.listHouseholds(req.user!.rtId);
    res.json(ok(data));
  } catch (err) {
    next(err);
  }
});

router.get(
  '/:id',
  validate(idParam, 'params'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await service.getHousehold(req.user!.rtId, req.params.id);
      if (!data) throw new HttpError(404, 'Warga tidak ditemukan. Muat ulang halaman');
      res.json(ok(data));
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/',
  requireAdmin,
  validate(createSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await service.createHousehold(req.user!.rtId, req.body);
      res.status(201).json(ok(data));
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/:id',
  requireAdmin,
  validate(idParam, 'params'),
  validate(updateSchema, 'body'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await service.updateHousehold(req.user!.rtId, req.params.id, req.body);
      res.json(ok(data));
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:id',
  requireAdmin,
  validate(idParam, 'params'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await service.deleteHousehold(req.user!.rtId, req.params.id);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

export default router;
