'use client';

import Link from 'next/link';
import { ReactNode, useRef, useState } from 'react';
import { usePeriods } from '@/hooks/useBilling';
import { useBillTypes } from '@/hooks/useBillTypes';
import { useHouseholds } from '@/hooks/useHouseholds';
import { Badge } from '@/components/ui';
import { FadeIn } from '@/components/motion/FadeIn';
import { gsap, useGSAP } from '@/lib/gsap';
import { MOTION, prefersReducedMotion } from '@/lib/motion';
import { IconCheck } from './icons';

function stepCircle(done: boolean) {
  return (
    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ' +
    (done ? 'border-success-border bg-success-soft text-success' : 'border-border bg-canvas text-text-secondary')
  );
}

function StepCircle({ done, children }: { done: boolean; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef(done);

  useGSAP(
    () => {
      if (previous.current === done) return;
      previous.current = done;
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      gsap.fromTo(el, { scale: 0.7 }, { scale: 1, duration: MOTION.duration.pop, ease: MOTION.ease.out, clearProps: 'transform' });
    },
    { dependencies: [done], scope: ref }
  );

  return (
    <span ref={ref} className={stepCircle(done)} aria-hidden="true">
      {children}
    </span>
  );
}

export function GettingStarted() {
  const periods = usePeriods();
  const types = useBillTypes();
  const households = useHouseholds();
  const shouldShow = !(periods.isError || periods.data === undefined || periods.data.length > 0);
  const [rendered, setRendered] = useState(shouldShow);
  if (shouldShow && !rendered) setRendered(true);
  const panelRef = useRef<HTMLElement>(null);
  const firstRun = useRef(true);

  useGSAP(
    () => {
      const panel = panelRef.current;
      const wasFirst = firstRun.current;
      firstRun.current = false;
      if (!panel || !rendered) return;
      if (shouldShow) {
        if (!wasFirst && !prefersReducedMotion()) {
          gsap.fromTo(
            panel,
            { height: 0, opacity: 0 },
            {
              height: 'auto',
              opacity: 1,
              duration: MOTION.duration.accordion,
              ease: MOTION.ease.out,
              clearProps: 'height,opacity',
            }
          );
        }
        return;
      }
      if (prefersReducedMotion()) {
        setRendered(false);
        return;
      }
      gsap.set(panel, { height: panel.offsetHeight, overflow: 'hidden' });
      const tl = gsap.timeline({ onComplete: () => setRendered(false) });
      tl.to(panel, {
        height: 0,
        opacity: 0,
        marginBottom: -24,
        duration: MOTION.duration.accordion,
        ease: MOTION.ease.inOut,
      });
    },
    { dependencies: [shouldShow, rendered], revertOnUpdate: true, scope: panelRef }
  );

  if (!rendered) return null;

  const ratesDone = types.data?.some((type) => type.isActive && Number(type.ratePerUnit) > 0) ?? false;
  const householdsDone = households.data?.some((household) => household.status === 'Active') ?? false;
  const doneCount = (ratesDone ? 1 : 0) + (householdsDone ? 1 : 0);

  return (
    <section ref={panelRef} aria-label="Mulai dalam 3 langkah" className="rounded-xl border border-border bg-canvas p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-text-primary">Mulai dalam 3 langkah</h2>
          <p className="mt-0.5 text-sm text-text-secondary">Lengkapi langkah berikut agar tagihan pertama bisa dibuat.</p>
        </div>
        <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-xs font-medium text-text-secondary">
          {doneCount}/3 langkah
        </span>
      </div>
      <ol className="mt-4 space-y-2">
        <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface/60 px-3.5 py-3">
          <span className="flex items-center gap-3 text-sm text-text-primary">
            <StepCircle done={ratesDone}>{ratesDone ? <IconCheck className="h-3.5 w-3.5" /> : '1'}</StepCircle>
            Isi dan aktifkan tarif iuran
          </span>
          <span className="flex items-center gap-2">
            {ratesDone && (
              <FadeIn as="span" className="inline-flex">
                <Badge variant="active">Selesai</Badge>
              </FadeIn>
            )}
            <Link href="/invoices/" className="inline-flex min-h-11 items-center text-sm font-medium text-brand transition-colors hover:underline active:text-brand-active">
              Buka tarif
            </Link>
          </span>
        </li>
        <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface/60 px-3.5 py-3">
          <span className="flex items-center gap-3 text-sm text-text-primary">
            <StepCircle done={householdsDone}>
              {householdsDone ? <IconCheck className="h-3.5 w-3.5" /> : '2'}
            </StepCircle>
            Tambah warga
          </span>
          <span className="flex items-center gap-2">
            {householdsDone && (
              <FadeIn as="span" className="inline-flex">
                <Badge variant="active">Selesai</Badge>
              </FadeIn>
            )}
            <Link href="/households/" className="inline-flex min-h-11 items-center text-sm font-medium text-brand transition-colors hover:underline active:text-brand-active">
              Buka warga
            </Link>
          </span>
        </li>
        <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface/60 px-3.5 py-3">
          <span className="flex items-center gap-3 text-sm text-text-primary">
            <StepCircle done={false}>3</StepCircle>
            <span>
              Buat tagihan bulan ini
              <span className="block text-xs text-text-secondary">Pilih bulan ini, lalu gunakan tombol buat tagihan di atas.</span>
            </span>
          </span>
        </li>
      </ol>
    </section>
  );
}
