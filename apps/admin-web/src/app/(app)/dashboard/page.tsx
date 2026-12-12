'use client';

import { useState } from 'react';
import { useDashboard, useBillingRecords } from '@/hooks/useBilling';
import { useInitializePeriod, useResetPeriod, getErrorMessage } from '@/hooks/useMutations';
import { KPIGrid } from '@/components/KPIGrid';
import { TransactionTable } from '@/components/TransactionTable';
import { PeriodSelector } from '@/components/PeriodSelector';
import { Button } from '@/components/ui';
import { QueryStatus } from '@/components/QueryStatus';

export default function DashboardPage() {
  const [period, setPeriod] = useState('');
  const dashboard = useDashboard(period);
  const records = useBillingRecords(period);
  const initialize = useInitializePeriod();
  const reset = useResetPeriod();
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  function onInitialize() {
    if (!period) return;
    setActionError(null);
    setActionMsg(null);
    initialize.mutate(period, {
      onSuccess: (data) => setActionMsg(`Initialized ${data.created} record(s) for ${data.periodMonth}.`),
      onError: (e) => setActionError(getErrorMessage(e)),
    });
  }

  function onReset() {
    if (!period) return;
    if (!confirm(`Reset (delete all unpaid records for ${period})?`)) return;
    setActionError(null);
    setActionMsg(null);
    reset.mutate(period, {
      onSuccess: (data) => setActionMsg(`Deleted ${data.deleted} record(s) for ${data.periodMonth}.`),
      onError: (e) => setActionError(getErrorMessage(e)),
    });
  }

  return (
    <div className="space-y-6 md:space-y-8">
      <header className="space-y-3 sm:space-y-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-text-primary">Dashboard</h1>
          <p className="text-sm text-text-secondary mt-2">Realtime billing performance and transaction matrix</p>
        </div>
        <div className="flex flex-col gap-3 border-y border-border py-3 sm:py-4 xl:flex-row xl:items-center xl:justify-between">
          <PeriodSelector value={period} onChange={(next) => { setPeriod(next); setActionError(null); setActionMsg(null); }} />
          <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="flex-1 sm:flex-none" onClick={onInitialize} disabled={initialize.isPending || reset.isPending || !period || records.isFetching || records.isError || records.data === undefined || records.data.length > 0}>
            {initialize.isPending ? 'Initializing…' : 'Initialize Period'}
          </Button>
          <Button variant="danger" className="flex-1 sm:flex-none" onClick={onReset} disabled={reset.isPending || initialize.isPending || !period || records.isFetching || records.isError || !records.data?.length || records.data.some((record) => record.paymentStat === 'Paid')}>
            {reset.isPending ? 'Resetting…' : 'Reset Period'}
          </Button>
          </div>
        </div>
      </header>

      {actionError && <div role="alert" className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-md px-3 py-2">{actionError}</div>}
      {actionMsg && <div role="status" className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2">{actionMsg}</div>}

      <section aria-label="Billing performance" className="space-y-3">
        <QueryStatus label="KPI" query={dashboard} enabled={Boolean(period)} />
        {period && dashboard.data !== undefined && <KPIGrid kpi={dashboard.data} />}
      </section>

      <section>
        <h2 className="text-base font-semibold text-text-primary mb-3">Transaction Matrix</h2>
        <QueryStatus label="transactions" query={records} enabled={Boolean(period)} />
        {period && records.data !== undefined && <TransactionTable key={period} records={records.data} stale={records.isError} />}
      </section>
    </div>
  );
}
