'use client';

import { useRef } from 'react';
import { gsap, useGSAP } from '@/lib/gsap';
import { MOTION, prefersReducedMotion } from '@/lib/motion';

export function AnimatedNumber({
  value,
  format,
  className,
  duration = MOTION.duration.count,
}: {
  value: number;
  format: (n: number) => string;
  className?: string;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const previous = useRef<number | null>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const from = previous.current ?? 0;
      previous.current = value;
      const safe = Number.isFinite(value) && Math.abs(value) <= 1e12;
      if (prefersReducedMotion() || !safe || from === value) {
        el.textContent = format(value);
        return;
      }
      const state = { value: from };
      el.textContent = format(from);
      const tween = gsap.to(state, {
        value,
        duration,
        ease: MOTION.ease.out,
        onUpdate: () => {
          el.textContent = format(state.value);
        },
        onComplete: () => {
          el.textContent = format(value);
        },
      });
      return () => {
        tween.kill();
      };
    },
    { dependencies: [value], revertOnUpdate: true, scope: ref }
  );

  return (
    <span ref={ref} className={className}>
      {format(value)}
    </span>
  );
}
