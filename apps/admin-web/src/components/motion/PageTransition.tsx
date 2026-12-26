'use client';

import { ReactNode, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { gsap, useGSAP } from '@/lib/gsap';
import { MOTION, prefersReducedMotion } from '@/lib/motion';

export function PageTransition({ children, className }: { children: ReactNode; className?: string }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      gsap.fromTo(
        el,
        { opacity: 0, y: MOTION.distance.page },
        {
          opacity: 1,
          y: 0,
          duration: MOTION.duration.page,
          ease: MOTION.ease.out,
          clearProps: 'opacity,transform',
        }
      );
    },
    { dependencies: [pathname], revertOnUpdate: true, scope: ref }
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
