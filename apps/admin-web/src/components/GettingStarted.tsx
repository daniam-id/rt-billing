'use client';

import Link from 'next/link';
import { usePeriods } from '@/hooks/useBilling';
import { useBillTypes } from '@/hooks/useBillTypes';
import { useHouseholds } from '@/hooks/useHouseholds';
import { Badge } from '@/components/ui';
import { IconCheck } from './icons';

export function GettingStarted() {
  const periods = usePeriods();
  const types = useBillTypes();
  const households = useHouseholds();

  if (periods.isError || periods.data === undefined || periods.data.length > 0) return null;

  const ratesDone = types.data?.some((type) => type.isActive && Number(type.ratePerUnit) > 0) ?? false;
  const householdsDone = households.data?.some((household) => household.status === 'Active') ?? false;
  const doneCount = (ratesDone ? 1 : 0) + (householdsDone ? 1 : 0);

  const stepCircle = (done: boolean) =>
    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ' +
    (done ? 'border-success-border bg-success-soft text-success' : 'border-border bg-canvas text-text-secondary');

  return (
    <section aria-label="Mulai dalam 3 langkah" className="rounded-xl border border-border bg-canvas p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-text-primary">Mulai dalam 3 langkah</h2>
          <p className="mt-0.5 text-sm text-text-secondary">Lengkapi langkah berikut agar tagihan pertama bisa dibuat.</p>
        </div>
        <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-text-secondary">
          {doneCount}/3 langkah
        </span>
      </div>
      <ol className="mt-4 space-y-2">
        <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface/60 px-3.5 py-3">
          <span className="flex items-center gap-3 text-sm text-text-primary">
            <span className={stepCircle(ratesDone)} aria-hidden="true">
              {ratesDone ? <IconCheck className="h-3.5 w-3.5" /> : '1'}
            </span>
            Isi dan aktifkan tarif iuran
          </span>
          <span className="flex items-center gap-2">
            {ratesDone && <Badge variant="active">Selesai</Badge>}
            <Link href="/invoices/" className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">
              Buka tarif
            </Link>
          </span>
        </li>
        <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface/60 px-3.5 py-3">
          <span className="flex items-center gap-3 text-sm text-text-primary">
            <span className={stepCircle(householdsDone)} aria-hidden="true">
              {householdsDone ? <IconCheck className="h-3.5 w-3.5" /> : '2'}
            </span>
            Tambah warga
          </span>
          <span className="flex items-center gap-2">
            {householdsDone && <Badge variant="active">Selesai</Badge>}
            <Link href="/households/" className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">
              Buka warga
            </Link>
          </span>
        </li>
        <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface/60 px-3.5 py-3">
          <span className="flex items-center gap-3 text-sm text-text-primary">
            <span className={stepCircle(false)} aria-hidden="true">
              3
            </span>
            <span>
              Buat tagihan bulan ini
              <span className="block text-xs text-text-secondary">Gunakan tombol Initialize Period di atas.</span>
            </span>
          </span>
        </li>
      </ol>
    </section>
  );
}
