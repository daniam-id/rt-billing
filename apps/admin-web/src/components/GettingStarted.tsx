'use client';

import Link from 'next/link';
import { usePeriods } from '@/hooks/useBilling';
import { useBillTypes } from '@/hooks/useBillTypes';
import { useHouseholds } from '@/hooks/useHouseholds';
import { Badge } from '@/components/ui';

export function GettingStarted() {
  const periods = usePeriods();
  const types = useBillTypes();
  const households = useHouseholds();

  if (periods.isError || periods.data === undefined || periods.data.length > 0) return null;

  const ratesDone = types.data?.some((type) => type.isActive && Number(type.ratePerUnit) > 0) ?? false;
  const householdsDone = households.data?.some((household) => household.status === 'Active') ?? false;

  return (
    <section aria-label="Mulai dalam 3 langkah" className="bg-canvas border border-border rounded-md p-4">
      <h2 className="text-sm font-semibold text-text-primary">Mulai dalam 3 langkah</h2>
      <ol className="mt-3 space-y-2 text-sm">
        <li className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-text-primary">1. Isi dan aktifkan tarif iuran</span>
          <span className="flex items-center gap-2">
            {ratesDone && <Badge variant="active">Selesai</Badge>}
            <Link href="/invoices/" className="text-brand hover:underline">Buka tarif</Link>
          </span>
        </li>
        <li className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-text-primary">2. Tambah warga</span>
          <span className="flex items-center gap-2">
            {householdsDone && <Badge variant="active">Selesai</Badge>}
            <Link href="/households/" className="text-brand hover:underline">Buka warga</Link>
          </span>
        </li>
        <li className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-text-primary">3. Buat tagihan bulan ini</span>
          <span className="text-text-secondary">Gunakan tombol Initialize Period di atas.</span>
        </li>
      </ol>
    </section>
  );
}
