'use client';

import { useEffect, useState } from 'react';
import { BillRecord } from '@/hooks/useBilling';
import { getErrorMessage, useUpdateMeter } from '@/hooks/useMutations';
import { formatIDR, meterSchema, meterTotal } from '@/lib/billing';
import { Button, Input } from './ui';
import { FadeIn } from './motion/FadeIn';

export function MeterEditor({
  record,
  disabled,
  onDirtyChange,
}: {
  record: BillRecord;
  disabled?: boolean;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [initial, setInitial] = useState(record.initialMeter?.toString() ?? '');
  const [final, setFinal] = useState(record.finalMeter?.toString() ?? '');
  const [error, setError] = useState<string | null>(null);
  const update = useUpdateMeter();
  const dirty = initial !== (record.initialMeter?.toString() ?? '') || final !== (record.finalMeter?.toString() ?? '');
  useEffect(() => {
    onDirtyChange(dirty || update.isPending);
  }, [dirty, update.isPending, onDirtyChange]);

  if (record.billType.chargeType !== 'Variable') return <span className="text-text-muted">-</span>;
  if (record.paymentStat === 'Paid') {
    const unit = record.billType.unit ? ` ${record.billType.unit}` : '';
    return (
      <span className="whitespace-nowrap text-sm text-text-secondary">
        {record.initialMeter ?? '-'} → {record.finalMeter ?? '-'}
        {unit}
      </span>
    );
  }

  const values = meterSchema.safeParse({ initialMeter: Number(initial), finalMeter: Number(final) });
  const complete = initial.trim() !== '' && final.trim() !== '';
  const snapshot = Number(record.ratePerUnitSnapshot);
  const hasSnapshot =
    typeof record.ratePerUnitSnapshot === 'string' &&
    /^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(record.ratePerUnitSnapshot) &&
    Number.isFinite(snapshot);

  function save() {
    setError(null);
    if (!complete) {
      setError('Enter both initial and final meters. Zero is valid.');
      return;
    }
    if (!values.success) {
      setError('Use whole, non-negative meters; final must be at least initial (maximum 2147483647).');
      return;
    }
    update.mutate({ id: record.id, ...values.data }, { onError: (e) => setError(getErrorMessage(e)) });
  }

  const errorId = `meter-error-${record.id}`;
  return (
    <div className="min-w-[220px] space-y-1.5">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs text-text-secondary">
          Initial meter
          <Input
            type="number"
            min={0}
            max={2147483647}
            step={1}
            value={initial}
            onChange={(e) => setInitial(e.target.value)}
            disabled={disabled || update.isPending}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className="mt-1 w-20 font-mono"
          />
        </label>
        <label className="text-xs text-text-secondary">
          Final meter
          <Input
            type="number"
            min={0}
            max={2147483647}
            step={1}
            value={final}
            onChange={(e) => setFinal(e.target.value)}
            disabled={disabled || update.isPending}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className="mt-1 w-20 font-mono"
          />
        </label>
        <Button
          variant={dirty ? 'primary' : 'secondary'}
          disabled={!dirty || disabled || update.isPending}
          onClick={save}
        >
          {update.isPending ? 'Saving…' : 'Save meters'}
        </Button>
      </div>
      {dirty && complete && values.success && hasSnapshot && (
        <FadeIn as="p" className="text-xs text-text-secondary">
          Preview: <span className="font-medium text-text-primary">{formatIDR(meterTotal(record.ratePerUnitSnapshot, values.data.finalMeter - values.data.initialMeter))}</span> · saved rate{' '}
          {formatIDR(record.ratePerUnitSnapshot)}/{record.billType.unit ?? 'unit'}
        </FadeIn>
      )}
      {!hasSnapshot && (
        <FadeIn as="p" className="text-xs text-danger">Saved rate unavailable. Refresh transactions before calculating a preview.</FadeIn>
      )}
      {dirty && <FadeIn as="p" className="text-xs text-text-secondary">Save meters before marking payment.</FadeIn>}
      {error && (
        <FadeIn as="p" id={errorId} role="alert" className="text-xs text-danger">
          {error}
        </FadeIn>
      )}
    </div>
  );
}
