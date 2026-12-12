'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useHydratedAuth } from '@/context/useAuthStore';
import { Sidebar } from './Sidebar';

export function ProtectedShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { ready, token } = useHydratedAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMenu = useCallback(() => setMobileOpen(false), []);

  useEffect(() => {
    if (ready && !token) router.replace('/login');
  }, [ready, token, router]);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-text-muted">
        Loading session…
      </div>
    );
  }
  if (!token) return null;

  return (
    <div className="h-dvh bg-canvas flex overflow-hidden selection:bg-blue-100 selection:text-blue-900 [&_input]:caret-brand [&_.text-text-muted]:text-slate-500 [&_.text-xs]:text-[14px] md:[&_.text-xs]:text-xs [&_:focus-visible]:outline [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-brand">
      <a href="#admin-content" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-canvas focus:px-4 focus:py-3 focus:text-brand">Skip to content</a>
      <Sidebar mobileOpen={mobileOpen} onClose={closeMenu} />

      <main id="admin-content" tabIndex={-1} className="min-w-0 flex-1 h-dvh overflow-y-auto">
        <div className="md:hidden sticky top-0 z-30 flex items-center gap-2 h-14 px-4 bg-canvas border-b border-border">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            aria-expanded={mobileOpen}
            className="text-text-secondary hover:text-text-primary p-3 -ml-3"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M3 5h14M3 10h14M3 15h14" />
            </svg>
          </button>
          <span className="text-sm font-semibold text-text-primary">RT-Billing</span>
        </div>

        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 md:py-8 lg:px-8">{children}</div>
      </main>
    </div>
  );
}
