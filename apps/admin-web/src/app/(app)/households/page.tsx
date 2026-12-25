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
      <PageHeader title="Households" description="Manage residents, occupancy status, and contact details." />
      <QueryStatus label="households" query={households} skeleton={<TableSkeleton rows={4} />} />
      {households.data !== undefined && <HouseholdTable households={households.data} stale={households.isError} />}
    </div>
  );
}
