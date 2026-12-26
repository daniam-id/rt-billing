'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BrandMark, CTAButton } from './shared';
import {
  IconCheck,
  IconDashboard,
  IconDroplet,
  IconHouseholds,
  IconLedger,
  IconLock,
  IconMenu,
  IconReceipt,
  IconX,
} from '@/components/icons';

const NAV_LINKS: [string, string][] = [
  ['Fitur', '#fitur'],
  ['Cara Kerja', '#cara-kerja'],
  ['Keamanan', '#keamanan'],
  ['FAQ', '#faq'],
];

function LandingNav() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-canvas">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-6 lg:px-8">
        <Link href="/" className="rounded-lg" aria-label="RT-Billing — beranda">
          <BrandMark />
        </Link>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
          {NAV_LINKS.map(([label, href]) => (
            <a
              key={href}
              href={href}
              className="inline-flex min-h-9 items-center text-sm font-medium text-text-secondary transition-colors hover:text-text-primary"
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="hidden min-h-11 items-center rounded-lg px-3 text-sm font-medium text-text-secondary transition-colors hover:bg-surface hover:text-text-primary sm:inline-flex"
          >
            Masuk
          </Link>
          <CTAButton label="Daftar RT" href="/daftar" icon={false} className="!min-h-10 !px-4 !py-2" />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="landing-mobile-nav"
            className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface hover:text-text-primary md:hidden"
          >
            {open ? <IconX className="h-5 w-5" /> : <IconMenu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="landing-mobile-nav"
          aria-label="Mobile"
          className="border-t border-border bg-canvas px-5 py-4 md:hidden"
        >
          <ul className="space-y-1">
            {NAV_LINKS.map(([label, href]) => (
              <li key={href}>
                <a
                  href={href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-text-secondary transition-colors hover:bg-surface hover:text-text-primary"
                >
                  {label}
                </a>
              </li>
            ))}
            <li>
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-text-secondary transition-colors hover:bg-surface hover:text-text-primary"
              >
                Masuk
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}

const previewRows = [
  ['A-01', 'Budi Santoso', 'PDAM', 'Rp 87.500,00', 'Lunas'],
  ['A-02', 'Siti Aminah', 'Keamanan', 'Rp 50.000,00', 'Menunggu'],
  ['A-03', 'Joko Widodo', 'Kebersihan', 'Rp 25.000,00', 'Terlambat'],
];

function HeroPreview() {
  return (
    <figure className="relative min-w-0">
      <div className="absolute -inset-3 rounded-2xl border border-border/70 bg-surface/50" aria-hidden="true" />
      <div className="relative overflow-hidden rounded-xl border border-border bg-canvas">
        <div className="flex items-center gap-2 border-b border-border bg-surface px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="ml-3 truncate font-mono text-xs text-text-muted">app.rt-billing.id/dashboard</span>
        </div>
        <div aria-hidden="true" className="flex">
          <div className="hidden w-36 shrink-0 border-r border-border bg-surface p-3 sm:block">
            <div className="mb-3 flex items-center gap-2 px-1">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand text-white">
                <IconHouseholds className="h-3.5 w-3.5" />
              </span>
              <span className="text-xs font-semibold text-text-primary">RT-Billing</span>
            </div>
            {(
              [
                { label: 'Dashboard', Icon: IconDashboard, active: true },
                { label: 'Warga', Icon: IconHouseholds, active: false },
                { label: 'Tagihan', Icon: IconReceipt, active: false },
                { label: 'Buku Besar', Icon: IconLedger, active: false },
              ] as const
            ).map(({ label, Icon, active }) => (
              <div
                key={label}
                className={`mb-0.5 flex items-center gap-2 rounded-md px-2 py-1.5 text-xs ${
                  active ? 'bg-brand-soft font-semibold text-brand' : 'text-text-secondary'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </div>
            ))}
          </div>
          <div className="min-w-0 flex-1 space-y-3 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-text-primary">Dashboard</p>
                <p className="text-[11px] text-text-muted">Periode Juni 2026</p>
              </div>
              <span className="rounded-md border border-border bg-surface px-2 py-1 text-[11px] font-medium text-text-secondary">
                2026-06
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                ['Total ditagih', 'Rp 4.250.000,00', 'text-text-primary'],
                ['Terkumpul', 'Rp 3.800.000,00', 'text-success'],
                ['Tertunggak', 'Rp 450.000,00', 'text-danger'],
                ['Rasio koleksi', '89,4%', 'text-text-primary'],
              ].map(([label, value, tone]) => (
                <div key={label} className="rounded-md bg-surface p-2.5">
                  <p className="text-[10px] font-medium uppercase tracking-wide text-text-muted">{label}</p>
                  <p className={`mt-1 text-xs font-semibold tabular-nums sm:text-sm ${tone}`}>{value}</p>
                </div>
              ))}
            </div>
            <div className="overflow-hidden border-t border-border">
              <div className="flex items-center justify-between border-b border-border bg-surface px-3 py-2">
                <span className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">Transaksi</span>
                <span className="text-[11px] text-text-muted">3 dari 12</span>
              </div>
              <div className="overflow-x-auto"><table className="w-full text-[11px]">
                <tbody>
                  {previewRows.map(([house, name, type, amount, status]) => (
                    <tr key={house} className="border-b border-border last:border-0">
                      <td className="px-3 py-2 font-mono font-medium text-text-primary">{house}</td>
                      <td className="hidden px-2 py-2 text-text-secondary sm:table-cell">{name}</td>
                      <td className="px-2 py-2 text-text-secondary">{type}</td>
                      <td className="whitespace-nowrap px-2 py-2 text-right font-mono text-text-primary">{amount}</td>
                      <td className="px-3 py-2 text-right">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium ${
                            status === 'Lunas'
                              ? 'border-success-border bg-success-soft text-success'
                              : status === 'Menunggu'
                                ? 'border-warning-border bg-warning-soft text-warning'
                                : 'border-danger-border bg-danger-soft text-danger'
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="sr-only">
        Ilustrasi dashboard RT-Billing: ringkasan total tagihan, pembayaran terkumpul, tunggakan, rasio koleksi, dan
        status pembayaran warga.
      </figcaption>
    </figure>
  );
}

const trustItems = [
  { Icon: IconHouseholds, label: 'Data setiap RT terpisah' },
  { Icon: IconDroplet, label: 'Iuran tetap & per meter' },
  { Icon: IconLock, label: 'Tarif terkunci per periode' },
  { Icon: IconCheck, label: 'Pembayaran lunas tidak bisa dihapus' },
];

export function HeroSection() {
  return (
    <>
      <LandingNav />
      <section className="border-b border-border bg-canvas">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-6 md:py-24 lg:grid-cols-2 lg:gap-16 lg:px-8">
          <div className="min-w-0">
            <h1 className="text-balance text-4xl font-semibold leading-[1.08] tracking-tight text-text-primary motion-safe:animate-fade-up sm:text-5xl lg:text-6xl">
              Tagihan warga, rapi <span className="text-brand">tanpa selisih.</span>
            </h1>
            <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-text-secondary motion-safe:animate-fade-up sm:text-lg">
              Kelola iuran tetap, tagihan air per meter, dan pembayaran warga dari satu dashboard yang mudah
              dipertanggungjawabkan ke seluruh warga.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3 motion-safe:animate-fade-up">
              <CTAButton label="Masuk ke Dashboard" href="/login" />
              <CTAButton label="Lihat cara kerja" href="#cara-kerja" variant="secondary" icon={false} />
            </div>
            <ul className="mt-8 grid gap-2.5 sm:grid-cols-2">
              {trustItems.map(({ Icon, label }) => (
                <li key={label} className="flex items-center gap-2.5 text-sm text-text-secondary">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-text-secondary">
                    <Icon className="h-3 w-3" />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0 motion-safe:animate-fade-up [animation-delay:120ms]">
            <HeroPreview />
          </div>
        </div>
      </section>
    </>
  );
}
