'use client';

import { useHouseholds } from '@/hooks/useHouseholds';
import { HouseholdTable } from '@/components/HouseholdTable';
import { QueryStatus } from '@/components/QueryStatus';

export default function HouseholdsPage() {
  const households = useHouseholds();
  return (
    <div className="space-y-6 md:space-y-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-text-primary">Households</h1>
        <p className="text-sm text-text-secondary mt-2">Manage resident data, status, and contact info</p>
      </header>
      <QueryStatus label="households" query={households} />
      {households.data !== undefined && <HouseholdTable households={households.data} stale={households.isError} />}
    </div>
  );
}
