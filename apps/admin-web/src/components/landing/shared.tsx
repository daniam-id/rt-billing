'use client';

import Link from 'next/link';
import { useRegistration } from '@/hooks/useAccount';
import { isDemo } from '@/lib/axios';
import { IconHouseholds } from '@/components/icons';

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
}: {
  label: string;
  href?: string;
  variant?: 'primary' | 'secondary';
  className?: string;
}) {
  const base =
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-5 py-2.5 text-sm font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out motion-safe:active:scale-[0.98]';
  const styles =
    variant === 'primary'
      ? 'border-brand bg-brand text-white hover:bg-brand-hover active:bg-brand-active'
      : 'border-border-control bg-canvas text-text-primary hover:border-text-secondary hover:bg-surface active:bg-border';
  return (
    <Link href={href} className={`${base} ${styles} ${className}`}>
      {label}
    </Link>
  );
}

export function Actions() {
  return isDemo ? (
    <div className="space-y-2">
      <CTAButton label="Coba demo" href="/login/" />
      <p className="text-xs text-text-secondary">Data ilustrasi tersimpan di peramban ini. Gunakan data fiktif.</p>
    </div>
  ) : <RegistrationActions />;
}

function RegistrationActions() {
  const registration = useRegistration();
  const open = registration.isSuccess && registration.data.open === true;
  return (
    <div className="min-h-[76px]">
      <div className="flex items-center gap-3">
        {open ? (
          <CTAButton label="Daftar RT" href="/daftar/" />
        ) : (
          <a className="inline-flex min-h-11 w-[106px] items-center justify-center text-sm font-medium text-brand transition-colors hover:underline active:text-brand-active" href="#cara-kerja">
            Cara kerja
          </a>
        )}
        <CTAButton label="Masuk" href="/login/" variant="secondary" />
      </div>
      <p role="status" className="mt-2 text-xs text-text-secondary">
        {registration.isError ? (
          <>Status pendaftaran belum tersedia. <button disabled={registration.isFetching} className="text-brand underline transition-colors hover:text-brand-hover disabled:cursor-not-allowed disabled:opacity-60" onClick={() => registration.refetch()}>Coba lagi</button></>
        ) : registration.isSuccess && !open ? 'Pendaftaran RT sedang ditutup.' : null}
      </p>
    </div>
  );
}
