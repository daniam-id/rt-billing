'use client';

import { useEffect, useState } from 'react';
import { useDashboard, useBillingRecords } from '@/hooks/useBilling';
import { useInitializePeriod, useResetPeriod, getErrorMessage } from '@/hooks/useMutations';
import { KPIGrid, KPISkeleton } from '@/components/KPIGrid';
import { TableSkeleton, TransactionTable } from '@/components/TransactionTable';
import { PeriodSelector } from '@/components/PeriodSelector';
import { GettingStarted } from '@/components/GettingStarted';
import { Alert, Button, PageHeader } from '@/components/ui';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { QueryStatus } from '@/components/QueryStatus';

export default function DashboardPage() {
  const [period, setPeriod] = useState('');
  const [periodReady, setPeriodReady] = useState(false);
  useEffect(() => {
    setPeriodReady(true);
  }, []);
  const dashboard = useDashboard(period);
  const records = useBillingRecords(period);
  const initialize = useInitializePeriod();
  const reset = useResetPeriod();
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  const hasPaid = records.data?.some((record) => record.paymentStat === 'Paid') ?? false;

  function onInitialize() {
    if (!period) return;
    setActionError(null);
    setActionMsg(null);
    initialize.mutate(period, {
      onSuccess: (data) => setActionMsg(`Initialized ${data.created} record(s) for ${data.periodMonth}.`),
      onError: (e) => setActionError(getErrorMessage(e)),
    });
  }

  function confirmReset() {
    if (!period) return;
    setResetOpen(false);
    setActionError(null);
    setActionMsg(null);
    reset.mutate(period, {
      onSuccess: (data) => setActionMsg(`Deleted ${data.deleted} record(s) for ${data.periodMonth}.`),
      onError: (e) => setActionError(getErrorMessage(e)),
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Billed, collected, and unpaid amounts for the selected period."
        actions={
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-end">
            <PeriodSelector
              value={period}
              onChange={(next) => {
                setPeriod(next);
                setActionError(null);
                setActionMsg(null);
              }}
            />
            <div className="flex flex-wrap items-end gap-2">
              <Button
                variant="secondary"
                onClick={onInitialize}
                disabled={
                  initialize.isPending ||
                  reset.isPending ||
                  !period ||
                  records.isFetching ||
                  records.isError ||
                  records.data === undefined ||
                  records.data.length > 0
                }
              >
                {initialize.isPending ? 'Initializing…' : 'Initialize Period'}
              </Button>
              <Button
                variant="danger"
                onClick={() => setResetOpen(true)}
                disabled={
                  reset.isPending ||
                  initialize.isPending ||
                  !period ||
                  records.isFetching ||
                  records.isError ||
                  !records.data?.length ||
                  hasPaid
                }
                title={hasPaid ? 'Reset is unavailable once a period has paid records.' : undefined}
              >
                {reset.isPending ? 'Resetting…' : 'Reset Period'}
              </Button>
            </div>
          </div>
        }
      />

      {actionError && <Alert tone="error">{actionError}</Alert>}
      {actionMsg && <Alert tone="success">{actionMsg}</Alert>}

      <GettingStarted />

      <section aria-label="Billing performance" className="space-y-3">
        <QueryStatus
          label="KPI"
          query={dashboard}
          enabled={Boolean(period) || !periodReady}
          skeleton={<KPISkeleton />}
        />
        {period && dashboard.data !== undefined && <KPIGrid kpi={dashboard.data} />}
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-text-primary">Bills and payments</h2>
          <p className="text-sm text-text-secondary">Every bill and payment for the selected period.</p>
        </div>
        <QueryStatus
          label="transactions"
          query={records}
          enabled={Boolean(period) || !periodReady}
          skeleton={<TableSkeleton />}
        />
        {period && records.data !== undefined && (
          <TransactionTable key={period} records={records.data} stale={records.isError} />
        )}
      </section>

      <ConfirmDialog
        open={resetOpen}
        title={`Reset period ${period}?`}
        description="All unpaid bill records for this period will be deleted. Periods with paid records cannot be reset."
        confirmLabel="Reset period"
        pendingLabel="Resetting…"
        pending={reset.isPending}
        onConfirm={confirmReset}
        onClose={() => setResetOpen(false)}
      />
    </div>
  );
}
