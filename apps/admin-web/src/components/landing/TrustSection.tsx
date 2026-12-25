'use client';

import { SectionHeading } from './shared';
import { IconCalendar, IconLayers, IconLock, IconShield } from '@/components/icons';

const guarantees = [
  {
    Icon: IconLayers,
    title: 'Data setiap RT terpisah',
    body: 'Setiap RT memiliki data warga, tarif, dan tagihan sendiri. Akun hanya bisa mengakses data RT-nya.',
  },
  {
    Icon: IconLock,
    title: 'Tagihan lunas terkunci',
    body: 'Pembayaran yang sudah tercatat tidak bisa diubah atau dihapus. Reset periode ditolak jika ada tagihan lunas.',
  },
  {
    Icon: IconCalendar,
    title: 'Tarif tersimpan per periode',
    body: 'Perubahan tarif hanya berlaku untuk periode berikutnya. Tagihan lama tetap memakai tarif saat dibuat.',
  },
  {
    Icon: IconShield,
    title: 'Akses akun terverifikasi',
    body: 'Perubahan email diverifikasi lewat link. Setelah password diganti, sesi lama otomatis berakhir.',
  },
];

export function TrustSection() {
  return (
    <section id="keamanan" className="scroll-mt-16 border-b border-border bg-canvas py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <SectionHeading
          title="Dibangun untuk data iuran yang bisa diaudit"
          subtitle="Integritas data bukan fitur tambahan — ini aturan yang dijaga sistem di setiap periode."
        />

        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          {guarantees.map(({ Icon, title, body }) => (
            <article key={title} className="flex gap-4 rounded-xl border border-border bg-canvas p-5 sm:p-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-brand">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-text-primary">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">{body}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
