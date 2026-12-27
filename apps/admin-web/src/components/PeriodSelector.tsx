'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { usePeriods } from '@/hooks/useBilling';
import { Alert, Button, Input, Select } from './ui';
import { FadeIn } from './motion/FadeIn';
import { getErrorMessage } from '@/lib/axios';

interface Props {
  value: string;
  onChange: (v: string) => void;
}

export function currentPeriod(): string {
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
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <label htmlFor={inputId} className="text-xs font-medium text-text-secondary">
            Periode
          </label>
          {!manual ? (
            <FadeIn key="list" y={4}>
              <Select id={inputId} value={value} onChange={(e) => onChange(e.target.value)} className="w-44">
                {all.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </FadeIn>
          ) : (
            <FadeIn key="manual" y={4}>
              <Input
                id={inputId}
                type="month"
                value={value}
                onChange={(e) => onChange(/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value) ? e.target.value : '')}
                className="w-44"
              />
            </FadeIn>
          )}
        </div>
        <Button variant="ghost" type="button" onClick={() => setManual((m) => !m)} className="px-2.5 text-xs">
          {manual ? 'Pilih dari daftar' : 'Pilih bulan…'}
        </Button>
      </div>
      {periodsQuery.isError && (
        <Alert tone="error" className="max-w-xl">
          <div className="flex flex-wrap items-center gap-2">
            <span>
              Daftar periode tidak tersedia. {getErrorMessage(periodsQuery.error)} Anda tetap dapat memilih bulan.
            </span>
            <Button
              variant="secondary"
              onClick={() => periodsQuery.refetch()}
              disabled={periodsQuery.isFetching}
              className="px-2.5 py-1 text-xs"
            >
              Coba lagi
            </Button>
          </div>
        </Alert>
      )}
    </div>
  );
}
