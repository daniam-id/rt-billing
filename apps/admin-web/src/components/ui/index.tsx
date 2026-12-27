'use client';

import { clsx } from 'clsx';
import {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TdHTMLAttributes,
  ThHTMLAttributes,
} from 'react';
import { IconAlertCircle, IconAlertTriangle, IconCheckCircle, IconInfo, IconLoader } from '@/components/icons';
import { FadeIn } from '@/components/motion/FadeIn';

export function Button({
  className,
  variant = 'primary',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'danger-solid';
}) {
  const base =
    'inline-flex min-h-11 lg:min-h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-3.5 py-2 text-sm font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out select-none disabled:cursor-not-allowed disabled:opacity-50 motion-safe:enabled:active:scale-[0.98]';
  const variants = {
    primary: 'border-brand bg-brand text-white hover:bg-brand-hover active:bg-brand-active',
    secondary: 'border-border-control bg-canvas text-text-primary hover:border-text-secondary hover:bg-surface active:bg-border',
    danger: 'border-border-control bg-canvas text-danger hover:border-danger hover:bg-danger-soft active:bg-danger-border',
    ghost: 'border-transparent bg-transparent text-text-secondary hover:bg-surface hover:text-text-primary active:bg-border',
    'danger-solid': 'border-danger bg-danger text-white hover:bg-danger-hover active:bg-danger-active',
  };
  return <button className={clsx(base, variants[variant], className)} {...props} />;
}

const fieldBase =
  'w-full min-h-11 lg:min-h-9 rounded-lg border border-border-control bg-canvas px-3 py-2 text-[16px] lg:text-sm text-text-primary transition-[border-color,background-color] duration-150 ease-out placeholder:text-text-muted hover:border-text-secondary focus:border-brand disabled:cursor-not-allowed disabled:border-border disabled:bg-surface disabled:text-text-muted aria-[invalid=true]:border-danger aria-[invalid=true]:focus:border-danger';

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={clsx(fieldBase, props.className)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return <select {...props} className={clsx(fieldBase, 'select-chevron cursor-pointer pr-9', props.className)} />;
}

export type BadgeVariant = 'paid' | 'pending' | 'overdue' | 'active' | 'vacant' | 'neutral';
export function Badge({
  children,
  variant = 'neutral',
  className,
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  const styles: Record<BadgeVariant, string> = {
    paid: 'border-success-border bg-success-soft text-success',
    pending: 'border-warning-border bg-warning-soft text-warning',
    overdue: 'border-danger-border bg-danger-soft text-danger',
    active: 'border-success-border bg-success-soft text-success',
    vacant: 'border-border bg-surface text-text-secondary',
    neutral: 'border-border bg-surface text-text-secondary',
  };
  const showDot = variant !== 'neutral';
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 whitespace-nowrap border px-2 py-0.5 text-xs font-medium sm:px-2.5',
        variant === 'neutral' ? 'rounded-md' : 'rounded-full',
        styles[variant],
        className
      )}
    >
      {showDot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function Th({ children, className, ...props }: ThHTMLAttributes<HTMLTableHeaderCellElement>) {
  return (
    <th
      scope="col"
      {...props}
      className={clsx(
        'whitespace-nowrap border-b border-border bg-surface px-2 py-2.5 text-left text-xs font-semibold text-text-secondary sm:px-4 xl:px-3',
        className
      )}
    >
      {children}
    </th>
  );
}

export function Td({ children, className, ...props }: TdHTMLAttributes<HTMLTableDataCellElement>) {
  return (
    <td {...props} className={clsx('border-b border-border px-2 py-3 align-middle text-text-primary sm:px-4 xl:px-3', className)}>
      {children}
    </td>
  );
}

export function EmptyState({
  title,
  hint,
  icon,
  action,
  className,
}: {
  title: string;
  hint?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <FadeIn className={clsx('flex flex-col items-center justify-center px-4 py-12 text-center', className)}>
      {icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-text-muted">
          {icon}
        </div>
      )}
      <p className="text-sm font-semibold text-text-primary">{title}</p>
      {hint && <p className="mt-1 max-w-sm text-sm text-text-secondary">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </FadeIn>
  );
}

export type AlertTone = 'error' | 'success' | 'info' | 'warning';

const alertStyles: Record<AlertTone, { box: string; text: string; Icon: typeof IconInfo }> = {
  error: { box: 'border-danger-border bg-danger-soft text-danger', text: 'text-danger', Icon: IconAlertCircle },
  success: { box: 'border-success-border bg-success-soft text-success', text: 'text-success', Icon: IconCheckCircle },
  info: { box: 'border-brand-border bg-brand-soft text-brand-hover', text: 'text-brand-hover', Icon: IconInfo },
  warning: { box: 'border-warning-border bg-warning-soft text-warning', text: 'text-warning', Icon: IconAlertTriangle },
};

export function Alert({
  tone = 'info',
  children,
  className,
  role,
  inline = false,
}: {
  tone?: AlertTone;
  children: ReactNode;
  className?: string;
  role?: 'alert' | 'status';
  inline?: boolean;
}) {
  const style = alertStyles[tone];
  const Icon = style.Icon;
  return (
    <FadeIn
      role={role ?? (tone === 'error' || tone === 'warning' ? 'alert' : 'status')}
      className={clsx(
        'flex items-start gap-2.5 text-sm',
        inline ? style.text : clsx('rounded-lg border px-3.5 py-3', style.box),
        className
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </FadeIn>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <IconLoader className={clsx('h-4 w-4 motion-safe:animate-spin', className)} />;
}

export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={clsx('flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-text-primary">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-text-secondary">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
