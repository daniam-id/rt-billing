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
  inverse = false,
}: {
  label: string;
  href?: string;
  variant?: 'primary' | 'secondary';
  inverse?: boolean;
}) {
  const base =
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-5 py-2.5 transition-[background-color,border-color,color,transform] duration-150 ease-out motion-safe:active:scale-[0.98]';
  const onBlue = variant === 'primary'
    ? 'border-white bg-white text-brand-active hover:bg-brand-soft'
    : 'border-transparent text-white hover:underline';
  const styles =
    variant === 'primary'
      ? 'border-brand bg-brand text-white hover:bg-brand-hover active:bg-brand-active'
      : 'border-border-control bg-canvas text-text-primary hover:border-text-secondary hover:bg-surface active:bg-border';
  return (
    <Link href={href} className={`${base} ${inverse ? `text-base font-semibold focus-visible:outline-white ${onBlue}` : `text-sm font-medium ${styles}`}`}>
      {label}
    </Link>
  );
}

export function Actions({ inverse = false }: { inverse?: boolean }) {
  return isDemo ? (
    <div className="space-y-2">
      <CTAButton inverse={inverse} label="Coba demo" href="/login/" />
      <p className={inverse ? 'text-brand-soft' : 'text-sm text-text-secondary'}>Data ilustrasi tersimpan di peramban ini. Gunakan data fiktif.</p>
    </div>
  ) : <RegistrationActions inverse={inverse} />;
}

function RegistrationActions({ inverse }: { inverse: boolean }) {
  const registration = useRegistration();
  const open = registration.isSuccess && registration.data.open === true;
  const closed = registration.isSuccess && registration.data.open === false;
  return (
    <div className={inverse ? '[&_a:focus-visible]:outline-white [&_button:focus-visible]:outline-white' : 'min-h-[76px]'}>
      <div className="flex items-center gap-3">
        {open ? (
          <>
            <CTAButton inverse={inverse} label="Daftar RT" href="/daftar/" />
            <CTAButton inverse={inverse} label="Masuk" href="/login/" variant="secondary" />
          </>
        ) : (
          <>
            <CTAButton inverse={inverse} label="Masuk" href="/login/" />
            <a className={`inline-flex min-h-11 items-center justify-center font-medium hover:underline ${inverse ? 'text-white' : 'text-sm text-brand'}`} href="#cara-kerja">
              Cara kerja
            </a>
          </>
        )}
      </div>
      <p role="status" className={inverse ? 'mt-2 min-h-6 text-sm' : 'mt-2 min-h-6 text-sm text-text-secondary'}>
        {registration.isError ? (
          <>Status pendaftaran belum bisa diperiksa. <button disabled={registration.isFetching} className="underline disabled:cursor-not-allowed" onClick={() => registration.refetch()}>Coba lagi</button></>
        ) : closed ? 'Pendaftaran RT sedang ditutup.' : null}
      </p>
    </div>
  );
}
