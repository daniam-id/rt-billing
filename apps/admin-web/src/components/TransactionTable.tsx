'use client';

import { useMemo, useState } from 'react';
import { BillRecord } from '@/hooks/useBilling';
import { getErrorMessage, useCheckPayment, useMarkPaid, usePaymentState } from '@/hooks/useMutations';
import { formatIDR, metersReady } from '@/lib/billing';
import { Badge, Button, EmptyState, Input, Select, Td, Th } from './ui';
import { MeterEditor } from './MeterEditor';

function StatusBadge({ stat }: { stat: BillRecord['paymentStat'] }) {
  return <Badge variant={stat === 'Paid' ? 'paid' : stat === 'Overdue' ? 'overdue' : 'pending'}>{stat}</Badge>;
}

function PaymentControl({ record, disabled }: { record: BillRecord; disabled: boolean }) {
  const payment = useMarkPaid(record.id);
  const check = useCheckPayment(record.id);
  const attempt = usePaymentState(record.id);
  const pending = attempt?.status === 'pending';
  const checking = pending && attempt.checking;
  const needsCheck = attempt?.status === 'error' || checking;
  const error = attempt?.status === 'error'
    ? `Payment ${record.id} not confirmed. ${attempt.checking ? 'Status check failed: ' : ''}${getErrorMessage(attempt.error)} Check payment status before trying again.`
    : null;
  const notice = attempt?.status === 'success'
    ? attempt.checking
      ? record.paymentStat === 'Paid' ? `Payment ${record.id} confirmed Paid.` : `Transaction ${record.id} is ${record.paymentStat}. Payment is not recorded; you may try again.`
      : `Payment ${record.id} saved.`
    : null;

  return (
    <div className="min-w-[160px] max-w-xs space-y-2 ml-auto">
      {record.paymentStat !== 'Paid' && <Button disabled={disabled || needsCheck || pending} onClick={() => payment.mutate(record.id)} aria-describedby={`payment-${record.id}`}>
        {pending && !checking ? 'Saving payment…' : 'Mark Paid'}
      </Button>}
      {needsCheck && record.paymentStat !== 'Paid' && <Button variant="secondary" onClick={() => check.mutate({ id: record.id, period: record.periodMonth })} disabled={pending}>
        {checking ? 'Checking status…' : 'Check payment status'}
      </Button>}
      <div id={`payment-${record.id}`}>
        {error && <p role="alert" className="text-sm text-red-800 text-left break-words">{error}</p>}
        {notice && <p role="status" className="text-sm text-text-secondary text-left break-words">{notice}</p>}
        {record.paymentStat === 'Paid' && !notice && <span className="text-xs text-text-secondary">Payment recorded</span>}
      </div>
    </div>
  );
}

function TransactionRow({ record: r, readOnly, stale }: { record: BillRecord; readOnly: boolean; stale: boolean }) {
  const [meterDirty, setMeterDirty] = useState(false);
  const ready = r.billType.chargeType === 'Flat' || metersReady(r);
  return (
    <tr className="hover:bg-surface">
      {readOnly && <Td className="tabular-nums whitespace-nowrap">{r.periodMonth}</Td>}
      <Td className="font-medium tabular-nums whitespace-nowrap">{r.household.houseNumber}</Td>
      <Td className="min-w-[160px] max-w-xs break-words">{r.household.headOfFamily}</Td>
      <Td className="min-w-[120px]">{r.billType.name}</Td>
      {!readOnly && <Td><MeterEditor key={`${r.id}-${r.initialMeter}-${r.finalMeter}-${r.paymentStat}`} record={r} disabled={stale} onDirtyChange={setMeterDirty} /></Td>}
      <Td className="text-right font-semibold whitespace-nowrap tabular-nums">{formatIDR(r.totalAmount)}</Td>
      <Td><StatusBadge stat={r.paymentStat} /></Td>
      {readOnly ? <Td className="text-xs text-text-secondary whitespace-nowrap">{r.paidAt ? new Date(r.paidAt).toLocaleString('id-ID') : '—'}</Td> : (
        <Td className="text-right">
          <PaymentControl record={r} disabled={!ready || meterDirty || stale} />
          {!ready && <p className="text-xs text-text-secondary mt-1">Enter and save both meters first.</p>}
          {stale && r.paymentStat !== 'Paid' && <p className="text-xs text-text-secondary mt-1">Refresh transactions before making changes.</p>}
        </Td>
      )}
    </tr>
  );
}

export function TransactionTable({ records, readOnly = false, stale = false }: { records: BillRecord[]; readOnly?: boolean; stale?: boolean }) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const billTypes = useMemo(() => Array.from(new Map(records.map((r) => [r.billType.id, r.billType.name])).entries()), [records]);
  const filtered = records.filter((r) =>
    (statusFilter === 'all' || r.paymentStat === statusFilter) &&
    (typeFilter === 'all' || r.billType.id === typeFilter) &&
    `${r.household.houseNumber} ${r.household.headOfFamily}`.toLowerCase().includes(search.trim().toLowerCase()));
  function clearFilters() { setSearch(''); setTypeFilter('all'); setStatusFilter('all'); }

  if (records.length === 0) return <div className="bg-canvas border border-border rounded-md"><EmptyState title="No transactions for this period" hint={readOnly ? 'Choose another period to view its ledger.' : 'Initialize this period to generate bill records.'} /></div>;

  return (
    <div className="bg-canvas border border-border rounded-md overflow-hidden">
      <div className="flex flex-wrap items-end gap-3 p-4 border-b border-border">
        <label className="w-full sm:flex-1 sm:min-w-48 sm:max-w-xs space-y-1.5 text-xs font-medium text-text-secondary">Search house or family
          <Input placeholder="Search house or family…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <label className="flex-1 sm:flex-none space-y-1.5 text-xs font-medium text-text-secondary">Status
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option><option value="Paid">Paid</option><option value="Pending">Pending</option><option value="Overdue">Overdue</option>
          </Select>
        </label>
        <label className="flex-1 sm:flex-none min-w-0 space-y-1.5 text-xs font-medium text-text-secondary">Bill type
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="sm:max-w-[200px]">
            <option value="all">All bill types</option>
            {billTypes.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </Select>
        </label>
        <p role="status" className="w-full sm:w-auto sm:ml-auto text-xs text-text-secondary py-1 tabular-nums">Showing <span className="font-semibold text-text-primary">{filtered.length}</span> of {records.length}</p>
      </div>
      {filtered.length === 0 ? <div className="p-4 text-center"><EmptyState title="No matching transactions" hint="Clear the search and filters to see this period's transactions." /><Button variant="secondary" onClick={clearFilters}>Clear filters</Button></div> : (
        <div className="overflow-x-auto" role="region" aria-label="Transactions" tabIndex={0}>
          <table className={readOnly ? 'min-w-[860px]' : 'min-w-[1120px]'}>
            <caption className="sr-only">{readOnly ? 'Transaction ledger' : 'Billing transactions'}</caption>
            <thead><tr>
              {readOnly && <Th>Period</Th>}<Th>House No.</Th><Th>Head of Family</Th><Th>Bill Type</Th>
              {!readOnly && <Th>Meter</Th>}<Th className="text-right">Amount</Th><Th>Status</Th><Th className="text-right">{readOnly ? 'Paid At' : 'Action'}</Th>
            </tr></thead>
            <tbody>{filtered.map((r) => <TransactionRow key={r.id} record={r} readOnly={readOnly} stale={stale} />)}</tbody>
          </table>
        </div>
      )}
      {filtered.length > 0 && <p className="border-t border-border bg-surface px-4 py-2 text-xs text-text-secondary">{readOnly ? 'Historical ledger · Read-only. ' : ''}Scroll horizontally to see all columns. Keyboard: focus the table, then use arrow keys.</p>}
    </div>
  );
}
