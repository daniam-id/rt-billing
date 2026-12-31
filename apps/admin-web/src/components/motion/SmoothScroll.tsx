'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { isDemo } from '@/lib/axios';
import { resetWindowScroll, startSmoothScroll, stopSmoothScroll } from '@/lib/smoothScroll';

export function SmoothScroll() {
  const pathname = usePathname();
  const useAdminScroll = !isDemo && pathname !== '/' && pathname !== '/benchmark' && pathname !== '/benchmark/';

  useEffect(() => {
    if (!useAdminScroll) return;
    startSmoothScroll();
    return () => stopSmoothScroll();
  }, [useAdminScroll]);

  useEffect(() => {
    if (!useAdminScroll) return;
    resetWindowScroll();
  }, [pathname, useAdminScroll]);

  return null;
}
