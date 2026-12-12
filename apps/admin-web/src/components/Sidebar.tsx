'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuthStore } from '@/context/useAuthStore';
import { Button } from './ui';
import { Modal } from './ui/Modal';
import { queryClient } from '@/lib/queryClient';

const TABS = [
  { href: '/dashboard', label: 'Dashboard', icon: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z' },
  { href: '/households', label: 'Households', icon: 'm3 10 9-7 9 7M5 9v12h14V9M9 21v-8h6v8' },
  { href: '/invoices', label: 'Invoices & Rates', icon: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3ZM9 8h6M9 12h6' },
  { href: '/ledger', label: 'Transaction Ledger', icon: 'M4 4h16v17H4zM8 4V2M16 4V2M8 9h8M8 13h8M8 17h5' },
];

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const currentPath = pathname.replace(/\/+$/, '') || '/';
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const clear = useAuthStore((s) => s.clear);

  useEffect(() => {
    onClose();
  }, [pathname, onClose]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)');
    const closeOnDesktop = () => { if (desktop.matches) onClose(); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [onClose]);

  function logout() {
    clear();
    queryClient.clear();
    router.replace('/login');
  }

  const sidebarContent = (
    <aside className="h-full min-h-0 w-full md:w-60 flex flex-col bg-surface border-r border-border">
      <div className="flex shrink-0 items-center gap-3 px-5 py-6 border-b border-border">
        <svg className="h-8 w-8 shrink-0 text-brand" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="m4 14 12-9 12 9M7 12v15h18V12M13 27v-9h6v9" /></svg>
        <span className="text-base font-semibold tracking-tight text-text-primary">RT-Billing</span>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-5" aria-label="Primary">
        <ul className="space-y-1">
          {TABS.map((t) => {
            const active = currentPath === t.href || (t.href !== '/dashboard' && currentPath.startsWith(`${t.href}/`));
            return (
              <li key={t.href}>
                <Link
                  href={t.href}
                  aria-current={active ? 'page' : undefined}
                  className={
                    'relative flex min-h-11 items-center gap-3 px-3 py-2 text-sm font-medium rounded-md border transition-colors motion-reduce:transition-none ' +
                    (active
                      ? 'bg-blue-50 border-blue-200 text-blue-800 font-semibold'
                      : 'border-transparent text-text-secondary hover:text-text-primary hover:bg-canvas')
                  }
                >
                  <svg className="h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={t.icon} /></svg>
                  {t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="shrink-0 border-t border-border px-4 py-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-text-primary truncate">
            {user?.fullName ?? user?.username ?? 'User'}
          </p>
          <p className="text-xs text-text-secondary truncate">{user?.role ?? ''}</p>
        </div>
        <Button variant="secondary" onClick={logout} className="text-xs px-2 py-1">
          Logout
        </Button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden md:flex shrink-0">{sidebarContent}</div>

      <Modal open={mobileOpen} onClose={onClose} title="Navigation" panelClassName="md:hidden !m-0 h-dvh !max-h-dvh rounded-none" contentClassName="h-full flex flex-col" bodyClassName="min-h-0 flex-1 p-0">{sidebarContent}</Modal>
    </>
  );
}
