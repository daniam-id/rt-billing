'use client';

import type { ReactNode } from 'react';
import { DashboardKPI } from '@/hooks/useBilling';
import { formatIDR } from '@/lib/billing';
import { IconAlertTriangle, IconCheckCircle, IconPercent, IconReceipt } from './icons';

function formatPct(n: number): string {
  return `${(n * 100).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

interface KpiCardProps {
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'positive' | 'negative';
  icon: ReactNode;
  iconClass: string;
  children?: ReactNode;
}

function KpiCard({ label, value, hint, tone = 'default', icon, iconClass, children }: KpiCardProps) {
  const valueClass =
    tone === 'positive' ? 'text-success' : tone === 'negative' ? 'text-danger' : 'text-text-primary';
  return (
    <div className="min-w-0 rounded-xl border border-border bg-canvas p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-text-secondary">{label}</p>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconClass}`} aria-hidden="true">
          {icon}
        </span>
      </div>
      <p className={`mt-3 break-words text-2xl font-semibold tracking-tight tabular-nums ${valueClass}`}>
        {value}
      </p>
      {children}
      {hint && <p className="mt-1.5 text-xs text-text-muted">{hint}</p>}
    </div>
  );
}

export function KPIGrid({ kpi }: { kpi: DashboardKPI }) {
  const ratePct = Math.min(100, Math.max(0, kpi.collectionRate * 100));
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4">
      <KpiCard
        label="Total Billed"
        value={formatIDR(kpi.totalBilled)}
        hint={`${kpi.totalCount} records`}
        icon={<IconReceipt className="h-4 w-4" />}
        iconClass="bg-brand-soft text-brand"
      />
      <KpiCard
        label="Collected"
        value={formatIDR(kpi.totalCollected)}
        tone="positive"
        hint={`${kpi.paidCount} paid`}
        icon={<IconCheckCircle className="h-4 w-4" />}
        iconClass="bg-success-soft text-success"
      />
      <KpiCard
        label="Arrears"
        value={formatIDR(kpi.totalArrears)}
        tone="negative"
        hint={`${kpi.overdueCount} overdue · Pending excluded`}
        icon={<IconAlertTriangle className="h-4 w-4" />}
        iconClass="bg-danger-soft text-danger"
      />
      <KpiCard
        label="Collection Rate"
        value={formatPct(kpi.collectionRate)}
        hint={`Period ${kpi.period}`}
        icon={<IconPercent className="h-4 w-4" />}
        iconClass="bg-surface text-text-secondary"
      >
        <div
          className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-label="Collection rate"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(ratePct)}
        >
          <div className="h-full rounded-full bg-brand" style={{ width: `${ratePct}%` }} />
        </div>
      </KpiCard>
    </div>
  );
}

export function KPISkeleton() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 xl:gap-4" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="min-w-0 rounded-xl border border-border bg-canvas p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="h-3 w-20 rounded bg-slate-200 motion-safe:animate-pulse" />
            <div className="h-8 w-8 rounded-lg bg-slate-100 motion-safe:animate-pulse" />
          </div>
          <div className="mt-4 h-6 w-28 rounded bg-slate-200 motion-safe:animate-pulse" />
          <div className="mt-2 h-3 w-16 rounded bg-slate-100 motion-safe:animate-pulse" />
        </div>
      ))}
    </div>
  );
}
