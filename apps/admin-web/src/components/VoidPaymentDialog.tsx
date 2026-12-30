'use client';

import { useId, useState } from 'react';
import type { BillRecord } from '@/hooks/useBilling';
import { getErrorMessage, useVoidPayment } from '@/hooks/useMutations';
import { formatDateTime, formatIDR } from '@/lib/billing';
import { Alert, Button, Spinner } from './ui';
import { Modal } from './ui/Modal';

export function VoidPaymentDialog({ record, onClose, onVoided }: { record: BillRecord; onClose: () => void; onVoided: () => void }) {
  const id = useId();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const voiding = useVoidPayment();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (reason.trim().length < 5) {
      setError('Tulis alasan pembatalan, minimal 5 huruf.');
      document.getElementById(`${id}-reason`)?.focus();
      return;
    }
    setError(null);
    voiding.mutate({ id: record.id, reason: reason.trim() }, { onSuccess: onVoided, onError: (e) => setError(getErrorMessage(e)) });
  }

  return (
    <Modal open title="Batalkan pembayaran" onClose={() => { if (!voiding.isPending) onClose(); }}>
      <form onSubmit={submit} noValidate className="space-y-4 text-sm">
        <div className="space-y-1 break-words">
          <p className="font-medium text-text-primary">Rumah {record.household.houseNumber} · {record.household.headOfFamily}</p>
          <p className="text-text-secondary">{record.billType.name} · {record.periodMonth}</p>
          <p className="text-xl font-semibold tabular-nums text-text-primary">{formatIDR(record.totalAmount)}</p>
          {record.paidAt && <p className="text-text-secondary">Dicatat lunas {formatDateTime(record.paidAt)}</p>}
        </div>
        <p className="text-text-secondary">
          Tagihan ini kembali belum lunas. Pembayaran asli, alasan, dan nama pengguna Anda tetap tersimpan di riwayat.
        </p>
        <div>
          <label htmlFor={`${id}-reason`} className="mb-1 block font-medium text-text-primary">Alasan pembatalan</label>
          <textarea
            id={`${id}-reason`}
            data-autofocus
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => { setReason(e.target.value); setError(null); }}
            disabled={voiding.isPending}
            aria-required
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-error` : `${id}-hint`}
            className="w-full rounded-lg border border-border-control bg-canvas px-3 py-2 text-base text-text-primary focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-brand sm:text-sm"
          />
          <p id={`${id}-hint`} className="mt-1 text-xs text-text-secondary">Contoh: salah pilih rumah, uang belum diterima.</p>
        </div>
        {error && <Alert tone="error" inline><span id={`${id}-error`}>{error}</span></Alert>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={voiding.isPending}>Kembali</Button>
          <Button type="submit" variant="danger-solid" disabled={voiding.isPending}>
            {voiding.isPending && <Spinner />}
            {voiding.isPending ? 'Membatalkan…' : 'Batalkan pembayaran'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
