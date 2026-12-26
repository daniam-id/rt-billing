'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuthStore } from '@/context/useAuthStore';
import { useRt } from '@/hooks/useRt';
import { Button } from './ui';
import { Modal } from './ui/Modal';
import { queryClient } from '@/lib/queryClient';
import {
  IconDashboard,
  IconHouseholds,
  IconLedger,
  IconLogOut,
  IconReceipt,
  IconSettings,
} from './icons';

const TABS = [
  { href: '/dashboard', label: 'Dashboard', Icon: IconDashboard },
  { href: '/households', label: 'Households', Icon: IconHouseholds },
  { href: '/invoices', label: 'Invoices & Rates', Icon: IconReceipt },
  { href: '/ledger', label: 'Transaction Ledger', Icon: IconLedger },
  { href: '/pengaturan', label: 'Pengaturan RT', Icon: IconSettings },
];

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

function initials(name: string): string {
  const parts = name.replace(/[^A-Za-z0-9\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0]![0]! + (parts.length > 1 ? parts[parts.length - 1]![0]! : '')).toUpperCase();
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
    const closeOnDesktop = () => {
      if (desktop.matches) onClose();
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [onClose]);

  function logout() {
    clear();
    queryClient.clear();
    router.replace('/login');
  }

  const displayName = user?.fullName ?? user?.username ?? 'User';

  const sidebarContent = (
    <aside className="flex h-full min-h-[60dvh] w-full flex-col bg-canvas">
      <div className="flex min-h-16 flex-col justify-center gap-0.5 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white" aria-hidden="true">
            <IconHouseholds className="h-4 w-4" />
          </div>
          <span className="text-[15px] font-semibold tracking-tight text-text-primary">RT-Billing</span>
        </div>
        {rt.data && <span className="truncate pl-[42px] text-xs text-text-secondary">{rt.data.name}</span>}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Primary">
        <ul className="space-y-1">
          {TABS.map(({ href, label, Icon }) => {
            const active = href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={
                    'group flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ' +
                    (active
                      ? 'bg-brand-soft font-semibold text-brand'
                      : 'text-text-secondary hover:bg-surface hover:text-text-primary')
                  }
                >
                  <Icon
                    className={
                      'h-[18px] w-[18px] shrink-0 ' +
                      (active ? 'text-brand' : 'text-text-muted group-hover:text-text-secondary')
                    }
                  />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-border px-3 py-3">
        <div className="flex items-center gap-2.5 px-1 pb-2.5">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand"
            aria-hidden="true"
          >
            {initials(displayName)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-text-primary">{displayName}</p>
            <p className="truncate text-xs text-text-secondary">{user?.role ?? ''}</p>
          </div>
        </div>
        <Button
          variant="ghost"
          onClick={logout}
          className="w-full !justify-start px-2.5 text-xs text-text-secondary"
        >
          <IconLogOut className="h-4 w-4" />
          Logout
        </Button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden w-64 shrink-0 border-r border-border md:flex">{sidebarContent}</div>
      <Modal open={mobileOpen} onClose={onClose} title="Navigation" variant="drawer">
        {sidebarContent}
      </Modal>
    </>
  );
}
