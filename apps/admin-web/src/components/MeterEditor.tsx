'use client';

import { useEffect, useState } from 'react';
import { BillRecord } from '@/hooks/useBilling';
import { getErrorMessage, useUpdateMeter } from '@/hooks/useMutations';
import { useMeterDrafts } from '@/context/useMeterDrafts';
import { formatIDR, meterSchema, meterTotal, openingMismatch, parseMeter, unusualUsage } from '@/lib/billing';
import { Button, Input } from './ui';
import { FadeIn } from './motion/FadeIn';

export function MeterEditor({
  record,
  disabled,
  onDirtyChange,
  onSaved,
}: {
  record: BillRecord;
  disabled?: boolean;
  onDirtyChange: (dirty: boolean) => void;
  onSaved: () => void;
}) {
  const draft = useMeterDrafts((state) => state.drafts[record.id]);
  const { set: setDraft, remove: removeDraft } = useMeterDrafts.getState();
  const initial = draft?.initial ?? record.initialMeter?.toString() ?? '';
  const final = draft?.final ?? record.finalMeter?.toString() ?? '';
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const [nextPeriod, setNextPeriod] = useState<string | null>(null);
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

  const values = meterSchema.safeParse({ initialMeter: parseMeter(initial), finalMeter: parseMeter(final) });
  const complete = initial.trim() !== '' && final.trim() !== '';
  const snapshot = Number(record.ratePerUnitSnapshot);
  const hasSnapshot =
    typeof record.ratePerUnitSnapshot === 'string' &&
    /^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(record.ratePerUnitSnapshot) &&
    Number.isFinite(snapshot);

  const unusual = complete && values.success ? unusualUsage(values.data.finalMeter - values.data.initialMeter, record.previousReading) : null;
  const mismatch = complete && values.success ? openingMismatch(values.data.initialMeter, record.previousReading) : null;
  const asking = Boolean(unusual) && confirmed === `${initial}:${final}` && dirty;

  function save() {
    setError(null);
    if (!complete) {
      setError('Isi kedua angka meter. Angka nol diperbolehkan.');
      return;
    }
    if (!values.success) {
      setError('Isi angka bulat tanpa titik atau koma. Meter akhir tidak boleh kurang dari meter awal.');
      return;
    }
    if (unusual && confirmed !== `${initial}:${final}`) {
      setConfirmed(`${initial}:${final}`);
      return;
    }
    update.mutate({ record, ...values.data }, {
      onSuccess: (saved) => {
        setNextPeriod(saved.nextPeriodToCheck ?? null);
        removeDraft(record.id);
        onSaved();
      },
      onError: (e) => setError(getErrorMessage(e)),
    });
  }

  function saveOnEnter(event: React.KeyboardEvent) {
    if (event.key !== 'Enter' || !dirty || disabled || update.isPending) return;
    event.preventDefault();
    save();
  }

  const errorId = `meter-error-${record.id}`;
  return (
    <div className="min-w-[220px] space-y-1.5">
      <div className="grid grid-cols-2 items-end gap-2 lg:flex lg:flex-wrap">
        <label className="text-xs text-text-secondary">
          Meter awal
          <Input
            inputMode="numeric"
            autoComplete="off"
            value={initial}
            onChange={(e) => setDraft(record.id, { initial: e.target.value, final })}
            onKeyDown={saveOnEnter}
            disabled={disabled || update.isPending}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className="mt-1 font-mono lg:w-20"
          />
        </label>
        <label className="text-xs text-text-secondary">
          Meter akhir
          <Input
            inputMode="numeric"
            autoComplete="off"
            value={final}
            onChange={(e) => setDraft(record.id, { initial, final: e.target.value })}
            onKeyDown={saveOnEnter}
            disabled={disabled || update.isPending}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className="mt-1 font-mono lg:w-20"
          />
        </label>
        <Button
          className="max-lg:col-span-2"
          variant={dirty ? 'primary' : 'secondary'}
          disabled={!dirty || disabled || update.isPending}
          onClick={save}
        >
          {update.isPending ? 'Menyimpan…' : asking ? 'Ya, simpan' : 'Simpan meter'}
        </Button>
      </div>
      {dirty && complete && values.success && hasSnapshot && (
        <FadeIn as="p" className="text-xs text-text-secondary">
          Pratinjau: <span className="font-medium text-text-primary">{formatIDR(meterTotal(record.ratePerUnitSnapshot, values.data.finalMeter - values.data.initialMeter))}</span> · tarif tersimpan{' '}
          {formatIDR(record.ratePerUnitSnapshot)}/{record.billType.unit ?? 'satuan'}
        </FadeIn>
      )}
      {!hasSnapshot && (
        <FadeIn as="p" className="text-xs text-danger">Tarif tidak tersedia. Muat ulang transaksi untuk melihat pratinjau.</FadeIn>
      )}
      {dirty && <FadeIn as="p" className="text-xs text-text-secondary">Simpan meter sebelum mencatat pembayaran.</FadeIn>}
      {asking && <FadeIn as="p" role="alert" className="text-xs text-warning">{unusual} Periksa angkanya. Tekan Ya, simpan bila sudah benar.</FadeIn>}
      {mismatch && <p className="text-xs text-warning">{mismatch}</p>}
      {nextPeriod && <FadeIn as="p" role="status" className="text-xs text-warning">Meter awal {nextPeriod} belum sesuai dengan angka ini. Periksa juga periode itu.</FadeIn>}
      {error && (
        <FadeIn as="p" id={errorId} role="alert" className="text-xs text-danger">
          {error}
        </FadeIn>
      )}
    </div>
  );
}
