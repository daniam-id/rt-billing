'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Alert } from './ui';
import { IconHouseholds } from './icons';
import { PageTransition } from './motion/PageTransition';

export function PublicCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 py-10">
      <PageTransition className="w-full max-w-[420px]">
        <header>
          <Link
            href="/"
            prefetch={false}
            className="mb-6 flex min-h-11 items-center justify-center gap-2.5 rounded-lg py-1 text-text-primary transition-colors hover:text-brand active:text-brand-active"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-white" aria-hidden="true">
              <IconHouseholds className="h-[18px] w-[18px]" />
            </span>
            <span className="text-base font-semibold tracking-tight">RT-Billing</span>
          </Link>
        </header>
        <main>
          <div className="rounded-xl border border-border bg-canvas p-6 sm:p-8">
            <h1 className="text-2xl font-semibold tracking-tight text-text-primary">{title}</h1>
            {description && <p className="mt-1.5 text-sm text-text-secondary">{description}</p>}
            <div className="mt-6">{children}</div>
          </div>
        </main>
        <footer>
          <p className="mt-6 text-center text-xs text-text-muted">Administrasi iuran warga RT/RW</p>
        </footer>
      </PageTransition>
    </div>
  );
}

export function DemoNotice() {
  return (
    <>
      <Alert tone="info" inline className="mb-4">
        Mode demo berjalan tanpa server. Akun tidak dibuat dan email tidak dikirim.
      </Alert>
      <Link
        href="/login/"
        className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-brand bg-brand px-3.5 py-2 text-sm font-medium text-white transition-[background-color,border-color,color,transform] duration-150 ease-out hover:bg-brand-hover active:bg-brand-active motion-safe:active:scale-[0.98]"
      >
        Coba demo
      </Link>
    </>
  );
}
