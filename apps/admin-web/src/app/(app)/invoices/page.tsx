'use client';

import { useState } from 'react';
import axios from 'axios';
import { z } from 'zod';
import { BillType, useBillTypes, useCreateBillType, useUpdateBillType } from '@/hooks/useBillTypes';
import { getErrorMessage } from '@/lib/axios';
import { formatIDR } from '@/lib/billing';
import { QueryStatus } from '@/components/QueryStatus';
import { Badge, Button, EmptyState, Input, Select } from '@/components/ui';

const rateSchema = z.string().trim().regex(/^\d+(?:\.\d+)?$/, 'Enter a non-negative numeric rate, using a dot for decimals.')
  .transform(Number).pipe(z.number().finite().nonnegative().max(Number.MAX_SAFE_INTEGER));

const addRateSchema = z.string().trim()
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
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Enter a valid rate.'); return; }
    if (active && parsed.data <= 0) { setError(ZERO_RATE_ACTIVE_ERROR); return; }
    update.mutate({ id: type.id, ratePerUnit: parsed.data, isActive: active }, {
      onSuccess: (result) => { setRate(result.ratePerUnit); setActive(result.isActive); setSaved(true); },
      onError: (e) => setError(`Rate not confirmed saved. ${getErrorMessage(e)} Reload rates to confirm the current value before retrying.`),
    });
  }

  return (
    <form aria-label={type.name} onSubmit={submit} noValidate className="border-b border-border last:border-b-0 p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-text-primary">{type.name}</h2><Badge>{type.chargeType}</Badge><Badge variant={type.isActive ? 'active' : 'vacant'}>{type.isActive ? 'Active' : 'Inactive'}</Badge></div>
      <p className="text-sm text-text-secondary">Current rate: {formatIDR(type.ratePerUnit)}{type.unit ? ` / ${type.unit}` : ' per bill'}</p>
      <div className="flex flex-wrap items-end gap-4">
        <label className="w-full sm:w-56 text-sm text-text-secondary">Rate per unit (IDR)
          <Input inputMode="decimal" value={rate} disabled={update.isPending || stale} aria-invalid={Boolean(error)} aria-describedby={error ? `rate-error-${type.id}` : undefined} onChange={(e) => { setRate(e.target.value); setSaved(false); }} />
        </label>
        <label className="flex items-center gap-2 min-h-11 text-sm text-text-primary"><input type="checkbox" checked={active} disabled={update.isPending || stale} onChange={(e) => { setActive(e.target.checked); setSaved(false); }} className="h-5 w-5 accent-brand" />Active for new bills</label>
        <Button type="submit" disabled={update.isPending || stale || !dirty}>{update.isPending ? 'Saving rate…' : 'Save rate'}</Button>
      </div>
      {error && <p id={`rate-error-${type.id}`} role="alert" className="text-sm text-red-800">{error}</p>}
      {saved && <p role="status" className="text-sm text-emerald-700">Saved. Changes apply to the next period initialization.</p>}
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
    if (!trimmedName) { setError('Nama iuran wajib diisi.'); return; }
    if (trimmedName.length > 100) { setError('Nama iuran maksimal 100 karakter.'); return; }
    const parsed = addRateSchema.safeParse(rate);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Isi tarif dengan angka 0 atau lebih, maksimal 2 angka desimal.'); return; }
    if (active && parsed.data <= 0) { setError(ZERO_RATE_ACTIVE_ERROR); return; }
    const trimmedUnit = chargeType === 'Variable' ? unit.trim() : '';
    if (trimmedUnit.length > 20) { setError('Satuan maksimal 20 karakter.'); return; }
    create.mutate({
      name: trimmedName,
      chargeType,
      ratePerUnit: parsed.data,
      unit: trimmedUnit || null,
      isActive: active,
    }, {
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
    });
  }

  return (
    <form aria-label="Tambah jenis iuran" onSubmit={submit} noValidate className="bg-canvas border border-border rounded-md p-4 space-y-3">
      <h2 className="text-sm font-semibold text-text-primary">Tambah jenis iuran</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm text-text-secondary">Nama iuran
          <Input value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} disabled={create.isPending || stale} />
        </label>
        <label className="text-sm text-text-secondary">Jenis
          <Select value={chargeType} onChange={(e) => { setChargeType(e.target.value as 'Flat' | 'Variable'); setSaved(false); }} disabled={create.isPending || stale}>
            <option value="Flat">Tetap</option>
            <option value="Variable">Per meter</option>
          </Select>
        </label>
        <label className="text-sm text-text-secondary">Tarif (Rp)
          <Input inputMode="decimal" value={rate} onChange={(e) => { setRate(e.target.value); setSaved(false); }} disabled={create.isPending || stale} />
        </label>
        <label className="text-sm text-text-secondary">Satuan (opsional)
          <Input value={unit} placeholder="mis. m3" onChange={(e) => { setUnit(e.target.value); setSaved(false); }} disabled={create.isPending || stale || chargeType === 'Flat'} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 min-h-11 text-sm text-text-primary">
          <input type="checkbox" checked={active} disabled={create.isPending || stale} onChange={(e) => { setActive(e.target.checked); setSaved(false); }} className="h-5 w-5 accent-brand" />Aktif untuk tagihan baru
        </label>
        <Button type="submit" disabled={create.isPending || stale}>{create.isPending ? 'Menambah…' : 'Tambah iuran'}</Button>
      </div>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      {saved && <p role="status" className="text-sm text-emerald-700">Jenis iuran ditambahkan.</p>}
    </form>
  );
}

export default function InvoicesPage() {
  const types = useBillTypes();
  return (
    <div className="space-y-4">
      <div><h1 className="text-lg font-semibold text-text-primary">Invoices & Rates</h1><p className="text-sm text-text-secondary">Manage existing bill rates and activation.</p></div>
      <p className="text-sm text-text-secondary max-w-prose">Changes apply to the next period initialization. Existing bills keep their saved rates and amounts, including the historical ledger. Inactive bill types are excluded from new bills.</p>
      <QueryStatus label="rates" query={types} />
      {types.data !== undefined && <>
        <AddBillTypeForm stale={types.isError} />
        <div className="bg-canvas border border-border rounded-md">
          {types.data.length === 0 ? <EmptyState title="No bill types configured" hint="No rates are available to edit." /> : types.data.map((type) => <RateForm key={type.id} type={type} stale={types.isError} />)}
        </div>
      </>}
    </div>
  );
}
