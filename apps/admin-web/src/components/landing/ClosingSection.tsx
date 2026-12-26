'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { BrandMark, CTAButton, SectionHeading } from './shared';
import { useReveal, useRevealGroup } from '@/components/motion/useReveal';
import { gsap, useGSAP } from '@/lib/gsap';
import { MOTION, prefersReducedMotion } from '@/lib/motion';
import { IconPlus } from '@/components/icons';

const faqs: [string, string][] = [
  [
    'Bagaimana tagihan air PDAM dihitung?',
    'Masukkan meter awal dan akhir. Sistem menghitung selisihnya dikali tarif per meter kubik yang tersimpan untuk periode tersebut, lalu menampilkan pratinjau sebelum disimpan.',
  ],
  [
    'Apakah iuran tetap seperti kebersihan dan keamanan bisa diatur?',
    'Ya. Setiap jenis iuran memiliki tarif tetap dan status aktif. Iuran aktif ditagihkan ke semua warga berstatus Aktif saat periode diinisialisasi.',
  ],
  [
    'Bisakah periode yang sudah lunas di-reset?',
    'Tidak. Reset hanya menghapus periode yang belum memiliki pembayaran. Tagihan yang sudah ditandai lunas tetap tersimpan sebagai riwayat.',
  ],
  [
    'Apakah satu akun bisa mengelola beberapa RT?',
    'Satu akun terhubung ke satu RT. Setiap RT memiliki data terpisah; untuk RT lain, daftarkan akun baru dengan email berbeda.',
  ],
  [
    'Bagaimana jika lupa password?',
    'Gunakan tautan Lupa password di halaman masuk. Kami mengirim link untuk membuat password baru ke email terdaftar.',
  ],
];

function FaqItem({
  q,
  a,
  open,
  onToggle,
  id,
}: {
  q: string;
  a: string;
  open: boolean;
  onToggle: () => void;
  id: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const tweenRef = useRef<gsap.core.Timeline | null>(null);
  const initialHeight = useRef(open ? 'auto' : 0).current;
  const initialOpacity = useRef(open ? 1 : 0).current;

  useGSAP(
    () => {
      const panel = panelRef.current;
      const inner = innerRef.current;
      if (!panel || !inner) return;
      if (first.current) {
        first.current = false;
        return;
      }
      tweenRef.current?.kill();
      if (prefersReducedMotion()) {
        gsap.set(panel, { height: open ? 'auto' : 0 });
        gsap.set(inner, { opacity: open ? 1 : 0 });
        return;
      }
      const current = panel.getBoundingClientRect().height;
      const target = open ? inner.offsetHeight : 0;
      const tl = gsap.timeline();
      tl.fromTo(
        panel,
        { height: current },
        {
          height: target,
          duration: MOTION.duration.accordion,
          ease: MOTION.ease.inOut,
          onComplete: () => {
            if (open) gsap.set(panel, { height: 'auto' });
          },
        },
        0
      );
      tl.to(inner, { opacity: open ? 1 : 0, duration: MOTION.duration.base, ease: MOTION.ease.out }, 0);
      tweenRef.current = tl;
    },
    { dependencies: [open], scope: panelRef }
  );

  useEffect(
    () => () => {
      tweenRef.current?.kill();
    },
    []
  );

  return (
    <div data-reveal-item>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        className="group flex min-h-11 w-full items-center justify-between gap-4 px-1 py-4 text-left sm:px-2"
      >
        <span className="text-sm font-medium text-text-primary">{q}</span>
        <span
          className={`shrink-0 text-text-muted transition-[color,transform] duration-200 ease-out group-hover:text-text-primary motion-reduce:transition-none ${
            open ? 'rotate-45' : ''
          }`}
          aria-hidden="true"
        >
          <IconPlus className="h-4 w-4" />
        </span>
      </button>
      <div
        id={`${id}-panel`}
        ref={panelRef}
        aria-hidden={!open}
        style={{ height: initialHeight, overflow: 'hidden' }}
      >
        <div ref={innerRef} style={{ opacity: initialOpacity }}>
          <p className="px-1 pb-4 text-sm leading-relaxed text-text-secondary sm:px-2">{a}</p>
        </div>
      </div>
    </div>
  );
}

export function ClosingSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const faqHeadingRef = useRef<HTMLDivElement>(null);
  const faqListRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef<HTMLDivElement>(null);

  useReveal(faqHeadingRef);
  useRevealGroup(faqListRef, { stagger: 0.04 });
  useReveal(closingRef);

  return (
    <>
      <section id="faq" className="scroll-mt-16 border-b border-border bg-surface py-16 md:py-24">
        <div className="mx-auto max-w-3xl px-5 sm:px-6 lg:px-8">
          <div ref={faqHeadingRef}>
            <SectionHeading title="Pertanyaan seputar iuran dan akun" align="center" />
          </div>
          <div ref={faqListRef} className="mt-8 divide-y divide-border border-y border-border">
            {faqs.map(([q, a], i) => (
              <FaqItem
                key={q}
                id={`faq-${i}`}
                q={q}
                a={a}
                open={openIndex === i}
                onToggle={() => setOpenIndex(openIndex === i ? null : i)}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-border bg-canvas py-16 md:py-24">
        <div
          ref={closingRef}
          className="mx-auto grid max-w-7xl gap-8 px-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-12 lg:px-8"
        >
          <div className="min-w-0">
            <h2 className="text-balance text-3xl font-semibold tracking-tight text-text-primary md:text-4xl">
              Siap merapikan tagihan warga?
            </h2>
            <p className="mt-3 max-w-xl text-pretty text-base leading-relaxed text-text-secondary">
              Kelola warga, inisialisasi periode tagihan, dan lacak setiap pembayaran dari satu dashboard.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <CTAButton label="Masuk ke Dashboard" href="/login" />
            <CTAButton label="Daftar RT" href="/daftar" variant="secondary" />
          </div>
        </div>
      </section>

      <footer className="bg-canvas">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
            <div className="col-span-2">
              <Link href="/" className="inline-flex min-h-11 items-center rounded-lg" aria-label="Beranda RT-Billing">
                <BrandMark />
              </Link>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-text-secondary">
                Administrasi iuran warga RT/RW: iuran tetap, tagihan air per meter, dan buku besar pembayaran.
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-text-primary">Produk</h3>
              <ul className="mt-2 space-y-1">
                {[
                  ['Fitur', '#fitur'],
                  ['Cara kerja', '#cara-kerja'],
                  ['Keamanan', '#keamanan'],
                  ['FAQ', '#faq'],
                ].map(([label, href]) => (
                  <li key={href}>
                    <a
                      href={href}
                      className="inline-flex min-h-11 min-w-11 items-center text-sm text-text-secondary transition-colors duration-150 hover:text-text-primary"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-text-primary">Akun</h3>
              <ul className="mt-2 space-y-1">
                {[
                  ['Masuk', '/login/'],
                  ['Daftar RT', '/daftar/'],
                  ['Lupa password', '/lupa-password/'],
                ].map(([label, href]) => (
                  <li key={href}>
                    <Link
                      href={href}
                      className="inline-flex min-h-11 min-w-11 items-center text-sm text-text-secondary transition-colors duration-150 hover:text-text-primary"
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-border pt-6 sm:flex-row sm:items-center">
            <p className="text-xs text-text-muted">© {new Date().getFullYear()} RT-Billing. Semua hak dilindungi.</p>
            <p className="text-xs text-text-muted">Data dan tarif tersimpan per RT.</p>
          </div>
        </div>
      </footer>
    </>
  );
}
