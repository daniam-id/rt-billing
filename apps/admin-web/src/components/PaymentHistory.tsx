'use client';

import { usePaymentEvents } from '@/hooks/useBilling';
import { formatDateTime, formatIDR } from '@/lib/billing';
import { QueryStatus } from './QueryStatus';

export function PaymentHistory({ period }: { period: string }) {
  const events = usePaymentEvents(period);
  return (
    <section aria-labelledby="riwayat-pembayaran" className="space-y-3">
      <div>
        <h2 id="riwayat-pembayaran" className="text-base font-semibold text-text-primary">Riwayat pembayaran</h2>
        <p className="text-sm text-text-secondary">Setiap pencatatan dan pembatalan pada periode ini. Riwayat tidak dapat diubah atau dihapus.</p>
      </div>
      <QueryStatus label="riwayat pembayaran" query={events} enabled={Boolean(period)} />
      {events.data && (events.data.length === 0 ? (
        <p className="text-sm text-text-secondary">Belum ada riwayat pada periode ini.</p>
      ) : (
        <ol className="divide-y divide-border rounded-xl border border-border bg-canvas text-sm">
          {events.data.map((event) => {
            const voided = event.type === 'Voided';
            return (
              <li key={event.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 px-4 py-3">
                <p className="break-words font-medium text-text-primary">
                  {voided ? 'Pembayaran dibatalkan' : 'Pembayaran dicatat'} · Rumah {event.billRecord.household.houseNumber}
                </p>
                <p className={`text-right tabular-nums ${voided ? 'text-danger' : 'text-text-primary'}`}>{voided ? '−' : ''}{formatIDR(event.amount)}</p>
                <p className="col-span-2 break-words text-text-secondary">{event.billRecord.household.headOfFamily} · {event.billRecord.billType.name}</p>
                {event.reason && <p className="col-span-2 break-words text-text-primary">Alasan: {event.reason}</p>}
                {voided && event.paidAt && <p className="col-span-2 text-text-secondary">Semula dicatat lunas {formatDateTime(event.paidAt)}</p>}
                <p className="col-span-2 break-words text-xs text-text-secondary">{formatDateTime(event.createdAt)} · oleh {event.actorName}</p>
              </li>
            );
          })}
        </ol>
      ))}
    </section>
  );
}
