'use client';

import { useEffect, useState } from 'react';
import { useDashboard, useBillingRecords } from '@/hooks/useBilling';
import { useInitializePeriod, useResetPeriod, getErrorMessage } from '@/hooks/useMutations';
import { KPIGrid, KPISkeleton } from '@/components/KPIGrid';
import { TableSkeleton, TransactionTable } from '@/components/TransactionTable';
import { PeriodSelector, currentPeriod } from '@/components/PeriodSelector';
import { GettingStarted } from '@/components/GettingStarted';
import { Alert, Button, PageHeader } from '@/components/ui';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { QueryStatus } from '@/components/QueryStatus';
import { PreviewEntry } from '@/components/preview/PreviewEntry';

export default function DashboardPage() {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') return <PreviewEntry view="dashboard" />;
  return <DashboardContent />;
}

function DashboardContent() {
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
      onSuccess: (data) => setActionMsg(`Berhasil membuat ${data.created} tagihan untuk ${data.periodMonth}.`),
      onError: (e) => setActionError(getErrorMessage(e)),
    });
  }

  function confirmReset() {
    if (!period) return;
    setResetOpen(false);
    setActionError(null);
    setActionMsg(null);
    reset.mutate(period, {
      onSuccess: (data) => setActionMsg(`Berhasil menghapus ${data.deleted} tagihan untuk ${data.periodMonth}.`),
      onError: (e) => setActionError(getErrorMessage(e)),
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Ringkasan tagihan dan pembayaran pada periode terpilih."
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
                {initialize.isPending ? 'Membuat tagihan…' : period && period !== currentPeriod() ? `Buat tagihan ${period}` : 'Buat tagihan bulan ini'}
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
                title={hasPaid ? 'Periode dengan pembayaran lunas tidak dapat diatur ulang.' : undefined}
              >
                {reset.isPending ? 'Mengatur ulang…' : 'Atur ulang periode'}
              </Button>
            </div>
          </div>
        }
      />

      {actionError && <Alert tone="error">{actionError}</Alert>}
      {actionMsg && <Alert tone="success">{actionMsg}</Alert>}

      <GettingStarted />

      <section aria-label="Ringkasan pembayaran" className="space-y-3">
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
          <h2 className="text-base font-semibold text-text-primary">Tagihan dan pembayaran</h2>
          <p className="text-sm text-text-secondary">Periksa nominal dan status pembayaran setiap rumah.</p>
        </div>
        <QueryStatus
          label="transaksi"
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
        title={`Atur ulang periode ${period}?`}
        description="Semua tagihan yang belum dibayar pada periode ini akan dihapus. Periode dengan pembayaran lunas tidak dapat diatur ulang."
        confirmLabel="Atur ulang periode"
        pendingLabel="Mengatur ulang…"
        pending={reset.isPending}
        onConfirm={confirmReset}
        onClose={() => setResetOpen(false)}
      />
    </div>
  );
}
