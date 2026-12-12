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
    <div className="space-y-6 md:space-y-8">
      <header className="space-y-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-text-primary">Transaction Ledger</h1>
          <p className="text-sm text-text-secondary mt-2">Historical billing transactions for the selected period</p>
        </div>
        <div className="border-y border-border py-4">
        <PeriodSelector value={period} onChange={setPeriod} />
        </div>
      </header>
      <QueryStatus label="transactions" query={records} enabled={Boolean(period)} />
      {period && records.data !== undefined && <TransactionTable key={period} records={records.data} readOnly stale={records.isError} />}
    </div>
  );
}
