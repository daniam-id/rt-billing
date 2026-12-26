'use client';

import { useRef } from 'react';
import { SectionHeading } from './shared';
import { useReveal, useRevealGroup } from '@/components/motion/useReveal';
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
  const headingRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  useReveal(headingRef);
  useRevealGroup(listRef, { stagger: 0.05 });

  return (
    <section id="keamanan" className="scroll-mt-16 border-b border-border bg-canvas py-16 md:py-24">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:gap-12 lg:px-8">
        <div ref={headingRef}>
          <SectionHeading
            size="md"
            title="Dibangun untuk data iuran yang bisa diaudit"
            subtitle="Integritas data bukan fitur tambahan. Ini aturan yang dijaga sistem di setiap periode."
          />
        </div>

        <ul ref={listRef} className="divide-y divide-border border-y border-border">
          {guarantees.map(({ Icon, title, body }) => (
            <li key={title} data-reveal-item className="grid gap-3 py-5 sm:grid-cols-[2rem_minmax(0,1fr)] sm:gap-4">
              <Icon className="mt-0.5 h-5 w-5 text-text-secondary" />
              <div>
                <h3 className="text-base font-semibold text-text-primary">{title}</h3>
                <p className="mt-1.5 max-w-xl text-pretty text-sm leading-relaxed text-text-secondary">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
