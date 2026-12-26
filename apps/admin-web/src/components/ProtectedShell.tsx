'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useHydratedAuth } from '@/context/useAuthStore';
import { Sidebar } from './Sidebar';
import { PageTransition } from './motion/PageTransition';
import { Spinner } from './ui';
import { IconHouseholds, IconMenu } from './icons';

const PAGE_TITLES: [string, string][] = [
  ['/dashboard', 'Dashboard'],
  ['/households', 'Households'],
  ['/invoices', 'Invoices & Rates'],
  ['/ledger', 'Transaction Ledger'],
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

  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [pathname]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 bg-surface text-sm text-text-secondary">
        <Spinner />
        Loading session…
      </div>
    );
  }
  if (!token) return null;

  return (
    <div className="flex h-dvh overflow-hidden bg-canvas text-text-primary">
      <a
        href="#admin-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:border focus:border-border focus:bg-canvas focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-text-primary"
      >
        Skip to content
      </a>
      <Sidebar mobileOpen={mobileOpen} onClose={closeMenu} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2.5 border-b border-border bg-canvas px-4 md:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            aria-expanded={mobileOpen}
            aria-haspopup="dialog"
            className="-ml-2 inline-flex h-11 w-11 items-center justify-center rounded-lg text-text-secondary transition-[background-color,color,transform] duration-150 ease-out hover:bg-surface hover:text-text-primary motion-safe:active:scale-[0.98]"
          >
            <IconMenu className="h-5 w-5" />
          </button>
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-brand text-white" aria-hidden="true">
            <IconHouseholds className="h-3.5 w-3.5" />
          </div>
          <span className="text-sm font-semibold text-text-primary">RT-Billing</span>
          {pageTitle && (
            <>
              <span className="text-text-muted" aria-hidden="true">
                /
              </span>
              <span className="truncate text-sm text-text-secondary">{pageTitle}</span>
            </>
          )}
        </header>

        <main id="admin-content" ref={mainRef} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <PageTransition>{children}</PageTransition>
          </div>
        </main>
      </div>
    </div>
  );
}
