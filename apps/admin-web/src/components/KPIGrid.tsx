'use client';

import { useRef } from 'react';
import { DashboardKPI } from '@/hooks/useBilling';
import { formatIDR } from '@/lib/billing';
import { AnimatedNumber } from './motion/AnimatedNumber';
import { gsap, useGSAP } from '@/lib/gsap';
import { MOTION, prefersReducedMotion } from '@/lib/motion';
import { IconAlertTriangle } from './icons';

function formatPct(n: number): string {
  return `${(n * 100).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

function formatMoney(n: number): string {
  return formatIDR(Math.round(n * 100) / 100);
}

export function KPIGrid({ kpi }: { kpi: DashboardKPI }) {
  const ratePct = Math.min(100, Math.max(0, kpi.collectionRate * 100));
  const barRef = useRef<HTMLDivElement>(null);
  const previousPct = useRef<number | null>(null);

  useGSAP(
    () => {
      const bar = barRef.current;
      if (!bar) return;
      const previous = previousPct.current;
      previousPct.current = ratePct;
      if (prefersReducedMotion() || ratePct <= 0) {
        gsap.set(bar, { clearProps: 'transform' });
        return;
      }
      const from = previous === null ? 0 : Math.max(0, previous / ratePct);
      gsap.fromTo(
        bar,
        { scaleX: from },
        {
          scaleX: 1,
          duration: previous === null ? MOTION.duration.count : MOTION.duration.barUpdate,
          ease: MOTION.ease.out,
          clearProps: 'transform',
        }
      );
    },
    { dependencies: [ratePct], revertOnUpdate: true, scope: barRef }
  );

  return (
    <section aria-label="Ringkasan pembayaran" className="overflow-hidden rounded-xl border border-border bg-canvas">
      <div className="grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="flex flex-col justify-center p-5 sm:p-6">
          <p className="text-xs font-medium text-text-secondary">Terkumpul</p>
          <p className="mt-2 break-words text-3xl font-semibold tracking-tight tabular-nums text-success sm:text-4xl">
            <AnimatedNumber value={kpi.totalCollected} format={formatMoney} />
          </p>
          <div
            className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-border"
            role="progressbar"
            aria-label="Persentase terkumpul"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(ratePct)}
          >
            <div ref={barRef} className="h-full origin-left rounded-full bg-brand" style={{ width: `${ratePct}%` }} />
          </div>
          <p className="mt-2 text-xs text-text-secondary">
            {kpi.paidCount} lunas dari {kpi.totalCount} tagihan
          </p>
        </div>

        <div className="grid border-t border-border lg:border-l lg:border-t-0">
          <div className="flex items-baseline justify-between gap-4 border-b border-border px-5 py-3.5 sm:px-6">
            <div className="min-w-0">
              <p className="text-xs font-medium text-text-secondary">Total tagihan</p>
              <p className="mt-0.5 break-words text-base font-semibold tabular-nums text-text-primary">
                <AnimatedNumber value={kpi.totalBilled} format={formatMoney} />
              </p>
            </div>
            <p className="shrink-0 text-right text-xs text-text-muted">Periode {kpi.period}</p>
          </div>
          <div className="flex items-baseline justify-between gap-4 border-b border-border px-5 py-3.5 sm:px-6">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-xs font-medium text-text-secondary">
                {kpi.overdueCount > 0 && <IconAlertTriangle className="h-3.5 w-3.5 text-danger" />}
                Tunggakan
              </p>
              <p className="mt-0.5 break-words text-base font-semibold tabular-nums text-danger">
                <AnimatedNumber value={kpi.totalArrears} format={formatMoney} />
              </p>
            </div>
            <p className="shrink-0 text-right text-xs text-text-muted">{kpi.overdueCount} tertunggak</p>
          </div>
          <div className="flex items-baseline justify-between gap-4 px-5 py-3.5 sm:px-6">
            <div className="min-w-0">
              <p className="text-xs font-medium text-text-secondary">Persentase terkumpul</p>
              <p className="mt-0.5 text-base font-semibold tabular-nums text-text-primary">
                <AnimatedNumber value={kpi.collectionRate} format={formatPct} />
              </p>
            </div>
            <p className="shrink-0 text-right text-xs text-text-muted">Dari total tagihan</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function KPISkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-canvas" aria-hidden="true">
      <div className="grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="p-5 sm:p-6">
          <div className="h-3 w-16 rounded bg-border motion-safe:animate-pulse" />
          <div className="mt-3.5 h-10 w-44 rounded bg-border motion-safe:animate-pulse" />
          <div className="mt-4 h-1.5 w-full rounded-full bg-border/60 motion-safe:animate-pulse" />
          <div className="mt-2 h-3 w-28 rounded bg-border/60 motion-safe:animate-pulse" />
        </div>
        <div className="grid border-t border-border lg:border-l lg:border-t-0">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center justify-between gap-4 border-b border-border px-5 py-4 last:border-b-0 sm:px-6">
              <div>
                <div className="h-3 w-20 rounded bg-border motion-safe:animate-pulse" />
                <div className="mt-2.5 h-4 w-24 rounded bg-border/60 motion-safe:animate-pulse" />
              </div>
              <div className="h-3 w-16 rounded bg-border/60 motion-safe:animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
