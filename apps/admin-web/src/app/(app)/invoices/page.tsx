'use client';

import { useRef, useState } from 'react';
import axios from 'axios';
import { z } from 'zod';
import { BillType, useBillTypes, useCreateBillType, useUpdateBillType } from '@/hooks/useBillTypes';
import { getErrorMessage } from '@/lib/axios';
import { formatIDR } from '@/lib/billing';
import { QueryStatus } from '@/components/QueryStatus';
import { TableSkeleton } from '@/components/TransactionTable';
import { Alert, Badge, Button, EmptyState, Input, PageHeader, Select } from '@/components/ui';
import { gsap, useGSAP } from '@/lib/gsap';
import { MOTION, prefersReducedMotion } from '@/lib/motion';
import { IconPlus, IconReceipt } from '@/components/icons';

const rateSchema = z
  .string()
  .trim()
  .regex(/^\d+(?:\.\d+)?$/, 'Masukkan tarif nol atau lebih. Gunakan titik untuk desimal.')
  .transform(Number)
  .pipe(z.number().finite().nonnegative().max(Number.MAX_SAFE_INTEGER));

const addRateSchema = z
  .string()
  .trim()
  .regex(/^\d+(?:\.\d{1,2})?$/, 'Isi tarif dengan angka 0 atau lebih, maksimal 2 angka desimal.')
  .transform(Number)
  .pipe(z.number().finite().nonnegative().max(999999999.99, 'Tarif maksimal 999999999.99.'));

const ZERO_RATE_ACTIVE_ERROR = 'Isi tarif lebih dari 0 sebelum mengaktifkan.';

function RateForm({ type, stale }: { type: BillType; stale: boolean }) {
  const [rate, setRate] = useState(type.ratePerUnit);
  const [active, setActive] = useState(type.isActive);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const update = useUpdateBillType();
  const dirty = rate !== type.ratePerUnit || active !== type.isActive;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    setError(null);
    const parsed = rateSchema.safeParse(rate);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Masukkan tarif yang valid.');
      return;
    }
    if (active && parsed.data <= 0) {
      setError(ZERO_RATE_ACTIVE_ERROR);
      return;
    }
    update.mutate(
      { id: type.id, ratePerUnit: parsed.data, isActive: active },
      {
        onSuccess: (result) => {
          setRate(result.ratePerUnit);
          setActive(result.isActive);
          setSaved(true);
        },
        onError: (e) =>
          setError(
            `Rate not confirmed saved. ${getErrorMessage(e)} Reload rates to confirm the current value before retrying.`
          ),
      }
    );
  }

  return (
    <form
      aria-label={type.name}
      data-rate-card={type.id}
      onSubmit={submit}
      noValidate
      className="space-y-4 rounded-xl border border-border bg-canvas p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-semibold text-text-primary">{type.name}</h2>
        <Badge>{type.chargeType === 'Flat' ? 'Tetap' : 'Per meter'}</Badge>
        <Badge variant={type.isActive ? 'active' : 'vacant'}>{type.isActive ? 'Aktif' : 'Nonaktif'}</Badge>
      </div>
      <p className="text-sm text-text-secondary">
        Tarif saat ini: <span className="font-medium text-text-primary">{formatIDR(type.ratePerUnit)}</span>
        {type.unit ? ` / ${type.unit}` : ' per bill'}
      </p>
      <div className="flex flex-wrap items-end gap-4">
        <label className="w-full text-xs font-medium text-text-secondary sm:w-56">
          Tarif per satuan (Rp)
          <Input
            inputMode="decimal"
            value={rate}
            disabled={update.isPending || stale}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `rate-error-${type.id}` : undefined}
            onChange={(e) => {
              setRate(e.target.value);
              setSaved(false);
            }}
            className="mt-1"
          />
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm text-text-primary">
          <input
            type="checkbox"
            checked={active}
            disabled={update.isPending || stale}
            onChange={(e) => {
              setActive(e.target.checked);
              setSaved(false);
            }}
            className="h-5 w-5 accent-brand"
          />
          Aktif untuk tagihan baru
        </label>
        <Button type="submit" disabled={update.isPending || stale || !dirty}>
          {update.isPending ? 'Menyimpan tarif…' : 'Simpan tarif'}
        </Button>
      </div>
      {error && (
        <Alert tone="error" inline>
          <span id={`rate-error-${type.id}`}>{error}</span>
        </Alert>
      )}
      {saved && <Alert tone="success" inline>Tersimpan. Tarif berlaku untuk tagihan baru.</Alert>}
    </form>
  );
}

function AddBillTypeForm({ stale }: { stale: boolean }) {
  const [name, setName] = useState('');
  const [chargeType, setChargeType] = useState<'Flat' | 'Variable'>('Flat');
  const [rate, setRate] = useState('');
  const [unit, setUnit] = useState('');
  const [active, setActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const create = useCreateBillType();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    setError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Nama iuran wajib diisi.');
      return;
    }
    if (trimmedName.length > 100) {
      setError('Nama iuran maksimal 100 karakter.');
      return;
    }
    const parsed = addRateSchema.safeParse(rate);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Isi tarif dengan angka 0 atau lebih, maksimal 2 angka desimal.');
      return;
    }
    if (active && parsed.data <= 0) {
      setError(ZERO_RATE_ACTIVE_ERROR);
      return;
    }
    const trimmedUnit = chargeType === 'Variable' ? unit.trim() : '';
    if (trimmedUnit.length > 20) {
      setError('Satuan maksimal 20 karakter.');
      return;
    }
    create.mutate(
      {
        name: trimmedName,
        chargeType,
        ratePerUnit: parsed.data,
        unit: trimmedUnit || null,
        isActive: active,
      },
      {
        onSuccess: () => {
          setName('');
          setChargeType('Flat');
          setRate('');
          setUnit('');
          setActive(true);
          setSaved(true);
        },
        onError: (err) => {
          if (axios.isAxiosError(err) && err.response?.status === 409) setError('Nama iuran sudah dipakai.');
          else setError(getErrorMessage(err));
        },
      }
    );
  }

  return (
    <form
      aria-label="Tambah jenis iuran"
      onSubmit={submit}
      noValidate
      className="space-y-4 rounded-xl border border-border bg-canvas p-5"
    >
      <div>
        <h2 className="text-base font-semibold text-text-primary">Tambah jenis iuran</h2>
        <p className="mt-0.5 text-sm text-text-secondary">Jenis iuran baru tersedia untuk periode berikutnya.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-medium text-text-secondary">
          Nama iuran
          <Input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
            }}
            disabled={create.isPending || stale}
            className="mt-1"
          />
        </label>
        <label className="text-xs font-medium text-text-secondary">
          Jenis
          <Select
            value={chargeType}
            onChange={(e) => {
              setChargeType(e.target.value as 'Flat' | 'Variable');
              setSaved(false);
            }}
            disabled={create.isPending || stale}
            className="mt-1"
          >
            <option value="Flat">Tetap</option>
            <option value="Variable">Per meter</option>
          </Select>
        </label>
        <label className="text-xs font-medium text-text-secondary">
          Tarif (Rp)
          <Input
            inputMode="decimal"
            value={rate}
            onChange={(e) => {
              setRate(e.target.value);
              setSaved(false);
            }}
            disabled={create.isPending || stale}
            className="mt-1"
          />
        </label>
        <label className="text-xs font-medium text-text-secondary">
          Satuan (opsional)
          <Input
            value={unit}
            placeholder="mis. m3"
            onChange={(e) => {
              setUnit(e.target.value);
              setSaved(false);
            }}
            disabled={create.isPending || stale || chargeType === 'Flat'}
            className="mt-1"
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex min-h-11 items-center gap-2 text-sm text-text-primary">
          <input
            type="checkbox"
            checked={active}
            disabled={create.isPending || stale}
            onChange={(e) => {
              setActive(e.target.checked);
              setSaved(false);
            }}
            className="h-5 w-5 accent-brand"
          />
          Aktif untuk tagihan baru
        </label>
        <Button type="submit" disabled={create.isPending || stale}>
          <IconPlus className="h-4 w-4" />
          {create.isPending ? 'Menambah…' : 'Tambah iuran'}
        </Button>
      </div>
      {error && <Alert tone="error" inline>{error}</Alert>}
      {saved && <Alert tone="success" inline>Jenis iuran ditambahkan.</Alert>}
    </form>
  );
}

export default function InvoicesPage() {
  const types = useBillTypes();
  const gridRef = useRef<HTMLDivElement>(null);
  const seenRef = useRef<Set<string> | null>(null);

  useGSAP(
    () => {
      const root = gridRef.current;
      if (!root) return;
      const cards = gsap.utils.toArray<HTMLElement>('[data-rate-card]', root);
      const ids = cards.map((card) => card.dataset.rateCard ?? '');
      if (prefersReducedMotion()) {
        seenRef.current = new Set(ids);
        return;
      }
      if (seenRef.current === null) {
        if (cards.length) {
          gsap.fromTo(
            cards,
            { opacity: 0, y: 8 },
            {
              opacity: 1,
              y: 0,
              duration: 0.26,
              ease: MOTION.ease.out,
              stagger: { amount: Math.min(0.2, Math.max(0, (cards.length - 1) * 0.04)) },
              clearProps: 'opacity,transform',
            }
          );
        }
      } else {
        const fresh = cards.filter((card) => !seenRef.current!.has(card.dataset.rateCard ?? ''));
        if (fresh.length) {
          gsap.fromTo(
            fresh,
            { opacity: 0, y: 8 },
            { opacity: 1, y: 0, duration: 0.28, ease: MOTION.ease.out, clearProps: 'opacity,transform' }
          );
        }
      }
      seenRef.current = new Set(ids);
    },
    { dependencies: [types.data], scope: gridRef }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Jenis iuran dan tarif"
        description="Atur tarif dan pilih iuran yang aktif untuk tagihan baru."
      />
      <p className="max-w-3xl text-sm text-text-secondary">
        Perubahan tarif berlaku saat membuat tagihan berikutnya. Tagihan lama tetap memakai tarif dan nominal semula. Jenis iuran nonaktif tidak ditagihkan.
      </p>
      <QueryStatus label="tarif" query={types} skeleton={<TableSkeleton rows={3} />} />
      {types.data !== undefined && (
        <>
          <AddBillTypeForm stale={types.isError} />
          {types.data.length === 0 ? (
            <div className="rounded-xl border border-border bg-canvas">
              <EmptyState
                icon={<IconReceipt className="h-5 w-5" />}
                title="Belum ada jenis iuran"
                hint="Tambahkan jenis iuran untuk mulai membuat tagihan."
              />
            </div>
          ) : (
            <div ref={gridRef} className="grid gap-4 lg:grid-cols-2">
              {types.data.map((type) => (
                <RateForm key={type.id} type={type} stale={types.isError} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
