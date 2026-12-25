'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuthStore } from '@/context/useAuthStore';
import { useRt } from '@/hooks/useRt';
import { Button } from './ui';
import { Modal } from './ui/Modal';
import { queryClient } from '@/lib/queryClient';

const TABS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/households', label: 'Households' },
  { href: '/invoices', label: 'Invoices & Rates' },
  { href: '/ledger', label: 'Transaction Ledger' },
  { href: '/pengaturan', label: 'Pengaturan RT' },
];

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ mobileOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const clear = useAuthStore((s) => s.clear);
  const rt = useRt(Boolean(user));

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
    <aside className="h-full min-h-[60dvh] w-64 max-w-full flex flex-col bg-canvas border-r border-border">
      <div className="min-h-14 flex flex-col justify-center gap-0.5 px-4 py-2 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-brand rounded-sm" aria-hidden />
          <span className="text-sm font-semibold text-text-primary">RT-Billing</span>
        </div>
        {rt.data && <span className="text-xs text-text-secondary truncate pl-8">{rt.data.name}</span>}
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3" aria-label="Primary">
        <ul className="space-y-0.5">
          {TABS.map((t) => {
            const active = t.href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(t.href);
            return (
              <li key={t.href}>
                <Link
                  href={t.href}
                  aria-current={active ? 'page' : undefined}
                  className={
                    'relative flex min-h-11 items-center px-3 py-2 text-sm font-medium rounded-md transition-colors ' +
                    (active
                      ? 'bg-blue-50 text-text-primary font-semibold'
                      : 'text-text-secondary hover:text-text-primary hover:bg-surface')
                  }
                >
                  {t.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-border px-3 py-3 flex items-center justify-between gap-2">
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

      <Modal open={mobileOpen} onClose={onClose} title="Navigation" panelClassName="md:hidden h-dvh max-h-dvh ml-auto mr-0 my-0 w-72 rounded-none">{sidebarContent}</Modal>
    </>
  );
}
