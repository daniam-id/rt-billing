'use client';

import { DashboardKPI } from '@/hooks/useBilling';
import { formatIDR } from '@/lib/billing';

function formatPct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}

interface KpiCardProps {
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'positive' | 'negative';
}

function KpiCard({ label, value, hint, tone = 'default' }: KpiCardProps) {
  const valueClass =
    tone === 'positive' ? 'text-emerald-700' : tone === 'negative' ? 'text-red-700' : 'text-text-primary';
  return (
    <div className="min-w-0 px-3 py-3 sm:px-5 sm:py-5">
      <dt className="text-sm font-medium text-text-secondary">{label}</dt>
      <dd className={`text-xl sm:text-2xl font-semibold tracking-tight tabular-nums break-words mt-1 sm:mt-2 ${valueClass}`}>{value}</dd>
      {hint && <dd className="text-xs text-text-secondary mt-1 sm:mt-2">{hint}</dd>}
    </div>
  );
}

export function KPIGrid({ kpi }: { kpi: DashboardKPI }) {
  return (
    <dl className="grid grid-cols-2 border border-border rounded-md bg-surface [&>div]:border-border [&>div:nth-child(even)]:border-l [&>div:nth-child(n+3)]:border-t lg:grid-cols-4 lg:[&>div+div]:border-l lg:[&>div:nth-child(n+3)]:border-t-0">
      <KpiCard label="Total Billed" value={formatIDR(kpi.totalBilled)} hint={`${kpi.totalCount} records`} />
      <KpiCard label="Collected" value={formatIDR(kpi.totalCollected)} tone="positive" hint={`${kpi.paidCount} paid`} />
      <KpiCard label="Arrears" value={formatIDR(kpi.totalArrears)} tone="negative" hint={`${kpi.overdueCount} overdue · Pending excluded`} />
      <KpiCard label="Collection Rate" value={formatPct(kpi.collectionRate)} hint={`Period ${kpi.period}`} />
    </dl>
  );
}
