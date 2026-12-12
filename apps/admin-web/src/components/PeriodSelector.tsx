'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { usePeriods } from '@/hooks/useBilling';
import { Button, Input, Select } from './ui';
import { getErrorMessage } from '@/lib/axios';

interface Props {
  value: string;
  onChange: (v: string) => void;
}

function currentPeriod(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function PeriodSelector({ value, onChange }: Props) {
  const periodsQuery = usePeriods();
  const periods = periodsQuery.data ?? [];
  const [manual, setManual] = useState(false);
  const inputId = useId();
  const initialized = useRef(false);

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      if (!value) onChange(currentPeriod());
    }
  }, [value, onChange]);

  const all = Array.from(new Set([currentPeriod(), ...(value ? [value] : []), ...periods])).sort().reverse();

  return (
    <div className="space-y-2 min-w-0 max-w-full">
      <div className="flex flex-wrap items-center gap-2">
      <label htmlFor={inputId} className="text-sm font-medium text-text-secondary">Period</label>
      {!manual ? (
        <Select id={inputId} value={value} onChange={(e) => onChange(e.target.value)} className="w-36 tabular-nums">
          {all.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </Select>
      ) : (
        <Input
          id={inputId}
          type="month"
          value={value}
          onChange={(e) => onChange(/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value) ? e.target.value : '')}
          className="w-40 tabular-nums"
        />
      )}
      <Button variant="ghost"
        type="button"
        onClick={() => setManual((m) => !m)}
        className="text-xs"
      >
        {manual ? 'Pick from list' : 'Custom…'}
      </Button>
      </div>
      {periodsQuery.isError && <div role="alert" className="text-sm text-red-800">Period list unavailable: {getErrorMessage(periodsQuery.error)} <Button variant="ghost" onClick={() => periodsQuery.refetch()} disabled={periodsQuery.isFetching}>Retry periods</Button> You can still choose a custom period.</div>}
    </div>
  );
}
