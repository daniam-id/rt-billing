'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { BrandMark, CTAButton } from './shared';
import { gsap, useGSAP } from '@/lib/gsap';
import { MOTION, prefersReducedMotion } from '@/lib/motion';
import { IconSwap } from '@/components/motion/IconSwap';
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
  ['Cara kerja', '#cara-kerja'],
  ['Keamanan', '#keamanan'],
  ['FAQ', '#faq'],
];

const navLinkClass =
  "relative inline-flex min-h-11 items-center text-sm font-medium text-text-secondary transition-colors duration-150 hover:text-text-primary after:absolute after:inset-x-0 after:bottom-2.5 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-150 after:ease-out after:content-[''] hover:after:scale-x-100 focus-visible:after:scale-x-100";

function LandingNav() {
  const [open, setOpen] = useState(false);
  const [rendered, setRendered] = useState(false);
  if (open && !rendered) setRendered(true);
  const navRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useGSAP(
    () => {
      const nav = navRef.current;
      const list = listRef.current;
      if (!nav || !list || !rendered) return;
      if (prefersReducedMotion()) {
        if (!open) setRendered(false);
        return;
      }
      if (open) {
        const tl = gsap.timeline();
        tl.fromTo(
          nav,
          { height: 0, opacity: 0 },
          {
            height: list.offsetHeight,
            opacity: 1,
            duration: MOTION.duration.page,
            ease: MOTION.ease.out,
            onComplete: () => gsap.set(nav, { height: 'auto' }),
          },
          0
        );
        tl.fromTo(
          Array.from(list.children),
          { opacity: 0, y: -4 },
          { opacity: 1, y: 0, duration: MOTION.duration.base, stagger: 0.03, ease: MOTION.ease.out, clearProps: 'opacity,transform' },
          0.04
        );
      } else {
        const tl = gsap.timeline({ onComplete: () => setRendered(false) });
        tl.to(nav, { height: 0, opacity: 0, duration: 0.18, ease: MOTION.ease.in });
      }
    },
    { dependencies: [open, rendered], revertOnUpdate: true, scope: navRef }
  );

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-canvas">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-6 lg:px-8">
        <Link href="/" className="inline-flex min-h-11 items-center rounded-lg" aria-label="Beranda RT-Billing">
          <BrandMark />
        </Link>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Navigasi utama">
          {NAV_LINKS.map(([label, href]) => (
            <a key={href} href={href} className={navLinkClass}>
              {label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="hidden min-h-11 items-center rounded-lg px-3 text-sm font-medium text-text-secondary transition-colors duration-150 hover:bg-surface hover:text-text-primary sm:inline-flex"
          >
            Masuk
          </Link>
          <CTAButton label="Daftar RT" href="/daftar" className="!min-h-11 !px-4 !py-2" />
          <button
            ref={toggleRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={open}
            aria-controls="landing-mobile-nav"
            className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-lg text-text-secondary transition-[background-color,color,transform] duration-150 ease-out hover:bg-surface hover:text-text-primary motion-safe:active:scale-[0.98] md:hidden"
          >
            <IconSwap show={open} on={<IconX className="h-5 w-5" />} off={<IconMenu className="h-5 w-5" />} />
          </button>
        </div>
      </div>

      {rendered && (
        <nav
          ref={navRef}
          id="landing-mobile-nav"
          aria-label="Navigasi seluler"
          className="overflow-hidden border-t border-border bg-canvas md:hidden"
        >
          <ul ref={listRef} className="space-y-1 px-5 py-4">
            {NAV_LINKS.map(([label, href]) => (
              <li key={href}>
                <a
                  href={href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-text-secondary transition-colors duration-150 hover:bg-surface hover:text-text-primary"
                >
                  {label}
                </a>
              </li>
            ))}
            <li>
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-text-secondary transition-colors duration-150 hover:bg-surface hover:text-text-primary"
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
  ['A-01', 'Warga A-01', 'PDAM', 'Rp 87.500,00', 'Lunas'],
  ['A-02', 'Warga A-02', 'Keamanan', 'Rp 50.000,00', 'Menunggu'],
  ['A-03', 'Warga A-03', 'Kebersihan', 'Rp 25.000,00', 'Terlambat'],
];

function HeroPreview() {
  return (
    <figure className="min-w-0">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-text-secondary">Contoh tampilan dashboard</p>
        <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-[11px] text-text-muted">
          Data ilustrasi
        </span>
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-canvas">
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
                { label: 'Buku besar', Icon: IconLedger, active: false },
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
            <div className="rounded-md bg-surface p-3">
              <p className="text-[10px] font-medium text-text-muted">Terkumpul</p>
              <p className="mt-1 text-sm font-semibold tabular-nums text-success">Rp 3.800.000,00</p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div data-hero-bar className="h-full w-[89%] origin-left rounded-full bg-brand" />
              </div>
              <p className="mt-1 text-[10px] text-text-muted">12 dari 17 tagihan lunas</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-md bg-surface p-2.5">
                <p className="text-[10px] font-medium text-text-muted">Total ditagih</p>
                <p className="mt-1 text-xs font-semibold tabular-nums text-text-primary">Rp 4.250.000,00</p>
              </div>
              <div className="rounded-md bg-surface p-2.5">
                <p className="text-[10px] font-medium text-text-muted">Tertunggak</p>
                <p className="mt-1 text-xs font-semibold tabular-nums text-danger">Rp 450.000,00</p>
              </div>
            </div>
            <div className="overflow-hidden border-t border-border">
              <div className="flex items-center justify-between border-b border-border bg-surface px-3 py-2">
                <span className="text-[11px] font-semibold text-text-secondary">Transaksi</span>
                <span className="text-[11px] text-text-muted">3 dari 12</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px]">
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
                </table>
              </div>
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
  const heroRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = heroRef.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const heading = root.querySelector('[data-hero-heading]');
        const para = root.querySelector('[data-hero-para]');
        const actions = root.querySelector('[data-hero-actions]');
        const items = gsap.utils.toArray<HTMLElement>('[data-hero-item]', root);
        const preview = root.querySelector('[data-hero-preview]');
        const bar = root.querySelector('[data-hero-bar]');
        const tl = gsap.timeline({ defaults: { ease: MOTION.ease.out, duration: 0.4 } });
        tl.fromTo(heading, { opacity: 0, y: 10 }, { opacity: 1, y: 0, clearProps: 'opacity,transform' }, 0);
        tl.fromTo(para, { opacity: 0, y: 10 }, { opacity: 1, y: 0, clearProps: 'opacity,transform' }, 0.06);
        tl.fromTo(actions, { opacity: 0, y: 10 }, { opacity: 1, y: 0, clearProps: 'opacity,transform' }, 0.12);
        tl.fromTo(
          items,
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.32, stagger: 0.04, clearProps: 'opacity,transform' },
          0.16
        );
        tl.fromTo(
          preview,
          { opacity: 0, y: 12 },
          { opacity: 1, y: 0, duration: 0.45, clearProps: 'opacity,transform' },
          0.08
        );
        if (bar) {
          tl.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: 0.55, clearProps: 'transform' }, 0.2);
        }
      });
      return () => mm.revert();
    },
    { scope: heroRef }
  );

  return (
    <>
      <LandingNav />
      <section ref={heroRef} className="border-b border-border bg-canvas">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-6 md:py-24 lg:grid-cols-2 lg:gap-16 lg:px-8">
          <div className="min-w-0">
            <h1
              data-hero-heading
              className="text-balance text-4xl font-semibold leading-[1.08] tracking-tight text-text-primary sm:text-5xl lg:text-6xl"
            >
              Tagihan warga, rapi <span className="text-brand">tanpa selisih.</span>
            </h1>
            <p
              data-hero-para
              className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-text-secondary sm:text-lg"
            >
              Kelola iuran tetap, tagihan air per meter, dan pembayaran warga dari satu dashboard yang mudah
              dipertanggungjawabkan ke seluruh warga.
            </p>
            <div data-hero-actions className="mt-8 flex flex-wrap items-center gap-3">
              <CTAButton label="Masuk ke Dashboard" href="/login" />
              <CTAButton label="Lihat cara kerja" href="#cara-kerja" variant="secondary" />
            </div>
            <ul className="mt-8 grid gap-2.5 sm:grid-cols-2">
              {trustItems.map(({ Icon, label }) => (
                <li key={label} data-hero-item className="flex items-center gap-2.5 text-sm text-text-secondary">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-surface text-text-secondary">
                    <Icon className="h-3 w-3" />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          </div>
          <div data-hero-preview className="min-w-0">
            <HeroPreview />
          </div>
        </div>
      </section>
    </>
  );
}
