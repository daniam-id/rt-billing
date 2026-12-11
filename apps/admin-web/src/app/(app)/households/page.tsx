'use client';

import { useHouseholds } from '@/hooks/useHouseholds';
import { HouseholdTable } from '@/components/HouseholdTable';
import { QueryStatus } from '@/components/QueryStatus';

export default function HouseholdsPage() {
  const households = useHouseholds();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-text-primary">Households</h1>
        <p className="text-xs text-text-secondary">Manage resident data, status, and contact info</p>
      </div>
      <QueryStatus label="households" query={households} />
      {households.data !== undefined && <HouseholdTable households={households.data} stale={households.isError} />}
    </div>
  );
}
