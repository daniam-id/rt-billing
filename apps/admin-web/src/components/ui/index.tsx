'use client';

import { clsx } from 'clsx';
import { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, ThHTMLAttributes, TdHTMLAttributes } from 'react';

export function Button({ className, variant = 'primary', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' | 'ghost' }) {
  const base = 'inline-flex min-h-11 md:min-h-9 items-center justify-center gap-2 text-sm font-medium px-3 py-2 rounded-md border transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50 disabled:cursor-not-allowed';
  const variants = {
    primary: 'bg-brand hover:bg-brand-hover text-white border-brand',
    secondary: 'bg-canvas text-text-primary border-border hover:bg-surface',
    danger: 'bg-canvas text-red-700 border-border hover:bg-red-50',
    ghost: 'bg-transparent text-text-secondary border-transparent hover:bg-surface',
  };
  return <button className={clsx(base, variants[variant], className)} {...props} />;
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={clsx(
        'w-full min-h-11 md:min-h-9 px-3 py-2 text-[16px] md:text-sm border border-slate-300 rounded-md bg-canvas text-text-primary placeholder:text-slate-500 focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-brand focus:border-brand disabled:bg-surface disabled:text-text-secondary disabled:cursor-not-allowed aria-[invalid=true]:border-red-500',
        props.className
      )}
    />
  );
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <select
      {...props}
      className={clsx(
        'w-full min-h-11 md:min-h-9 px-3 py-2 text-[16px] md:text-sm border border-slate-300 rounded-md bg-canvas text-text-primary focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-brand focus:border-brand disabled:bg-surface disabled:cursor-not-allowed',
        props.className
      )}
    />
  );
}

export type BadgeVariant = 'paid' | 'pending' | 'overdue' | 'active' | 'vacant' | 'neutral';
export function Badge({ children, variant = 'neutral' }: { children: ReactNode; variant?: BadgeVariant }) {
  const styles: Record<BadgeVariant, string> = {
    paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    pending: 'bg-amber-50 text-amber-800 border-amber-200',
    overdue: 'bg-red-50 text-red-700 border-red-200',
    active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    vacant: 'bg-slate-50 text-slate-600 border-slate-200',
    neutral: 'bg-slate-50 text-slate-600 border-slate-200',
  };
  return (
    <span className={clsx('inline-flex items-center px-2 py-0.5 text-xs font-medium border rounded-md', styles[variant])}>
      {children}
    </span>
  );
}

export function Th({ children, className, ...props }: ThHTMLAttributes<HTMLTableHeaderCellElement>) {
  return (
    <th
      scope="col"
      {...props}
      className={clsx('text-left text-xs font-semibold text-text-secondary px-4 py-3 border-b border-border bg-surface whitespace-nowrap', className)}
    >
      {children}
    </th>
  );
}

export function Td({ children, className, ...props }: TdHTMLAttributes<HTMLTableDataCellElement>) {
  return (
    <td {...props} className={clsx('px-4 py-3 border-b border-border text-text-primary align-top', className)}>
      {children}
    </td>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
      <p className="text-sm font-medium text-text-primary">{title}</p>
      {hint && <p className="text-sm text-text-secondary mt-1">{hint}</p>}
    </div>
  );
}
