'use client';

import { useMemo, useRef, useState } from 'react';
import { BillRecord } from '@/hooks/useBilling';
import { getErrorMessage, useCheckPayment, useMarkPaid, usePaymentState } from '@/hooks/useMutations';
import { formatDateTime, formatIDR, metersReady } from '@/lib/billing';
import { Badge, Button, EmptyState, Input, Select, Spinner, Td, Th } from './ui';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { MeterEditor } from './MeterEditor';
import { FadeIn } from './motion/FadeIn';
import { gsap, useGSAP } from '@/lib/gsap';
import { MOTION, prefersReducedMotion } from '@/lib/motion';
import { IconInbox, IconSearch } from './icons';

function StatusBadge({ stat }: { stat: BillRecord['paymentStat'] }) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(stat);

  useGSAP(
    () => {
      if (previous.current === stat) return;
      previous.current = stat;
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      gsap.fromTo(
        el,
        { scale: MOTION.scale.badge, opacity: MOTION.scale.badgeOpacity },
        { scale: 1, opacity: 1, duration: MOTION.duration.pop, ease: MOTION.ease.out, clearProps: 'opacity,transform' }
      );
    },
    { dependencies: [stat], scope: ref }
  );

  return (
    <span ref={ref} className="inline-flex">
      <Badge variant={stat === 'Paid' ? 'paid' : stat === 'Overdue' ? 'overdue' : 'pending'} className="min-w-[80px] justify-center">
        {stat === 'Paid' ? 'Lunas' : stat === 'Overdue' ? 'Tunggakan' : 'Belum dibayar'}
      </Badge>
    </span>
  );
}

function PaymentControl({ record, disabled }: { record: BillRecord; disabled: boolean }) {
  const payment = useMarkPaid(record.id);
  const check = useCheckPayment(record.id);
  const attempt = usePaymentState(record.id);
  const pending = attempt?.status === 'pending';
  const checking = pending && attempt.checking;
  const needsCheck = attempt?.status === 'error' || checking;
  const [confirming, setConfirming] = useState(false);
  const locked = useRef(false);
  const blocked = disabled || needsCheck || pending || record.paymentStat === 'Paid';
  const summary = `${record.billType.name} · Rumah ${record.household.houseNumber} · ${formatIDR(record.totalAmount)}`;
  const error = attempt?.status === 'error'
    ? `Pembayaran belum terkonfirmasi. ${attempt.checking ? 'Pemeriksaan gagal. ' : ''}${getErrorMessage(attempt.error)} Periksa status sebelum mencoba lagi.`
    : null;
  const notice = attempt?.status === 'success'
    ? attempt.checking && record.paymentStat !== 'Paid'
      ? 'Pembayaran belum tercatat. Anda dapat mencoba lagi.'
      : `Pembayaran tercatat. ${summary}.`
    : null;

  function confirm() {
    if (locked.current || blocked || !confirming) return;
    locked.current = true;
    setConfirming(false);
    payment.mutate(record.id, { onSettled: () => { locked.current = false; } });
  }

  const hasMessage = Boolean(error || notice);
  return (
    <div className="ml-auto flex min-h-11 min-w-[140px] max-w-xs flex-col items-end lg:min-h-9">
      {record.paymentStat !== 'Paid' && (
        <Button
          disabled={blocked}
          onClick={() => setConfirming(true)}
          aria-describedby={`payment-${record.id}`}
        >
          {pending && !checking ? (
            <>
              <Spinner />
              Menyimpan pembayaran…
            </>
          ) : (
            'Tandai lunas'
          )}
        </Button>
      )}
      {confirming && !blocked && (
        <ConfirmDialog
          open
          title="Konfirmasi pembayaran"
          description={
            <div className="space-y-2 break-words text-left">
              <p>Rumah {record.household.houseNumber} · {record.periodMonth}</p>
              <p>{record.household.headOfFamily}</p>
              <p>{record.billType.name}</p>
              <p className="text-xl font-semibold tabular-nums text-text-primary">{formatIDR(record.totalAmount)}</p>
              <p>Pastikan uang sudah diterima. Pembayaran yang tercatat tidak dapat dibatalkan di sini.</p>
            </div>
          }
          tone="primary"
          confirmLabel="Ya, tandai lunas"
          onClose={() => setConfirming(false)}
          onConfirm={confirm}
        />
      )}
      {needsCheck && record.paymentStat !== 'Paid' && (
        <Button
          variant="secondary"
          onClick={() => check.mutate({ id: record.id, period: record.periodMonth })}
          disabled={pending}
          className="mt-2"
        >
          {checking ? 'Memeriksa status…' : 'Periksa status pembayaran'}
        </Button>
      )}
      <div id={`payment-${record.id}`} className={hasMessage ? 'mt-2' : undefined}>
        {error && (
          <FadeIn as="p" role="alert" className="break-words text-left text-xs text-danger">
            {error}
          </FadeIn>
        )}
        {notice && (
          <FadeIn as="p" role="status" className="break-words text-left text-xs text-text-secondary">
            {notice}
          </FadeIn>
        )}
        {record.paymentStat === 'Paid' && !notice && (
          <span className="inline-flex min-h-11 items-center text-xs text-text-secondary lg:min-h-9">
            Pembayaran tercatat
          </span>
        )}
      </div>
    </div>
  );
}

function TransactionRow({ record: r, readOnly, stale }: { record: BillRecord; readOnly: boolean; stale: boolean }) {
  const [meterDirty, setMeterDirty] = useState(false);
  const ready = r.billType.chargeType === 'Flat' || metersReady(r);
  return (
    <tr data-row className="transition-colors duration-100 hover:bg-surface/70 max-xl:grid max-xl:grid-cols-[minmax(0,1fr)_auto] max-xl:items-center max-xl:gap-2 max-xl:border-b max-xl:p-4 max-xl:last:border-0 max-xl:[&>td]:border-0 max-xl:[&>td]:p-0">
      {readOnly && <Td className="whitespace-nowrap font-mono text-xs text-text-secondary max-xl:hidden">{r.periodMonth}</Td>}
      <Td className="font-mono text-xs font-medium sm:text-sm max-xl:hidden">{r.household.houseNumber}</Td>
      <Td className="xl:min-w-[120px] max-w-xs break-words max-xl:hidden">{r.household.headOfFamily}</Td>
      <Td className="xl:max-w-[180px] break-words max-xl:font-medium">{r.billType.name}</Td>
      {!readOnly && (
        <Td className={r.billType.chargeType === 'Flat' ? 'max-xl:hidden' : 'max-xl:col-span-2'}>
          <MeterEditor
            key={`${r.id}-${r.initialMeter}-${r.finalMeter}-${r.paymentStat}`}
            record={r}
            disabled={stale}
            onDirtyChange={setMeterDirty}
          />
        </Td>
      )}
      <Td className="whitespace-nowrap text-right font-mono tabular-nums max-xl:text-left max-xl:text-base max-xl:font-semibold max-xl:whitespace-normal max-xl:break-words">{formatIDR(r.totalAmount)}</Td>
      <Td className="max-xl:col-start-2 max-xl:row-start-1 max-xl:text-right">
        <StatusBadge stat={r.paymentStat} />
      </Td>
      {readOnly ? (
        <Td className="whitespace-nowrap text-right text-xs text-text-secondary">
          {r.paidAt ? formatDateTime(r.paidAt) : 'Belum dibayar'}
        </Td>
      ) : (
        <Td className="text-right max-xl:col-span-2">
          {/* Invalidate an open review if the bill or its eligibility changes. */}
          <PaymentControl
            key={JSON.stringify([
              r.id, r.periodMonth, r.household.houseNumber, r.billType.name, r.totalAmount,
              r.initialMeter, r.finalMeter, r.paymentStat, stale, meterDirty, ready,
            ])}
            record={r}
            disabled={!ready || meterDirty || stale}
          />
          {!ready && r.paymentStat !== 'Paid' && (
            <p className="mt-1 text-xs text-text-secondary">Isi dan simpan kedua angka meter dahulu.</p>
          )}
          {stale && r.paymentStat !== 'Paid' && (
            <p className="mt-1 text-xs text-text-secondary">Muat ulang transaksi sebelum mengubah data.</p>
          )}
        </Td>
      )}
    </tr>
  );
}

export function TransactionTable({
  records,
  readOnly = false,
  stale = false,
}: {
  records: BillRecord[];
  readOnly?: boolean;
  stale?: boolean;
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const tableRef = useRef<HTMLDivElement>(null);
  const billTypes = useMemo(
    () => Array.from(new Map(records.map((r) => [r.billType.id, r.billType.name])).entries()),
    [records]
  );
  const filtered = records.filter(
    (r) =>
      (statusFilter === 'all' || r.paymentStat === statusFilter) &&
      (typeFilter === 'all' || r.billType.id === typeFilter) &&
      `${r.household.houseNumber} ${r.household.headOfFamily}`.toLowerCase().includes(search.trim().toLowerCase())
  );
  // Below xl, each house is one card; on desktop the same groups read as one flat table.
  const houses = Array.from(
    filtered.reduce((map, r) => map.set(r.household.houseNumber, [...(map.get(r.household.houseNumber) ?? []), r]), new Map<string, BillRecord[]>())
  );
  const filterKey = `${statusFilter}|${typeFilter}`;
  const hasRows = filtered.length > 0;

  useGSAP(
    () => {
      const root = tableRef.current;
      if (!root) return;
      const rows = gsap.utils.toArray<HTMLElement>('tbody tr[data-row]', root);
      if (!rows.length || prefersReducedMotion()) return;
      gsap.fromTo(
        rows,
        { opacity: 0, y: MOTION.distance.row },
        {
          opacity: 1,
          y: 0,
          duration: MOTION.duration.page,
          ease: MOTION.ease.out,
          stagger: { amount: Math.min(MOTION.stagger.rowMax, Math.max(0, (rows.length - 1) * MOTION.stagger.row)) },
          clearProps: 'opacity,transform',
        }
      );
    },
    { dependencies: [filterKey, hasRows], revertOnUpdate: true, scope: tableRef }
  );

  function clearFilters() {
    setSearch('');
    setTypeFilter('all');
    setStatusFilter('all');
  }

  if (records.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-canvas">
        <EmptyState
          icon={<IconInbox className="h-5 w-5" />}
          title="Belum ada transaksi pada periode ini"
          hint={readOnly ? 'Pilih periode lain untuk melihat buku pembayaran.' : 'Gunakan tombol buat tagihan untuk periode ini.'}
        />
      </div>
    );
  }

  return (
    <div ref={tableRef} className="overflow-hidden rounded-xl border border-border bg-canvas">
      <div className="flex flex-wrap items-end gap-3 border-b border-border bg-surface p-3 sm:p-4">
        <label className="w-full text-xs font-medium text-text-secondary sm:max-w-xs">
          Cari nomor rumah atau nama
          <Input
            placeholder="Cari nomor rumah atau nama…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mt-1"
          />
        </label>
        <label className="min-w-[130px] flex-1 text-xs font-medium text-text-secondary sm:flex-none">
          Status
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="mt-1">
            <option value="all">Semua status</option>
            <option value="Paid">Lunas</option>
            <option value="Pending">Belum dibayar</option>
            <option value="Overdue">Tunggakan</option>
          </Select>
        </label>
        <label className="min-w-[150px] flex-1 text-xs font-medium text-text-secondary sm:flex-none">
          Jenis iuran
          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="mt-1 sm:max-w-[200px]"
          >
            <option value="all">Semua iuran</option>
            {billTypes.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        </label>
        <p role="status" className="py-2 text-xs text-text-secondary sm:ml-auto">
          Menampilkan <span className="font-semibold text-text-primary">{filtered.length}</span> dari {records.length}
        </p>
      </div>
      {filtered.length === 0 ? (
        <div className="p-4">
          <EmptyState
            icon={<IconSearch className="h-5 w-5" />}
            title="Transaksi tidak ditemukan"
            hint="Hapus pencarian dan filter untuk melihat semua transaksi periode ini."
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Hapus filter
              </Button>
            }
          />
        </div>
      ) : (
        <div
          className="overflow-x-auto focus-visible:outline-offset-[-2px]"
          role="region"
          aria-label="Transaksi"
          tabIndex={0}
          data-lenis-horizontal
        >
          <table className="relative max-xl:block">
            <caption className="sr-only">{readOnly ? 'Buku pembayaran' : 'Transaksi iuran'}</caption>
            <thead className="max-xl:sr-only">
              <tr>
                {readOnly && <Th>Periode</Th>}
                <Th>No. rumah</Th>
                <Th>Kepala keluarga</Th>
                <Th>Jenis iuran</Th>
                {!readOnly && <Th>Meter</Th>}
                <Th className="text-right">Nominal</Th>
                <Th>Status</Th>
                <Th className="text-right">{readOnly ? 'Waktu bayar' : 'Aksi'}</Th>
              </tr>
            </thead>
            {houses.map(([houseNumber, bills]) => (
              <tbody key={houseNumber} className="relative max-xl:block max-xl:border-b-8 max-xl:border-surface max-xl:last:border-b-0">
                <tr className="border-b border-border bg-surface xl:hidden max-xl:block">
                  <th scope="rowgroup" colSpan={7} className="block px-4 py-3 text-left">
                    <span className="block break-words font-mono text-base font-semibold text-text-primary">Rumah {houseNumber}</span>
                    <span className="block break-words text-sm font-normal text-text-secondary">{bills[0].household.headOfFamily}</span>
                  </th>
                </tr>
                {bills.map((r) => (
                  <TransactionRow key={r.id} record={r} readOnly={readOnly} stale={stale} />
                ))}
              </tbody>
            ))}
          </table>
        </div>
      )}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-canvas" aria-hidden="true">
      <div className="flex flex-wrap items-end gap-3 border-b border-border bg-surface p-4">
        <div className="h-9 w-full max-w-xs rounded-lg bg-border motion-safe:animate-pulse" />
        <div className="h-9 w-32 rounded-lg bg-border motion-safe:animate-pulse" />
        <div className="h-9 w-36 rounded-lg bg-border motion-safe:animate-pulse" />
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5">
            <div className="h-3.5 w-12 rounded bg-border motion-safe:animate-pulse" />
            <div className="h-3.5 flex-1 rounded bg-border/60 motion-safe:animate-pulse" />
            <div className="h-3.5 w-20 rounded bg-border motion-safe:animate-pulse" />
            <div className="h-5 w-16 rounded-full bg-border/60 motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}
