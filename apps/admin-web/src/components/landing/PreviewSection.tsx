'use client';

import { useRef } from 'react';
import { gsap, useGSAP } from '@/lib/gsap';
import { MOTION } from '@/lib/motion';

export function PreviewSection() {
  const story = useRef<HTMLElement>(null);
  useGSAP(() => {
    const media = gsap.matchMedia();
    media.add({
      desktop: '(min-width: 1024px)',
      mobile: '(max-width: 1023px)',
      reduced: '(prefers-reduced-motion: reduce)',
    }, ({ conditions }) => {
      const root = story.current;
      if (!root || conditions?.reduced) return;
      const timeline = (trigger: Element) => gsap.timeline({
        scrollTrigger: { trigger, start: 'center 80%', once: true },
        defaults: { duration: MOTION.duration.reveal, ease: MOTION.ease.out, clearProps: 'transform,opacity' },
      });

      // Stacked steps enter the viewport separately on phones.
      const sequence = conditions?.desktop ? timeline(root.querySelector('[data-visual]') ?? root) : null;
      const step = (selector: string) => sequence ?? timeline(root.querySelector(selector)?.closest('[data-visual]') ?? root);
      step('[data-note]').from('[data-note]', {
        x: -MOTION.distance.reveal, rotation: -8, stagger: MOTION.stagger.base,
      });
      step('[data-meter]')
        .from('[data-meter]', { scaleX: 0, transformOrigin: 'left' })
        .from('[data-total]', { y: MOTION.distance.page, opacity: 0.65 });
      step('[data-paid]').from('[data-paid]', { scale: MOTION.scale.paidPop, rotation: -6, opacity: 0.5 });
    }, story);
    return () => media.revert();
  }, { scope: story });

  return (
    <section id="cara-kerja" ref={story} className="border-y bg-surface">
      <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-10 lg:py-20">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-6">
          <h2 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">Dari catatan lepas ke buku pembayaran.</h2>
          <p className="text-base text-text-secondary">Rumah A-07 · Data ilustrasi</p>
        </div>
        <ol className="mx-auto mt-9 grid max-w-md gap-10 tabular-nums lg:max-w-none lg:grid-cols-3 lg:gap-12">
          <li className="relative">
            <StepTitle number="01">Satukan catatan</StepTitle>
            <div data-visual className="relative my-5 h-56 font-medium">
              <div data-note className="absolute left-[3%] top-2 -rotate-3 border border-brand-border bg-brand-soft px-5 py-3 text-brand-active">
                <strong className="mr-2 font-mono text-2xl">A-07</strong> Air PDAM
              </div>
              <div data-note className="absolute right-[3%] top-[4.5rem] rotate-3 border border-border-strong bg-canvas px-5 py-3">
                <span className="text-text-secondary">Meter lalu</span>
                <strong className="ml-4 font-mono text-2xl">120</strong>
              </div>
              <div data-note className="absolute bottom-4 left-[8%] -rotate-2 border border-border-strong bg-canvas px-5 py-3">
                <span className="text-text-secondary">Juni</span>
                <strong className="ml-4 font-mono text-2xl">145</strong>
              </div>
            </div>
            <p className="leading-relaxed text-text-secondary">Cocokkan nomor rumah dengan angka meter bulan lalu dan bulan ini.</p>
          </li>
          <li className="relative">
            <StepTitle number="02">Hitung pemakaian</StepTitle>
            <div data-visual className="my-5 flex h-56 flex-col justify-center">
              <div className="flex items-center justify-between font-mono text-4xl font-semibold sm:text-5xl">
                120 <span className="font-sans text-xl text-brand-active">+25 m³</span> 145
              </div>
              <div data-meter className="mb-6 mt-3 flex items-start justify-between border-t-4 border-brand" aria-hidden="true">
                {Array.from({ length: 26 }, (_, i) => (
                  <span key={i} className={i % 5 === 0 ? 'h-6 w-0.5 bg-brand' : 'h-3 w-px bg-border-control'} />
                ))}
              </div>
              <p className="text-lg font-medium leading-snug">
                25 m³ × Rp3.500 = <strong data-total className="block text-3xl font-semibold tracking-tight text-brand-active">Rp87.500</strong>
              </p>
            </div>
            <p className="leading-relaxed text-text-secondary">Kalikan selisih meter dengan tarif per m³ yang tersimpan pada tagihan.</p>
          </li>
          <li>
            <StepTitle number="03">Catat pembayaran</StepTitle>
            <div data-visual className="my-5 flex h-56 items-center">
              <div className="w-full border border-t-4 border-t-brand bg-canvas px-5 py-4">
                <div className="flex items-baseline justify-between border-b border-dashed border-border-strong pb-3">
                  <strong className="font-mono text-2xl">A-07</strong>
                  <span className="text-text-secondary">Juni 2026</span>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  Air PDAM
                  <span className="inline-flex items-center gap-2 rounded-full border border-success-border bg-success-soft px-3 py-1 font-medium text-success">
                    <span data-paid className="h-2 w-2 rounded-full bg-current" aria-hidden="true" />Lunas
                  </span>
                </div>
                <strong className="mt-1 block text-3xl font-semibold tracking-tight">Rp87.500</strong>
              </div>
            </div>
            <p className="leading-relaxed text-text-secondary">Setelah menerima uang, periksa rumah dan nominal sebelum menandai tagihan lunas.</p>
          </li>
        </ol>
      </div>
    </section>
  );
}

function StepTitle({ number, children }: { number: string; children: string }) {
  return (
    <h3 className="flex items-center gap-3 text-xl font-semibold tracking-tight">
      <span className="font-mono text-brand">{number}</span>
      {children}
      {number !== '03' && (
        <svg aria-hidden="true" className="absolute -bottom-8 left-0 h-6 w-6 rotate-90 text-brand lg:-right-9 lg:left-auto lg:top-32 lg:rotate-0" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none">
          <path d="M1 12h20m-7-7 7 7-7 7" />
        </svg>
      )}
    </h3>
  );
}
