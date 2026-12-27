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
        scrollTrigger: { trigger, start: 'top 75%', once: true },
        defaults: { duration: MOTION.duration.reveal, ease: MOTION.ease.out, clearProps: 'transform,opacity' },
      });

      // Stacked steps enter the viewport separately on phones.
      const sequence = conditions?.desktop ? timeline(root) : null;
      const step = (selector: string) => sequence ?? timeline(root.querySelector(selector) ?? root);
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
      <div className="mx-auto max-w-[1240px] px-5 py-16 sm:px-10 lg:py-24">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-6">
          <h2 className="max-w-xl text-3xl font-semibold tracking-tight sm:text-4xl">Dari catatan lepas ke buku pembayaran.</h2>
          <p className="text-sm text-text-secondary">Rumah A-07 · Data ilustrasi</p>
        </div>
        <div className="grid gap-12 pt-10 tabular-nums lg:grid-cols-3">
          <div>
            <h3 className="font-semibold"><span className="mr-3 font-mono text-brand">01</span>Satukan catatan</h3>
            <div className="relative my-6 h-40 text-xs font-medium sm:h-32 sm:text-sm lg:text-xs xl:text-sm">
              <span data-note className="absolute left-0.5 top-0 -rotate-3 border border-brand-border bg-brand-soft px-4 py-3 text-brand-active sm:left-2 sm:top-3 sm:px-5 sm:py-4 lg:left-0 lg:top-0 lg:px-3 lg:py-2 xl:left-2 xl:top-3 xl:px-5 xl:py-4">A-07 · Air PDAM</span>
              <span data-note className="absolute left-[45%] top-14 rotate-3 border bg-canvas px-3 py-2.5 sm:left-[42%] sm:top-10 sm:px-4 sm:py-3 lg:left-1/2 lg:top-10 lg:px-3 lg:py-2 xl:left-[42%] xl:top-10 xl:px-4 xl:py-3">Meter lalu · 120</span>
              <span data-note className="absolute left-3 top-[108px] -rotate-2 border bg-canvas px-4 py-2.5 sm:left-5 sm:top-20 sm:px-5 sm:py-3 lg:left-3 lg:top-20 lg:px-3 lg:py-2 xl:left-5 xl:top-20 xl:px-5 xl:py-3">Juni · 145</span>
            </div>
            <p className="text-sm leading-6 text-text-secondary">Cocokkan nomor rumah dengan angka meter bulan lalu dan bulan ini.</p>
          </div>
          <div>
            <h3 className="font-semibold"><span className="mr-3 font-mono text-brand">02</span>Hitung pemakaian</h3>
            <div className="my-6 flex h-32 flex-col justify-center">
              <div className="flex items-center justify-between text-2xl font-medium">120 <span className="text-sm text-brand">+25 m³</span> 145</div>
              <div data-meter className="my-3 h-2 border-x-2 border-brand bg-brand-border" />
              <p className="text-sm">25 m³ × Rp3.500 = <strong data-total className="inline-block text-brand">Rp87.500</strong></p>
            </div>
            <p className="text-sm leading-6 text-text-secondary">Selisih meter dikalikan tarif per m³ yang tersimpan pada tagihan.</p>
          </div>
          <div>
            <h3 className="font-semibold"><span className="mr-3 font-mono text-brand">03</span>Catat pembayaran</h3>
            <div className="my-6 flex h-32 flex-col justify-center">
              <div className="flex justify-between border-y py-3 text-sm"><strong>A-07</strong> Air PDAM</div>
              <div className="flex items-center justify-between border-b py-3 text-xl font-semibold">Rp87.500 <span data-paid className="inline-flex items-center gap-1.5 text-sm font-medium text-success"><span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />Lunas</span></div>
            </div>
            <p className="text-sm leading-6 text-text-secondary">Setelah menerima uang, periksa rumah dan nominal sebelum menandai tagihan lunas.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
