'use client';

import { useState } from 'react';
import { useBillingRecords } from '@/hooks/useBilling';
import { PeriodSelector } from '@/components/PeriodSelector';
import { QueryStatus } from '@/components/QueryStatus';
import { TransactionTable } from '@/components/TransactionTable';

export default function LedgerPage() {
  const [period, setPeriod] = useState('');
  const records = useBillingRecords(period);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold text-text-primary">Transaction Ledger</h1>
          <p className="text-xs text-text-secondary">Historical billing transactions for the selected period</p>
        </div>
        <PeriodSelector value={period} onChange={setPeriod} />
      </div>
      <QueryStatus label="transactions" query={records} enabled={Boolean(period)} />
      {period && records.data !== undefined && <TransactionTable key={period} records={records.data} readOnly stale={records.isError} />}
    </div>
  );
}
