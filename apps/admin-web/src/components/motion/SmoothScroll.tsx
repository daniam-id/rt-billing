'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { resetWindowScroll, startSmoothScroll, stopSmoothScroll } from '@/lib/smoothScroll';

export function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    startSmoothScroll();
    return () => stopSmoothScroll();
  }, []);

  useEffect(() => {
    resetWindowScroll();
  }, [pathname]);

  return null;
}
