'use client';

import { useRef } from 'react';
import { gsap, useGSAP } from '@/lib/gsap';
import { MOTION } from '@/lib/motion';
import { IconAlertTriangle } from '@/components/icons';

const rows = [
  { house: 'A-07', resident: 'Warga A-07', type: 'PDAM', amount: 87500, status: 'Lunas' },
  { house: 'A-01', resident: 'Warga A-01', type: 'Keamanan', amount: 50000, status: 'Lunas' },
  { house: 'A-02', resident: 'Warga A-02', type: 'Kebersihan', amount: 25000, status: 'Belum dibayar' },
  { house: 'A-03', resident: 'Warga A-03', type: 'PDAM', amount: 52500, status: 'Tunggakan' },
  { house: 'B-01', resident: 'Warga B-01', type: 'Keamanan', amount: 50000, status: 'Lunas' },
] as const;

type Status = (typeof rows)[number]['status'];

const total = rows.reduce((sum, row) => sum + row.amount, 0);
const collected = rows.filter((row) => row.status === 'Lunas').reduce((sum, row) => sum + row.amount, 0);
const arrears = rows.filter((row) => row.status === 'Tunggakan').reduce((sum, row) => sum + row.amount, 0);
const paidCount = rows.filter((row) => row.status === 'Lunas').length;
const pending = rows.filter((row) => row.status === 'Belum dibayar').reduce((sum, row) => sum + row.amount, 0);
const rate = collected / total;
const mobileRows = [rows[0], rows[2], rows[3], rows[1], rows[4]];

function formatRupiah(value: number): string {
  return `Rp${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

function formatRate(value: number): string {
  return `${(Math.round(value * 1000) / 10).toFixed(1).replace('.', ',')}%`;
}

function StatusBadge({ status }: { status: Status }) {
  const tone =
    status === 'Lunas'
      ? 'border-success-border bg-success-soft text-success'
      : status === 'Tunggakan'
        ? 'border-danger-border bg-danger-soft text-danger'
        : 'border-warning-border bg-warning-soft text-warning';
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium sm:px-2.5 ${tone}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {status}
    </span>
  );
}

function MobileBills({ bills }: { bills: typeof rows[number][] }) {
  return (
    <ul className="divide-y divide-border">
      {bills.map((row) => (
        <li key={row.house} className={`grid grid-cols-[1fr_auto] items-center gap-y-2 p-4 ${row.house === 'A-07' ? 'bg-brand-soft' : ''}`}>
          <strong className="font-mono">Rumah {row.house}</strong>
          <span className="justify-self-end"><StatusBadge status={row.status} /></span>
          <span className="text-sm">{row.type}</span>
          <span className="text-right font-medium">{formatRupiah(row.amount)}</span>
        </li>
      ))}
    </ul>
  );
}

export function DashboardPreviewSection() {
  const root = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const media = gsap.matchMedia();
      media.add('(prefers-reduced-motion: no-preference)', () => {
        const bar = root.current?.querySelector<HTMLElement>('[data-collection-bar]');
        if (!bar) return;
        gsap.fromTo(
          bar,
          { scaleX: 0 },
          {
            scaleX: 1,
            duration: MOTION.duration.count,
            ease: MOTION.ease.out,
            clearProps: 'transform',
            scrollTrigger: { trigger: bar, start: 'top 90%', once: true },
          }
        );
      });
      return () => media.revert();
    },
    { scope: root }
  );

  return (
    <section id="pratinjau" ref={root} className="border-y border-brand-border bg-brand-border/60">
      <div className="mx-auto grid max-w-[1240px] gap-8 px-5 py-12 sm:px-10 lg:py-20 xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)] xl:items-center xl:gap-14">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Ringkasan iuran di satu halaman.</h2>
          <p className="mt-4 max-w-sm text-base leading-relaxed text-text-secondary">
            Pembayaran air rumah A-07 kini tercatat di dashboard. Ringkasan ini mencakup kelima tagihan Juni 2026.
          </p>
        </div>
        <figure className="min-w-0 overflow-hidden rounded-xl border border-brand-border bg-canvas tabular-nums">
          <figcaption className="flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3 sm:px-5">
            <span className="text-sm font-medium text-text-secondary">Dashboard · Juni 2026</span>
            <span className="rounded-md border border-border bg-canvas px-2 py-0.5 text-sm font-medium text-text-secondary">Data ilustrasi</span>
          </figcaption>
          <div className="grid border-b border-border lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <div className="flex flex-col justify-center p-5 sm:p-6">
              <p className="text-sm font-medium text-text-secondary">Terkumpul</p>
              <p data-kpi="collected" className="mt-2 break-words text-3xl font-semibold tracking-tight tabular-nums text-success sm:text-4xl">
                {formatRupiah(collected)}
              </p>
              <div
                className="mt-4 h-2 w-full overflow-hidden rounded-full bg-border"
                role="progressbar"
                aria-label={`${formatRate(rate)} nominal terkumpul`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Number((rate * 100).toFixed(1))}
              >
                <div
                  data-collection-bar
                  className="h-full origin-left rounded-full bg-brand"
                  style={{ width: `${(rate * 100).toFixed(1)}%` }}
                />
              </div>
              <p className="mt-2 text-sm font-medium text-brand-active">
                <span data-kpi="rate">{formatRate(rate)}</span> nominal terkumpul
              </p>
            </div>
            <div className="grid border-t border-border lg:border-l lg:border-t-0">
              <div className="flex items-center justify-between border-b px-5 py-3 sm:px-6">
                <span className="text-sm text-text-secondary">Total tagihan</span>
                <strong data-kpi="total">{formatRupiah(total)}</strong>
              </div>
              <div className="flex items-center justify-between border-b px-5 py-3 sm:px-6">
                <span className="inline-flex items-center gap-1.5 text-sm text-text-secondary">
                  <IconAlertTriangle className="h-4 w-4 text-danger" />Tunggakan
                </span>
                <strong className="text-danger" data-kpi="arrears">{formatRupiah(arrears)}</strong>
              </div>
              <div className="flex items-center justify-between px-5 py-3 sm:px-6">
                <span className="text-sm text-text-secondary">Belum dibayar</span>
                <strong data-kpi="pending">{formatRupiah(pending)}</strong>
              </div>
            </div>
          </div>
          <p className="border-b px-4 py-3 text-sm font-medium">{paidCount} lunas dari {rows.length} tagihan</p>
          <div className="lg:hidden">
            <MobileBills bills={mobileRows.slice(0, 3)} />
            <details className="group border-t">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-center font-medium text-brand-active focus-visible:outline-offset-[-3px] [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden">Lihat 2 tagihan lainnya</span>
                <span className="hidden group-open:inline">Sembunyikan 2 tagihan</span>
              </summary>
              <MobileBills bills={mobileRows.slice(3)} />
            </details>
          </div>
          <table className="hidden w-full lg:table">
            <caption className="sr-only">Tagihan Juni 2026, data ilustrasi</caption>
            <thead>
              <tr>
                <th scope="col" className="border-b border-border bg-surface px-4 py-2.5 text-left text-xs font-semibold text-text-secondary">Rumah</th>
                <th scope="col" className="border-b border-border bg-surface px-4 py-2.5 text-left text-xs font-semibold text-text-secondary">Warga</th>
                <th scope="col" className="border-b border-border bg-surface px-4 py-2.5 text-left text-xs font-semibold text-text-secondary">Jenis iuran</th>
                <th scope="col" className="border-b border-border bg-surface px-4 py-2.5 text-right text-xs font-semibold text-text-secondary">Jumlah</th>
                <th scope="col" className="border-b border-border bg-surface px-4 py-2.5 text-left text-xs font-semibold text-text-secondary">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={`${row.house}-${row.type}`}
                  data-preview-row
                  className={row.house === 'A-07' ? 'bg-brand-soft' : undefined}
                >
                  <td className="border-b border-border px-4 py-3 font-mono text-xs font-medium text-text-primary sm:text-sm">
                    {row.house}
                  </td>
                  <td className="border-b border-border px-4 py-3 text-sm text-text-secondary">{row.resident}</td>
                  <td className="border-b border-border px-4 py-3 text-sm font-medium text-text-primary">{row.type}</td>
                  <td className="border-b border-border px-4 py-3 text-right font-mono text-sm tabular-nums text-text-primary">
                    {formatRupiah(row.amount)}
                  </td>
                  <td className="border-b border-border px-4 py-3">
                    <StatusBadge status={row.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </figure>
      </div>
    </section>
  );
}
