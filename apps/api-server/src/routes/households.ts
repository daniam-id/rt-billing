import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate';
import { requireAdmin } from '../middleware/auth';
import * as service from '../services/household.service';
import { HttpError, ok } from '../types';

const router = Router();

function hasControlCharacter(value: string, allowLineBreaks: boolean): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f)) {
      if (allowLineBreaks && (code === 0x09 || code === 0x0a)) continue;
      return true;
    }
  }
  return false;
}

const houseNumberSchema = z
  .string()
  .min(1, 'Nomor rumah wajib diisi')
  .max(50, 'Nomor rumah maksimal 50 karakter')
  .refine((value) => value.trim().length > 0, 'Nomor rumah wajib diisi')
  .refine((value) => !hasControlCharacter(value, false), 'Nomor rumah tidak boleh berisi karakter kontrol');

const headOfFamilySchema = z
  .string()
  .min(1, 'Nama kepala keluarga wajib diisi')
  .max(100, 'Nama kepala keluarga maksimal 100 karakter')
  .refine((value) => value.trim().length > 0, 'Nama kepala keluarga wajib diisi')
  .refine((value) => !hasControlCharacter(value, false), 'Nama kepala keluarga tidak boleh berisi karakter kontrol');

const phoneSchema = z
  .string()
  .max(30, 'Nomor telepon maksimal 30 karakter')
  .refine((value) => !hasControlCharacter(value, false), 'Nomor telepon tidak boleh berisi karakter kontrol')
  .nullable()
  .optional();

const addressSchema = z
  .string()
  .max(300, 'Alamat maksimal 300 karakter')
  .refine((value) => !hasControlCharacter(value, true), 'Alamat tidak boleh berisi karakter kontrol')
  .nullable()
  .optional();

const notesSchema = z
  .string()
  .max(500, 'Catatan maksimal 500 karakter')
  .refine((value) => !hasControlCharacter(value, true), 'Catatan tidak boleh berisi karakter kontrol')
  .nullable()
  .optional();

const createSchema = z.object({
  houseNumber: houseNumberSchema,
  headOfFamily: headOfFamilySchema,
  phone: phoneSchema,
  address: addressSchema,
  status: z.enum(['Active', 'Vacant']).default('Active'),
  notes: notesSchema,
});

const updateSchema = createSchema.partial();

const idParam = z.object({ id: z.string().min(1).max(100, 'ID tidak valid') });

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
