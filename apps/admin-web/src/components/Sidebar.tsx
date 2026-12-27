'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useAuthStore } from '@/context/useAuthStore';
import { useRt } from '@/hooks/useRt';
import { Button } from './ui';
import { Modal } from './ui/Modal';
import { queryClient } from '@/lib/queryClient';
import { gsap, useGSAP } from '@/lib/gsap';
import { MOTION, prefersReducedMotion } from '@/lib/motion';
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
  { href: '/households', label: 'Warga', Icon: IconHouseholds },
  { href: '/invoices', label: 'Jenis iuran dan tarif', Icon: IconReceipt },
  { href: '/ledger', label: 'Buku pembayaran', Icon: IconLedger },
  { href: '/pengaturan', label: 'Pengaturan RT', Icon: IconSettings },
];

const BAR_HEIGHT = 20;

interface SidebarProps {
  mobileOpen: boolean;
  onClose: () => void;
}

function initials(name: string): string {
  const parts = name.replace(/[^A-Za-z0-9\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0]![0]! + (parts.length > 1 ? parts[parts.length - 1]![0]! : '')).toUpperCase();
}

function SidebarNav({ pathname }: { pathname: string }) {
  const listRef = useRef<HTMLUListElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const firstRun = useRef(true);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  const { contextSafe } = useGSAP(
    () => {
      place(!firstRun.current);
      firstRun.current = false;
    },
    { dependencies: [pathname], scope: listRef }
  );

  const place = contextSafe((animate: boolean) => {
    const list = listRef.current;
    const bar = barRef.current;
    if (!list || !bar) return;
    const link = list.querySelector<HTMLElement>('[aria-current="page"]');
    if (!link || !link.offsetHeight) {
      gsap.set(bar, { autoAlpha: 0 });
      return;
    }
    const y = link.offsetTop + (link.offsetHeight - BAR_HEIGHT) / 2;
    gsap.set(bar, { autoAlpha: 1 });
    if (!animate || prefersReducedMotion()) {
      tweenRef.current?.kill();
      gsap.set(bar, { y });
      return;
    }
    tweenRef.current?.kill();
    tweenRef.current = gsap.to(bar, {
      y,
      duration: MOTION.duration.pop,
      ease: MOTION.ease.outStrong,
      overwrite: 'auto',
    });
  });

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new ResizeObserver(() => place(false));
    observer.observe(list);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Utama" data-lenis-prevent>
      <ul ref={listRef} className="relative space-y-1">
        <span
          ref={barRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 w-[3px] rounded-full bg-brand opacity-0"
          style={{ height: BAR_HEIGHT }}
        />
        {TABS.map(({ href, label, Icon }) => {
          const active = href === '/dashboard' ? pathname.replace(/\/+$/, '') === '/dashboard' : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={
                  'group flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 ' +
                  (active
                    ? 'bg-brand-soft font-semibold text-brand active:bg-brand-border'
                    : 'text-text-secondary hover:bg-surface hover:text-text-primary active:bg-border')
                }
              >
                <Icon
                  className={
                    'h-[18px] w-[18px] shrink-0 transition-colors duration-150 ' +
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
  );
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

  const displayName = user?.fullName ?? user?.username ?? 'Pengguna';

  const sidebarContent = (
    <aside className="flex h-full min-h-[60dvh] w-full flex-col bg-canvas">
      <div className="flex min-h-16 flex-col justify-center gap-0.5 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white" aria-hidden="true">
            <IconHouseholds className="h-4 w-4" />
          </div>
          <span className="text-[15px] font-semibold tracking-tight text-text-primary">RT-Billing</span>
        </div>
        <span className="h-4 truncate pl-[42px] text-xs leading-4 text-text-secondary">{rt.data?.name ?? ''}</span>
      </div>

      <SidebarNav pathname={pathname} />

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
          Keluar
        </Button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden w-64 shrink-0 border-r border-border md:flex">{sidebarContent}</div>
      <Modal open={mobileOpen} onClose={onClose} title="Navigasi" variant="drawer">
        {sidebarContent}
      </Modal>
    </>
  );
}
