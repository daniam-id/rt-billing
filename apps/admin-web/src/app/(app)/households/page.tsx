'use client';

import { useHouseholds } from '@/hooks/useHouseholds';
import { HouseholdTable } from '@/components/HouseholdTable';
import { QueryStatus } from '@/components/QueryStatus';
import { PageHeader } from '@/components/ui';
import { TableSkeleton } from '@/components/TransactionTable';

export default function HouseholdsPage() {
  const households = useHouseholds();
  return (
    <div className="space-y-6">
      <PageHeader title="Warga" description="Data keluarga, status hunian, dan kontak warga." />
      <QueryStatus label="warga" query={households} skeleton={<TableSkeleton rows={4} />} />
      {households.data !== undefined && <HouseholdTable households={households.data} stale={households.isError} />}
    </div>
  );
}
