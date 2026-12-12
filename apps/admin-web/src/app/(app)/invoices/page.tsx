'use client';

import { useState } from 'react';
import { z } from 'zod';
import { BillType, useBillTypes, useUpdateBillType } from '@/hooks/useBillTypes';
import { getErrorMessage } from '@/lib/axios';
import { formatIDR } from '@/lib/billing';
import { QueryStatus } from '@/components/QueryStatus';
import { Badge, Button, EmptyState, Input } from '@/components/ui';

const rateSchema = z.string().trim().regex(/^\d+(?:\.\d+)?$/, 'Enter a non-negative numeric rate, using a dot for decimals.')
  .transform(Number).pipe(z.number().finite().nonnegative().max(Number.MAX_SAFE_INTEGER));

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
    update.mutate({ id: type.id, ratePerUnit: parsed.data, isActive: active }, {
      onSuccess: (result) => { setRate(result.ratePerUnit); setActive(result.isActive); setSaved(true); },
      onError: (e) => setError(`Rate not confirmed saved. ${getErrorMessage(e)} Reload rates to confirm the current value before retrying.`),
    });
  }

  return (
    <form aria-label={type.name} onSubmit={submit} noValidate className="border-b border-border last:border-b-0 p-5 grid gap-5 xl:grid-cols-[minmax(180px,1fr)_2fr] xl:gap-8">
      <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-text-primary">{type.name}</h2><Badge>{type.chargeType}</Badge><Badge variant={type.isActive ? 'active' : 'vacant'}>{type.isActive ? 'Active' : 'Inactive'}</Badge></div>
      <p className="text-sm text-text-secondary">Current rate: {formatIDR(type.ratePerUnit)}{type.unit ? ` / ${type.unit}` : ' per bill'}</p>
      </div>
      <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3">
        <label className="w-full sm:w-44 space-y-1.5 text-sm font-medium text-text-secondary">Rate per unit (IDR)
          <Input inputMode="decimal" value={rate} disabled={update.isPending || stale} aria-invalid={Boolean(error)} aria-describedby={error ? `rate-error-${type.id}` : undefined} onChange={(e) => { setRate(e.target.value); setSaved(false); }} />
        </label>
        <label className="flex items-center gap-2 min-h-11 text-sm text-text-primary"><input type="checkbox" checked={active} disabled={update.isPending || stale} onChange={(e) => { setActive(e.target.checked); setSaved(false); }} className="h-5 w-5 accent-brand" />Active for new bills</label>
        <Button type="submit" disabled={update.isPending || stale || !dirty}>{update.isPending ? 'Saving rate…' : 'Save rate'}</Button>
      </div>
      {error && <p id={`rate-error-${type.id}`} role="alert" className="text-sm text-red-800">{error}</p>}
      {saved && <p role="status" className="text-sm text-emerald-700">Saved. Changes apply to the next period initialization.</p>}
      </div>
    </form>
  );
}

export default function InvoicesPage() {
  const types = useBillTypes();
  return (
    <div className="space-y-6 md:space-y-8">
      <header><h1 className="text-2xl font-semibold tracking-tight text-text-primary">Invoices & Rates</h1><p className="text-sm text-text-secondary mt-2">Manage existing bill rates and activation.</p></header>
      <p className="text-sm text-text-secondary max-w-prose border-y border-border py-4">Changes apply to the next period initialization. Existing bills keep their saved rates and amounts, including the historical ledger. Inactive bill types are excluded from new bills.</p>
      <QueryStatus label="rates" query={types} />
      {types.data !== undefined && <div className="bg-canvas border border-border rounded-md">
        {types.data.length === 0 ? <EmptyState title="No bill types configured" hint="No rates are available to edit." /> : types.data.map((type) => <RateForm key={type.id} type={type} stale={types.isError} />)}
      </div>}
    </div>
  );
}
