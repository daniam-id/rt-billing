'use client';

import { useEffect, useState } from 'react';
import { useBillingRecords } from '@/hooks/useBilling';
import { PeriodSelector } from '@/components/PeriodSelector';
import { QueryStatus } from '@/components/QueryStatus';
import { TableSkeleton, TransactionTable } from '@/components/TransactionTable';
import { PageHeader } from '@/components/ui';

export default function LedgerPage() {
  const [period, setPeriod] = useState('');
  const [periodReady, setPeriodReady] = useState(false);
  useEffect(() => {
    setPeriodReady(true);
  }, []);
  const records = useBillingRecords(period);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Transaction Ledger"
        description="Read-only record of bills and payments for the selected period."
        actions={<PeriodSelector value={period} onChange={setPeriod} />}
      />
      <QueryStatus
        label="transactions"
        query={records}
        enabled={Boolean(period) || !periodReady}
        skeleton={<TableSkeleton />}
      />
      {period && records.data !== undefined && (
        <TransactionTable key={period} records={records.data} readOnly stale={records.isError} />
      )}
    </div>
  );
}
