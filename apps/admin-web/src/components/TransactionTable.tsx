'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { BillRecord } from '@/hooks/useBilling';
import { getErrorMessage, useCheckPayment, useMarkPaid, usePaymentState } from '@/hooks/useMutations';
import { formatDateTime, formatIDR, metersReady, openingWarning } from '@/lib/billing';
import { Badge, Button, EmptyState, Input, Select, Spinner, Td, Th } from './ui';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { MeterEditor } from './MeterEditor';
import { VoidPaymentDialog } from './VoidPaymentDialog';
import { useMeterDrafts } from '@/context/useMeterDrafts';
import { FadeIn } from './motion/FadeIn';
import { gsap, useGSAP } from '@/lib/gsap';
import { MOTION, prefersReducedMotion } from '@/lib/motion';
import { IconCheckCircle, IconInbox, IconSearch, IconX } from './icons';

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

function PaymentControl({ record, disabled, stale, onPaid, onVoid }: {
  record: BillRecord;
  disabled: boolean;
  stale: boolean;
  onPaid: (record: BillRecord, alreadyPaid: boolean) => void;
  onVoid: (record: BillRecord) => void;
}) {
  const payment = useMarkPaid(record.id, ({ alreadyPaid, ...saved }) => onPaid({ ...record, ...saved }, Boolean(alreadyPaid)));
  const mismatch = record.billType.chargeType === 'Variable' ? openingWarning(record.initialMeter, record.previousReading) : null;
  const check = useCheckPayment(record.id);
  const attempt = usePaymentState(record.id);
  const pending = attempt?.status === 'pending';
  const checking = pending && attempt.checking;
  const refused = attempt?.status === 'error' && attempt.refused;
  const needsCheck = (attempt?.status === 'error' && !refused) || checking;
  const [confirming, setConfirming] = useState(false);
  const locked = useRef(false);
  const blocked = disabled || needsCheck || pending || record.paymentStat === 'Paid';
  const bill = `${record.billType.name} rumah ${record.household.houseNumber}`;
  const error = refused ? getErrorMessage(attempt.error) : attempt?.status === 'error'
    ? `Pembayaran belum terkonfirmasi. ${attempt.checking ? 'Pemeriksaan gagal. ' : ''}${getErrorMessage(attempt.error)} Periksa status sebelum mencoba lagi.`
    : null;
  const notice = attempt?.status === 'success' && attempt.checking
    ? record.paymentStat === 'Paid' ? 'Pembayaran tercatat.' : 'Pembayaran belum tercatat. Anda dapat mencoba lagi.'
    : null;

  const payRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // The refreshed amount remounts this control; return to it instead of the top of the page.
    if (refused && document.activeElement === document.body) payRef.current?.querySelector<HTMLElement>('[data-pay]:enabled')?.focus();
  }, [refused]);

  function confirm() {
    if (locked.current || blocked || !confirming) return;
    locked.current = true;
    setConfirming(false);
    payment.mutate(record, { onSettled: () => { locked.current = false; } });
  }

  const hasMessage = Boolean(error || notice);
  return (
    <div ref={payRef} className="ml-auto flex min-h-11 min-w-[140px] max-w-xs flex-col items-end lg:min-h-9">
      {record.paymentStat !== 'Paid' && (
        <Button
          disabled={blocked}
          onClick={() => setConfirming(true)}
          data-pay
          aria-label={pending && !checking ? undefined : `Tandai lunas ${bill}`}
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
              {mismatch && <p className="text-warning">{mismatch} Periksa meter sebelum menerima pembayaran.</p>}
              <p>Pastikan uang sudah diterima. Pembatalan nanti wajib disertai alasan dan tersimpan di riwayat.</p>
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
          <Button variant="ghost" disabled={stale} onClick={() => onVoid(record)} aria-label={`Batalkan pembayaran ${bill}`}>
            Batalkan
          </Button>
        )}
      </div>
    </div>
  );
}

function TransactionRow({ record: r, readOnly, stale, onPaid, onVoid }: {
  record: BillRecord;
  readOnly: boolean;
  stale: boolean;
  onPaid: (record: BillRecord, alreadyPaid: boolean) => void;
  onVoid: (record: BillRecord) => void;
}) {
  const [meterDirty, setMeterDirty] = useState(false);
  const rowRef = useRef<HTMLTableRowElement>(null);
  const meterSaved = useRef(false);
  useEffect(() => {
    // The save button is disabled once the reading is stored, so move on to payment.
    const pay = meterSaved.current ? rowRef.current?.querySelector<HTMLButtonElement>('[data-pay]:enabled') : null;
    if (!pay) return;
    meterSaved.current = false;
    pay.focus();
  });
  const ready = r.billType.chargeType === 'Flat' || metersReady(r);
  return (
    <tr ref={rowRef} data-row className="transition-colors duration-100 hover:bg-surface/70 max-xl:grid max-xl:grid-cols-[minmax(0,1fr)_auto] max-xl:items-center max-xl:gap-2 max-xl:border-b max-xl:p-4 max-xl:last:border-0 max-xl:[&>td]:border-0 max-xl:[&>td]:p-0">
      {readOnly && <Td className="whitespace-nowrap font-mono text-xs text-text-secondary max-xl:hidden">{r.periodMonth}</Td>}
      <Td className="font-mono text-xs font-medium sm:text-sm max-xl:hidden">{r.household.houseNumber}</Td>
      <Td className="xl:max-w-[180px] break-words max-xl:font-medium">{r.billType.name}</Td>
      {!readOnly && (
        <Td className={r.billType.chargeType === 'Flat' ? 'max-xl:hidden' : 'max-xl:col-span-2'}>
          <MeterEditor
            record={r}
            disabled={stale}
            onDirtyChange={setMeterDirty}
            onSaved={() => { meterSaved.current = true; }}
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
            stale={stale}
            onPaid={onPaid}
            onVoid={onVoid}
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

function HouseHeader({ bills, open, onToggle, readOnly }: { bills: BillRecord[]; open: boolean; onToggle: () => void; readOnly: boolean }) {
  const { houseNumber, headOfFamily } = bills[0].household;
  const unpaid = bills.filter((bill) => bill.paymentStat !== 'Paid');
  const waiting = unpaid.some((bill) => bill.billType.chargeType === 'Variable' && !metersReady(bill));
  const due = unpaid.reduce((sum, bill) => sum + Number(bill.totalAmount), 0);
  return (
    <tr className="bg-surface max-xl:block">
      <th scope="rowgroup" colSpan={6} className="border-b border-border p-0 text-left font-normal max-xl:block">
        <button
          type="button"
          data-house-toggle
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-border/40 focus-visible:outline-offset-[-3px] xl:min-h-11 xl:px-3 xl:py-2"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" className={`h-4 w-4 shrink-0 fill-none stroke-current text-text-secondary transition-transform duration-150 motion-reduce:transition-none ${open ? 'rotate-90' : ''}`} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <path d="m6 3.5 4.5 4.5L6 12.5" />
          </svg>
          <span className="min-w-0 flex-1 xl:flex xl:items-baseline xl:gap-3">
            <span className="block break-words font-semibold text-text-primary">Rumah {houseNumber}</span>
            <span className="block break-words text-text-secondary">{headOfFamily}</span>
          </span>
          <span className="shrink-0 text-right xl:flex xl:items-baseline xl:gap-3">
            {unpaid.length === 0 ? (
              <span className="font-medium text-success">Lunas</span>
            ) : (
              <>
                <span className="block font-semibold tabular-nums text-text-primary">{formatIDR(due.toFixed(2))}</span>
                <span className="block text-xs text-text-secondary">{unpaid.length} belum lunas{waiting && !readOnly ? ', isi meter' : ''}</span>
              </>
            )}
          </span>
        </button>
      </th>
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
  const defaultStatus = readOnly ? 'all' : 'unpaid';
  const [statusFilter, setStatusFilter] = useState(defaultStatus);
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [notice, setNotice] = useState<{ record: BillRecord; kind: 'paid' | 'already' | 'voided' } | null>(null);
  const [voiding, setVoiding] = useState<BillRecord | null>(null);
  const [focusAfter, setFocusAfter] = useState<{ houseNumber: string; next?: string } | null>(null);
  const drafts = useMeterDrafts((state) => state.drafts);
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const tableRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const billTypes = useMemo(
    () => Array.from(new Map(records.map((r) => [r.billType.id, r.billType.name])).entries()),
    [records]
  );
  const filtered = records.filter(
    (r) =>
      (statusFilter === 'all' || (statusFilter === 'unpaid' ? r.paymentStat !== 'Paid' : r.paymentStat === statusFilter)) &&
      (typeFilter === 'all' || r.billType.id === typeFilter) &&
      `${r.household.houseNumber} ${r.household.headOfFamily}`.toLowerCase().includes(search.trim().toLowerCase())
  );
  const groupByHouse = (rows: BillRecord[]) => rows.reduce((map, r) => map.set(r.household.houseNumber, [...(map.get(r.household.houseNumber) ?? []), r]), new Map<string, BillRecord[]>());
  const houses = Array.from(groupByHouse(filtered));
  const billsByHouse = groupByHouse(records);
  // Few houses, or a search that found few, need no extra tap.
  const autoOpen = new Set(records.map((r) => r.household.houseNumber)).size <= 3 || (search.trim() !== '' && houses.length <= 3);
  const isOpen = (houseNumber: string) => toggled[houseNumber] ?? autoOpen;
  const unsaved = records.filter((r) => {
    const draft = drafts[r.id];
    return draft && r.paymentStat !== 'Paid' && (draft.initial !== (r.initialMeter?.toString() ?? '') || draft.final !== (r.finalMeter?.toString() ?? ''));
  });

  function handlePaid(record: BillRecord, alreadyPaid: boolean) {
    const order = houses.map(([houseNumber]) => houseNumber);
    const { houseNumber } = record.household;
    setNotice({ record, kind: alreadyPaid ? 'already' : 'paid' });
    setFocusAfter({ houseNumber, next: order[order.indexOf(houseNumber) + 1] });
  }

  useEffect(() => {
    if (!focusAfter) return;
    const active = document.activeElement;
    setFocusAfter(null);
    // Leave the officer alone if they already moved on to another control.
    if (active && active !== document.body && !rootRef.current?.contains(active)) return;
    const group = (houseNumber?: string) =>
      houseNumber === undefined ? null : rootRef.current?.querySelector(`tbody[data-house="${CSS.escape(houseNumber)}"]`);
    const house = group(focusAfter.houseNumber);
    const target =
      house?.querySelector<HTMLElement>('[data-pay]:enabled') ??
      (group(focusAfter.next) ?? house)?.querySelector<HTMLElement>('[data-house-toggle]') ??
      rootRef.current?.querySelector<HTMLElement>('[data-notice] button');
    target?.focus();
  }, [focusAfter]);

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

  const allPaid = statusFilter === 'unpaid' && search.trim() === '' && typeFilter === 'all';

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
    <div ref={rootRef}>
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
            <option value="unpaid">Belum lunas</option>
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
          Menampilkan <span className="font-semibold text-text-primary">{filtered.length}</span> dari {records.length} tagihan
          {unsaved.length > 0 && <span className="text-warning"> · {unsaved.length} isian meter belum disimpan</span>}
        </p>
      </div>
      {filtered.length === 0 ? (
        <div className="p-4">
          <EmptyState
            icon={allPaid ? <IconCheckCircle className="h-5 w-5" /> : <IconSearch className="h-5 w-5" />}
            title={allPaid ? 'Semua tagihan periode ini sudah lunas' : 'Transaksi tidak ditemukan'}
            hint={allPaid ? 'Tampilkan semua status untuk melihat atau membatalkan pembayaran.' : 'Hapus pencarian dan filter untuk melihat semua transaksi periode ini.'}
            action={
              <Button variant="secondary" onClick={clearFilters}>
                {allPaid ? 'Tampilkan semua' : 'Hapus filter'}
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
                <Th>Jenis iuran</Th>
                {!readOnly && <Th>Meter</Th>}
                <Th className="text-right">Nominal</Th>
                <Th>Status</Th>
                <Th className="text-right">{readOnly ? 'Waktu bayar' : 'Aksi'}</Th>
              </tr>
            </thead>
            {houses.map(([houseNumber, bills]) => (
              <tbody key={houseNumber} data-house={houseNumber} className="relative max-xl:block">
                <HouseHeader
                  bills={billsByHouse.get(houseNumber) ?? bills}
                  open={isOpen(houseNumber)}
                  onToggle={() => setToggled((state) => ({ ...state, [houseNumber]: !isOpen(houseNumber) }))}
                  readOnly={readOnly}
                />
                {isOpen(houseNumber) && bills.map((r) => (
                  <TransactionRow key={r.id} record={r} readOnly={readOnly} stale={stale} onPaid={handlePaid} onVoid={setVoiding} />
                ))}
              </tbody>
            ))}
          </table>
        </div>
      )}
    </div>
    <div data-notice className="pointer-events-none sticky bottom-3 z-20 mt-3 flex justify-center">
      <div className={notice ? 'pointer-events-auto flex w-full max-w-xl items-center gap-2 rounded-xl border border-border-strong bg-canvas py-2 pl-4 pr-2 text-sm' : 'sr-only'}>
        <p role="status" className="min-w-0 flex-1 break-words text-text-primary">
          {notice && (
            <>
              <span className={`font-semibold ${notice.kind === 'paid' ? 'text-success' : ''}`}>
                {notice.kind === 'paid' ? 'Pembayaran tercatat.' : notice.kind === 'voided' ? 'Pembayaran dibatalkan.' : 'Sudah tercatat lunas sebelumnya. Jangan terima uang dua kali.'}
              </span>{' '}
              {notice.record.billType.name} · Rumah {notice.record.household.houseNumber} · {formatIDR(notice.record.totalAmount)}
            </>
          )}
        </p>
        {notice?.kind === 'paid' && <Button variant="ghost" disabled={stale} onClick={() => setVoiding(notice.record)} aria-label="Batalkan pembayaran yang baru dicatat">Batalkan</Button>}
        {notice && <Button variant="ghost" onClick={() => setNotice(null)} aria-label="Tutup pemberitahuan" className="!px-2.5"><IconX className="h-4 w-4" /></Button>}
      </div>
    </div>
    {voiding && (
      <VoidPaymentDialog
        record={voiding}
        onClose={() => setVoiding(null)}
        onVoided={() => {
          setNotice({ record: voiding, kind: 'voided' });
          setVoiding(null);
          setFocusAfter({ houseNumber: voiding.household.houseNumber });
        }}
      />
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
