'use client';

import { useRef } from 'react';
import { gsap, useGSAP } from '@/lib/gsap';
import { MOTION } from '@/lib/motion';
import { IconAlertTriangle } from '@/components/icons';

const rows = [
  { house: 'A-01', resident: 'Warga A-01', type: 'PDAM', amount: 87500, status: 'Lunas' },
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
const overdueCount = rows.filter((row) => row.status === 'Tunggakan').length;
const rate = collected / total;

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
    <section id="pratinjau" ref={root} className="border-b border-border bg-canvas">
      <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-16 sm:px-10 lg:py-24 xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)] xl:items-center xl:gap-14">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Ringkasan iuran di satu halaman.</h2>
          <p className="mt-4 max-w-sm text-base leading-relaxed text-text-secondary">
            Terkumpul, tunggakan, dan daftar tagihan tampil di halaman yang sama. Contoh ini memakai lima tagihan Juni 2026.
          </p>
        </div>
        <figure className="min-w-0 overflow-hidden rounded-xl border border-border bg-canvas tabular-nums">
          <figcaption className="flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3 sm:px-5">
            <span className="text-xs font-medium text-text-secondary">Dashboard · Juni 2026</span>
            <span className="rounded-md border border-border bg-canvas px-2 py-0.5 text-xs font-medium text-text-secondary">Data ilustrasi</span>
          </figcaption>
          <div className="grid border-b border-border lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <div className="flex flex-col justify-center p-5 sm:p-6">
              <p className="text-xs font-medium text-text-secondary">Terkumpul</p>
              <p data-kpi="collected" className="mt-2 break-words text-3xl font-semibold tracking-tight tabular-nums text-success sm:text-4xl">
                {formatRupiah(collected)}
              </p>
              <div
                className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-200"
                role="progressbar"
                aria-label="Persentase terkumpul"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(rate * 100)}
              >
                <div
                  data-collection-bar
                  className="h-full origin-left rounded-full bg-brand"
                  style={{ width: `${(rate * 100).toFixed(1)}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-text-secondary">
                {paidCount} lunas dari {rows.length} tagihan
              </p>
            </div>
            <div className="grid border-t border-border lg:border-l lg:border-t-0">
              <div className="flex items-baseline justify-between gap-4 border-b border-border px-5 py-3.5 sm:px-6">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-text-secondary">Total tagihan</p>
                  <p data-kpi="total" className="mt-0.5 break-words text-base font-semibold tabular-nums text-text-primary">
                    {formatRupiah(total)}
                  </p>
                </div>
                <p className="shrink-0 text-right text-xs text-text-muted">Periode Juni 2026</p>
              </div>
              <div className="flex items-baseline justify-between gap-4 border-b border-border px-5 py-3.5 sm:px-6">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-text-secondary">
                    <IconAlertTriangle className="h-3.5 w-3.5 text-danger" />
                    Tunggakan
                  </p>
                  <p data-kpi="arrears" className="mt-0.5 break-words text-base font-semibold tabular-nums text-danger">
                    {formatRupiah(arrears)}
                  </p>
                </div>
                <p className="shrink-0 text-right text-xs text-text-muted">{overdueCount} tertunggak</p>
              </div>
              <div className="flex items-baseline justify-between gap-4 px-5 py-3.5 sm:px-6">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-text-secondary">Persentase terkumpul</p>
                  <p data-kpi="rate" className="mt-0.5 break-words text-base font-semibold tabular-nums text-text-primary">
                    {formatRate(rate)}
                  </p>
                </div>
                <p className="shrink-0 text-right text-xs text-text-muted">Dari total tagihan</p>
              </div>
            </div>
          </div>
          <table className="w-full max-lg:block">
            <caption className="sr-only">Tagihan Juni 2026, data ilustrasi</caption>
            <thead className="max-lg:sr-only">
              <tr>
                <th scope="col" className="border-b border-border bg-surface px-4 py-2.5 text-left text-xs font-semibold text-text-secondary">Rumah</th>
                <th scope="col" className="border-b border-border bg-surface px-4 py-2.5 text-left text-xs font-semibold text-text-secondary">Warga</th>
                <th scope="col" className="border-b border-border bg-surface px-4 py-2.5 text-left text-xs font-semibold text-text-secondary">Jenis iuran</th>
                <th scope="col" className="border-b border-border bg-surface px-4 py-2.5 text-right text-xs font-semibold text-text-secondary">Jumlah</th>
                <th scope="col" className="border-b border-border bg-surface px-4 py-2.5 text-left text-xs font-semibold text-text-secondary">Status</th>
              </tr>
            </thead>
            <tbody className="max-lg:block">
              {rows.map((row) => (
                <tr
                  key={`${row.house}-${row.type}`}
                  data-preview-row
                  className="max-lg:grid max-lg:grid-cols-[minmax(0,1fr)_auto] max-lg:items-center max-lg:gap-x-3 max-lg:gap-y-1 max-lg:border-b max-lg:p-4 max-lg:last:border-0 max-lg:[&>td]:border-0 max-lg:[&>td]:p-0"
                >
                  <td className="border-b border-border px-4 py-3 font-mono text-xs font-medium text-text-primary sm:text-sm max-lg:text-base max-lg:font-semibold">
                    <span className="lg:hidden">Rumah </span>{row.house}
                  </td>
                  <td className="border-b border-border px-4 py-3 text-sm text-text-secondary max-lg:col-span-2">{row.resident}</td>
                  <td className="border-b border-border px-4 py-3 text-sm font-medium text-text-primary">{row.type}</td>
                  <td className="border-b border-border px-4 py-3 text-right font-mono text-sm tabular-nums text-text-primary max-lg:font-semibold">
                    {formatRupiah(row.amount)}
                  </td>
                  <td className="border-b border-border px-4 py-3 max-lg:col-start-2 max-lg:row-start-1 max-lg:text-right">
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
