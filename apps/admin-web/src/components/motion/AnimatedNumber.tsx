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
  const current = useRef<number | null>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      tweenRef.current?.kill();
      tweenRef.current = null;
      const from = current.current ?? 0;
      const safe = Number.isFinite(value) && Math.abs(value) <= 1e12;
      if (prefersReducedMotion() || !safe || from === value) {
        current.current = value;
        el.textContent = format(value);
        return;
      }
      const state = { value: from };
      el.textContent = format(from);
      tweenRef.current = gsap.to(state, {
        value,
        duration,
        ease: MOTION.ease.out,
        onUpdate: () => {
          current.current = state.value;
          el.textContent = format(state.value);
        },
        onComplete: () => {
          current.current = value;
          el.textContent = format(value);
          tweenRef.current = null;
        },
      });
    },
    { dependencies: [value], scope: ref }
  );

  return (
    <span ref={ref} className={className}>
      {format(value)}
    </span>
  );
}
