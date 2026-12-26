'use client';

import { useMemo, useRef, useState } from 'react';
import { BillRecord } from '@/hooks/useBilling';
import { getErrorMessage, useCheckPayment, useMarkPaid, usePaymentState } from '@/hooks/useMutations';
import { formatDateTime, formatIDR, metersReady } from '@/lib/billing';
import { Badge, Button, EmptyState, Input, Select, Spinner, Td, Th } from './ui';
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
        { scale: 0.9, opacity: 0.5 },
        { scale: 1, opacity: 1, duration: 0.26, ease: MOTION.ease.out, clearProps: 'opacity,transform' }
      );
    },
    { dependencies: [stat], scope: ref }
  );

  return (
    <span ref={ref} className="inline-flex">
      <Badge variant={stat === 'Paid' ? 'paid' : stat === 'Overdue' ? 'overdue' : 'pending'} className="min-w-[80px] justify-center">
        {stat}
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
  const error =
    attempt?.status === 'error'
      ? `Payment ${record.id} not confirmed. ${attempt.checking ? 'Status check failed: ' : ''}${getErrorMessage(attempt.error)} Check payment status before trying again.`
      : null;
  const notice =
    attempt?.status === 'success'
      ? attempt.checking
        ? record.paymentStat === 'Paid'
          ? `Payment ${record.id} confirmed Paid.`
          : `Transaction ${record.id} is ${record.paymentStat}. Payment is not recorded; you may try again.`
        : `Payment ${record.id} saved.`
      : null;

  const hasMessage = Boolean(error || notice);
  return (
    <div className="ml-auto flex min-h-11 min-w-[140px] max-w-xs flex-col items-end lg:min-h-9">
      {record.paymentStat !== 'Paid' && (
        <Button
          disabled={disabled || needsCheck || pending}
          onClick={() => payment.mutate(record.id)}
          aria-describedby={`payment-${record.id}`}
        >
          {pending && !checking ? (
            <>
              <Spinner />
              Saving payment…
            </>
          ) : (
            'Mark Paid'
          )}
        </Button>
      )}
      {needsCheck && record.paymentStat !== 'Paid' && (
        <Button
          variant="secondary"
          onClick={() => check.mutate({ id: record.id, period: record.periodMonth })}
          disabled={pending}
          className="mt-2"
        >
          {checking ? 'Checking status…' : 'Check payment status'}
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
            Payment recorded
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
    <tr data-row className="transition-colors duration-100 hover:bg-surface/70">
      {readOnly && <Td className="whitespace-nowrap font-mono text-xs text-text-secondary">{r.periodMonth}</Td>}
      <Td className="whitespace-nowrap font-mono text-xs font-medium sm:text-sm">{r.household.houseNumber}</Td>
      <Td className="min-w-[120px] max-w-xs break-words">{r.household.headOfFamily}</Td>
      <Td className="max-w-[180px] break-words">{r.billType.name}</Td>
      {!readOnly && (
        <Td>
          <MeterEditor
            key={`${r.id}-${r.initialMeter}-${r.finalMeter}-${r.paymentStat}`}
            record={r}
            disabled={stale}
            onDirtyChange={setMeterDirty}
          />
        </Td>
      )}
      <Td className="whitespace-nowrap text-right font-mono tabular-nums">{formatIDR(r.totalAmount)}</Td>
      <Td>
        <StatusBadge stat={r.paymentStat} />
      </Td>
      {readOnly ? (
        <Td className="whitespace-nowrap text-right text-xs text-text-secondary">
          {r.paidAt ? formatDateTime(r.paidAt) : 'Not paid'}
        </Td>
      ) : (
        <Td className="text-right">
          <PaymentControl record={r} disabled={!ready || meterDirty || stale} />
          {!ready && r.paymentStat !== 'Paid' && (
            <p className="mt-1 text-xs text-text-secondary">Enter and save both meters first.</p>
          )}
          {stale && r.paymentStat !== 'Paid' && (
            <p className="mt-1 text-xs text-text-secondary">Refresh transactions before making changes.</p>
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
        { opacity: 0, y: 6 },
        {
          opacity: 1,
          y: 0,
          duration: 0.24,
          ease: MOTION.ease.out,
          stagger: { amount: Math.min(0.28, Math.max(0, (rows.length - 1) * 0.025)) },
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
          title="No transactions for this period"
          hint={readOnly ? 'Choose another period to view its ledger.' : 'Initialize this period to generate bill records.'}
        />
      </div>
    );
  }

  return (
    <div ref={tableRef} className="overflow-hidden rounded-xl border border-border bg-canvas">
      <div className="flex flex-wrap items-end gap-3 border-b border-border bg-surface p-3 sm:p-4">
        <label className="w-full text-xs font-medium text-text-secondary sm:max-w-xs">
          Search house or family
          <Input
            placeholder="Search house or family…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="mt-1"
          />
        </label>
        <label className="min-w-[130px] flex-1 text-xs font-medium text-text-secondary sm:flex-none">
          Status
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="mt-1">
            <option value="all">All statuses</option>
            <option value="Paid">Paid</option>
            <option value="Pending">Pending</option>
            <option value="Overdue">Overdue</option>
          </Select>
        </label>
        <label className="min-w-[150px] flex-1 text-xs font-medium text-text-secondary sm:flex-none">
          Bill type
          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="mt-1 sm:max-w-[200px]"
          >
            <option value="all">All bill types</option>
            {billTypes.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        </label>
        <p role="status" className="py-2 text-xs text-text-secondary sm:ml-auto">
          Showing <span className="font-semibold text-text-primary">{filtered.length}</span> of {records.length}
        </p>
      </div>
      {filtered.length === 0 ? (
        <div className="p-4">
          <EmptyState
            icon={<IconSearch className="h-5 w-5" />}
            title="No matching transactions"
            hint="Clear the search and filters to see this period's transactions."
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        </div>
      ) : (
        <div
          className="overflow-x-auto focus-visible:outline-offset-[-2px]"
          role="region"
          aria-label="Transactions"
          tabIndex={0}
        >
          <table>
            <caption className="sr-only">{readOnly ? 'Transaction ledger' : 'Billing transactions'}</caption>
            <thead>
              <tr>
                {readOnly && <Th>Period</Th>}
                <Th>House no.</Th>
                <Th>Head of family</Th>
                <Th>Bill type</Th>
                {!readOnly && <Th>Meter</Th>}
                <Th className="text-right">Amount</Th>
                <Th>Status</Th>
                <Th className="text-right">{readOnly ? 'Paid at' : 'Action'}</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <TransactionRow key={r.id} record={r} readOnly={readOnly} stale={stale} />
              ))}
            </tbody>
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
        <div className="h-9 w-full max-w-xs rounded-lg bg-slate-200 motion-safe:animate-pulse" />
        <div className="h-9 w-32 rounded-lg bg-slate-200 motion-safe:animate-pulse" />
        <div className="h-9 w-36 rounded-lg bg-slate-200 motion-safe:animate-pulse" />
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5">
            <div className="h-3.5 w-12 rounded bg-slate-200 motion-safe:animate-pulse" />
            <div className="h-3.5 flex-1 rounded bg-slate-100 motion-safe:animate-pulse" />
            <div className="h-3.5 w-20 rounded bg-slate-200 motion-safe:animate-pulse" />
            <div className="h-5 w-16 rounded-full bg-slate-100 motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}
