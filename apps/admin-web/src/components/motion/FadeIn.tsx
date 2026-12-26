'use client';

import { ReactNode, useRef } from 'react';
import { gsap, useGSAP } from '@/lib/gsap';
import { MOTION, prefersReducedMotion } from '@/lib/motion';

type FadeInTag = 'div' | 'p' | 'span' | 'li' | 'tr' | 'section';

interface FadeInProps {
  children: ReactNode;
  className?: string;
  y?: number;
  duration?: number;
  as?: FadeInTag;
  role?: string;
  id?: string;
}

export function FadeIn({
  children,
  className,
  y = MOTION.distance.micro,
  duration = MOTION.duration.base,
  as = 'div',
  ...rest
}: FadeInProps) {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      gsap.fromTo(
        el,
        { opacity: 0, y },
        { opacity: 1, y: 0, duration, ease: MOTION.ease.out, clearProps: 'opacity,transform' }
      );
    },
    { scope: ref }
  );

  const Component = as as 'div';
  return (
    <Component ref={ref as React.RefObject<HTMLDivElement>} className={className} {...rest}>
      {children}
    </Component>
  );
}
