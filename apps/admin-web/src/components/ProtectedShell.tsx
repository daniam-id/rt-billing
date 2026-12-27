'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useHydratedAuth } from '@/context/useAuthStore';
import { isDemo } from '@/lib/axios';
import { resetAdminScroll, setAdminScroller } from '@/lib/smoothScroll';
import { Sidebar } from './Sidebar';
import { PageTransition } from './motion/PageTransition';
import { Spinner } from './ui';
import { IconHouseholds, IconMenu } from './icons';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const PAGE_TITLES: [string, string][] = [
  ['/dashboard', 'Dashboard'],
  ['/households', 'Warga'],
  ['/invoices', 'Jenis iuran dan tarif'],
  ['/ledger', 'Buku pembayaran'],
  ['/pengaturan', 'Pengaturan RT'],
];

export function ProtectedShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { ready, token } = useHydratedAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMenu = useCallback(() => setMobileOpen(false), []);
  const mainRef = useRef<HTMLElement>(null);
  const pageTitle = PAGE_TITLES.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? '';

  useEffect(() => {
    if (ready && !token) router.replace('/login');
  }, [ready, token, router]);

  useIsomorphicLayoutEffect(() => {
    if (!ready || !token) return;
    const main = mainRef.current;
    if (!main) return;
    setAdminScroller(main);
    return () => setAdminScroller(null);
  }, [ready, token]);

  useIsomorphicLayoutEffect(() => {
    if (!ready || !token) return;
    resetAdminScroll();
  }, [pathname, ready, token]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 bg-surface text-sm text-text-secondary">
        <Spinner />
        Memuat sesi…
      </div>
    );
  }
  if (!token) return null;

  return (
    <div className="fixed inset-0 flex h-dvh overflow-hidden bg-canvas text-text-primary">
      <a
        href="#admin-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:border focus:border-border focus:bg-canvas focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-text-primary"
      >
        Lewati ke konten
      </a>
      <Sidebar mobileOpen={mobileOpen} onClose={closeMenu} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2.5 border-b border-border bg-canvas px-4 md:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Buka menu"
            aria-expanded={mobileOpen}
            aria-haspopup="dialog"
            className="-ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-[background-color,color,transform] duration-150 ease-out hover:bg-surface hover:text-text-primary motion-safe:active:scale-[0.98]"
          >
            <IconMenu className="h-5 w-5" />
          </button>
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-brand text-white" aria-hidden="true">
            <IconHouseholds className="h-3.5 w-3.5" />
          </div>
          <span className="shrink-0 text-sm font-semibold text-text-primary">RT-Billing</span>
          {pageTitle && (
            <>
              <span className="shrink-0 text-text-muted" aria-hidden="true">
                /
              </span>
              <span className="min-w-0 truncate text-sm text-text-secondary">{pageTitle}</span>
            </>
          )}
        </header>

        <main id="admin-content" ref={mainRef} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {isDemo && (
              <p className="mb-4 border-b pb-3 text-sm font-medium text-brand">
                Demo · Data ilustrasi tersimpan di peramban ini. Gunakan data fiktif.
              </p>
            )}
            <PageTransition>{children}</PageTransition>
          </div>
        </main>
      </div>
    </div>
  );
}
