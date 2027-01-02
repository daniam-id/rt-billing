'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';

const DEMO_ROUTES: Record<string, string> = {
  '/households': '/dashboard/#/warga',
  '/invoices': '/dashboard/#/pengaturan/iuran',
  '/ledger': '/dashboard/#/laporan',
  '/pengaturan': '/dashboard/#/pengaturan',
};

export function DemoRoute({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const key = pathname.replace(/\/+$/, '') || '/';
  const target = DEMO_ROUTES[key];

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  if (target) return null;
  return <>{children}</>;
}
