'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { IconArrowRight, IconCheck, IconHouseholds } from '@/components/icons';

export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white" aria-hidden="true">
        <IconHouseholds className="h-4 w-4" />
      </span>
      <span className="text-[15px] font-semibold tracking-tight text-text-primary">RT-Billing</span>
    </span>
  );
}

export function CTAButton({
  label,
  href = '/login',
  variant = 'primary',
  className = '',
  icon = true,
}: {
  label: string;
  href?: string;
  variant?: 'primary' | 'secondary';
  className?: string;
  icon?: boolean;
}) {
  const base =
    'group inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-5 py-2.5 text-sm font-medium transition-colors duration-150';
  const styles =
    variant === 'primary'
      ? 'border-brand bg-brand text-white hover:bg-brand-hover active:bg-brand-active'
      : 'border-border bg-canvas text-text-primary hover:border-border-strong hover:bg-surface';
  return (
    <Link href={href} className={`${base} ${styles} ${className}`}>
      {label}
      {icon && (
        <IconArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0" />
      )}
    </Link>
  );
}

export function SectionHeading({
  title,
  subtitle,
  align = 'left',
}: {
  title: string;
  subtitle?: string;
  align?: 'center' | 'left';
}) {
  return (
    <div className={align === 'center' ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      <h2 className="break-words text-balance text-3xl font-semibold tracking-tight text-text-primary md:text-4xl">{title}</h2>
      {subtitle && <p className="mt-3 text-pretty text-base leading-relaxed text-text-secondary">{subtitle}</p>}
    </div>
  );
}

export function CheckItem({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 text-sm text-text-secondary">
      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-success-soft text-success">
        <IconCheck className="h-2.5 w-2.5" />
      </span>
      {children}
    </li>
  );
}
