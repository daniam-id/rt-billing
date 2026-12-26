'use client';

import { useEffect } from 'react';
import { ScrollTrigger } from '@/lib/gsap';

export function MotionRoot() {
  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      if (!cancelled) ScrollTrigger.refresh();
    };
    if (document.fonts?.ready) {
      document.fonts.ready.then(refresh).catch(() => {});
    }
    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
