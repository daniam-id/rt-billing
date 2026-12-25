'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

export function PublicCard({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <main className="min-h-screen flex items-center justify-center bg-surface p-4">
      <div className="w-full max-w-sm bg-canvas border border-border rounded-md p-6">
        <h1 className={description ? 'text-lg font-semibold text-text-primary mb-1' : 'text-lg font-semibold text-text-primary mb-6'}>
          {title}
        </h1>
        {description && <p className="text-sm text-text-secondary mb-6">{description}</p>}
        {children}
      </div>
    </main>
  );
}

export function DemoNotice() {
  return (
    <>
      <p className="text-sm text-text-secondary mb-4">
        Mode demo berjalan tanpa server. Akun tidak dibuat dan email tidak dikirim.
      </p>
      <Link
        href="/login/"
        className="inline-flex min-h-11 md:min-h-9 w-full items-center justify-center text-sm font-medium px-3 py-1.5 rounded-md border bg-brand hover:bg-brand-hover text-white border-brand transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        Coba demo
      </Link>
    </>
  );
}
