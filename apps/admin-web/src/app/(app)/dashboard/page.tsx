'use client';

import { useEffect, useRef, useState } from 'react';
import { useDashboard, useBillingRecords, usePaymentEvents } from '@/hooks/useBilling';
import { useHouseholds } from '@/hooks/useHouseholds';
import { useCompletePeriod, useInitializePeriod, useResetPeriod, getErrorMessage } from '@/hooks/useMutations';
import { KPIGrid, KPISkeleton } from '@/components/KPIGrid';
import { TableSkeleton, TransactionTable } from '@/components/TransactionTable';
import { PeriodSelector, currentPeriod } from '@/components/PeriodSelector';
import { GettingStarted } from '@/components/GettingStarted';
import { Alert, Button, PageHeader } from '@/components/ui';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { MeterRun, needsReading } from '@/components/MeterRun';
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
  const [meterRun, setMeterRun] = useState(false);
  const complete = useCompletePeriod();
  const [completeMsg, setCompleteMsg] = useState<string | null>(null);
  const completeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Its button is gone, so keep the officer beside the result.
    if (completeMsg) completeRef.current?.focus();
  }, [completeMsg]);
  const households = useHouseholds();
  const billed = new Set(records.data?.map((record) => record.householdId));
  const unbilled = records.data?.length ? households.data?.filter((h) => h.status === 'Active' && !billed.has(h.id)) ?? [] : [];
  const waitingMeters = needsReading(records.data ?? []).length;

  const events = usePaymentEvents(period);
  // A period that ever had a payment keeps its history, so it cannot be cleared.
  const hasPaid = Boolean(events.data?.length) || (records.data?.some((record) => record.paymentStat === 'Paid') ?? false);

  function onInitialize() {
    if (!period) return;
    setActionError(null);
    setActionMsg(null);
    initialize.mutate(period, {
      onSuccess: (data) => setActionMsg(`Berhasil membuat ${data.created} tagihan untuk ${data.periodMonth}.`),
      onError: (e) => setActionError(getErrorMessage(e)),
    });
  }

  function onComplete() {
    setCompleteMsg(null);
    complete.mutate(period, {
      onSuccess: (data) => setCompleteMsg(`${data.created} tagihan ditambahkan untuk ${data.households} rumah. Tagihan lain tidak berubah.`),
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
                setCompleteMsg(null);
                complete.reset();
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
                title={hasPaid ? 'Periode yang pernah memiliki pembayaran tidak dapat diatur ulang.' : undefined}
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
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-text-primary">Tagihan dan pembayaran</h2>
            <p className="text-sm text-text-secondary">Periksa nominal dan status pembayaran setiap rumah.</p>
          </div>
          {waitingMeters > 0 && (
            <Button variant="secondary" onClick={() => setMeterRun(true)} disabled={records.isError}>Catat meter ({waitingMeters})</Button>
          )}
        </div>
        {complete.isError && <Alert tone="error">{getErrorMessage(complete.error)}</Alert>}
        {completeMsg && <div ref={completeRef} tabIndex={-1}><Alert tone="success">{completeMsg}</Alert></div>}
        {unbilled.length > 0 && (
          <Alert tone="info">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0 break-words">
                {unbilled.length} warga aktif belum memiliki tagihan periode ini: {unbilled.slice(0, 3).map((h) => h.houseNumber).join(', ')}{unbilled.length > 3 ? `, dan ${unbilled.length - 3} lainnya` : ''}.
              </p>
              <Button variant="secondary" onClick={onComplete} disabled={complete.isPending || records.isError}>
                {complete.isPending ? 'Menambahkan…' : 'Tambahkan tagihan'}
              </Button>
            </div>
          </Alert>
        )}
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

      {meterRun && records.data && <MeterRun records={records.data} onClose={() => setMeterRun(false)} />}

      <ConfirmDialog
        open={resetOpen}
        title={`Atur ulang periode ${period}?`}
        description="Semua tagihan yang belum dibayar pada periode ini akan dihapus. Periode yang pernah memiliki pembayaran tidak dapat diatur ulang."
        confirmLabel="Atur ulang periode"
        pendingLabel="Mengatur ulang…"
        pending={reset.isPending}
        onConfirm={confirmReset}
        onClose={() => setResetOpen(false)}
      />
    </div>
  );
}
