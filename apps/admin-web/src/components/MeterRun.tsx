'use client';

import { useEffect, useId, useState } from 'react';
import type { BillRecord } from '@/hooks/useBilling';
import { getErrorMessage, useUpdateMeter } from '@/hooks/useMutations';
import { useMeterDrafts } from '@/context/useMeterDrafts';
import { formatIDR, meterSchema, meterTotal } from '@/lib/billing';
import { Alert, Button, Input } from './ui';
import { Modal } from './ui/Modal';

export function needsReading(records: BillRecord[]): BillRecord[] {
  return records.filter((r) => r.billType.chargeType === 'Variable' && r.paymentStat !== 'Paid' && r.finalMeter === null);
}

// Walks the houses that still need a reading, one at a time. Enter saves and moves on.
export function MeterRun({ records, onClose }: { records: BillRecord[]; onClose: () => void }) {
  const focus = (name: string) => document.getElementById(`${id}-${name}`)?.focus();
  const id = useId();
  const [queue] = useState(() => needsReading(records).map((r) => r.id));
  const [index, setIndex] = useState(0);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { drafts, set, remove } = useMeterDrafts();
  const update = useUpdateMeter();
  const record = records.find((r) => r.id === queue[index]);

  useEffect(() => {
    const initial = document.getElementById(`${id}-initial`) as HTMLInputElement | null;
    document.getElementById(`${id}-${!initial ? 'done' : initial.value ? 'final' : 'initial'}`)?.focus();
  }, [id, index]);

  if (!record) {
    const left = queue.length - savedIds.length;
    return (
      <Modal open title="Catat meter" onClose={onClose}>
        <div className="space-y-4 text-sm">
          <p role="status" className="text-base font-medium text-text-primary">{savedIds.length} dari {queue.length} meter tersimpan.</p>
          {left > 0 && <p className="text-text-secondary">{left} rumah dilewati dan masih menunggu angka meter.</p>}
          <div className="flex justify-end"><Button id={`${id}-done`} type="button" onClick={onClose}>Selesai</Button></div>
        </div>
      </Modal>
    );
  }

  const draft = drafts[record.id] ?? { initial: record.initialMeter?.toString() ?? '', final: record.finalMeter?.toString() ?? '' };
  const values = meterSchema.safeParse({ initialMeter: Number(draft.initial), finalMeter: Number(draft.final) });
  const complete = draft.initial.trim() !== '' && draft.final.trim() !== '';

  function change(next: Partial<typeof draft>) {
    set(record!.id, { ...draft, ...next });
    setError(null);
  }

  function go(next: number) {
    setError(null);
    setIndex(next);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (update.isPending) return;
    if (!complete || !values.success) {
      setError(!complete ? 'Isi kedua angka meter. Angka nol diperbolehkan.' : 'Meter akhir harus bilangan bulat dan tidak kurang dari meter awal.');
      focus(draft.initial.trim() === '' ? 'initial' : 'final');
      return;
    }
    update.mutate({ id: record!.id, ...values.data }, {
      onSuccess: () => {
        remove(record!.id);
        setSavedIds((ids) => (ids.includes(record!.id) ? ids : [...ids, record!.id]));
        go(index + 1);
      },
      onError: (e) => setError(getErrorMessage(e)),
    });
  }

  const field = {
    type: 'number', inputMode: 'numeric', min: 0, step: 1, readOnly: update.isPending,
    'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-error` : undefined, className: 'mt-1 font-mono !text-lg',
  } as const;

  return (
    <Modal open title="Catat meter" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4 text-sm">
        <p className="text-text-secondary">Rumah {index + 1} dari {queue.length} · {savedIds.length} tersimpan</p>
        <div aria-live="polite" className="break-words">
          <p className="font-mono text-2xl font-semibold text-text-primary">{record.household.houseNumber}</p>
          <p className="text-text-secondary">{record.household.headOfFamily} · {record.billType.name}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="font-medium text-text-secondary">
            Meter awal
            <Input id={`${id}-initial`} {...field} data-autofocus={draft.initial === '' || undefined} value={draft.initial} onChange={(e) => change({ initial: e.target.value })} />
          </label>
          <label className="font-medium text-text-secondary">
            Meter akhir
            <Input id={`${id}-final`} {...field} data-autofocus={draft.initial !== '' || undefined} enterKeyHint="next" value={draft.final} onChange={(e) => change({ final: e.target.value })} />
          </label>
        </div>
        <p className="min-h-5 tabular-nums text-text-secondary">
          {complete && values.success && (
            <>Pemakaian {values.data.finalMeter - values.data.initialMeter} {record.billType.unit ?? 'satuan'} · <span className="font-medium text-text-primary">{formatIDR(meterTotal(record.ratePerUnitSnapshot, values.data.finalMeter - values.data.initialMeter))}</span></>
          )}
        </p>
        {error && <Alert tone="error" inline><span id={`${id}-error`}>{error}</span></Alert>}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="ghost" onClick={() => go(index - 1)} disabled={index === 0 || update.isPending}>Sebelumnya</Button>
          <Button type="button" variant="secondary" onClick={() => go(index + 1)} disabled={update.isPending}>Lewati</Button>
          <Button type="submit" className="ml-auto max-sm:order-first max-sm:w-full" disabled={update.isPending}>{update.isPending ? 'Menyimpan…' : 'Simpan dan lanjut'}</Button>
        </div>
      </form>
    </Modal>
  );
}
