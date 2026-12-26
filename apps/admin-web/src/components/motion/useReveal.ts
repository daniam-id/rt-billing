'use client';

import { RefObject } from 'react';
import { gsap, useGSAP, ScrollTrigger } from '@/lib/gsap';
import { MOTION } from '@/lib/motion';

interface RevealOptions {
  y?: number;
  stagger?: number;
  duration?: number;
  delay?: number;
  start?: string;
}

function revealTargets(targets: HTMLElement[], root: Element, options: RevealOptions) {
  if (!targets.length) return;
  const y = options.y ?? MOTION.distance.reveal;
  const duration = options.duration ?? MOTION.duration.reveal;
  const delay = options.delay ?? 0;
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const inView = targets.some((el) => {
      const rect = el.getBoundingClientRect();
      return rect.top < window.innerHeight * 0.92 && rect.bottom > 0;
    });
    const toVars: gsap.TweenVars = {
      opacity: 1,
      y: 0,
      duration,
      ease: MOTION.ease.out,
      delay,
      clearProps: 'opacity,transform',
      ...(options.stagger !== undefined ? { stagger: options.stagger } : {}),
    };
    if (inView) {
      gsap.fromTo(targets, { opacity: 0, y }, toVars);
      return;
    }
    gsap.set(targets, { opacity: 0, y });
    ScrollTrigger.create({
      trigger: root,
      start: options.start ?? 'top 90%',
      once: true,
      onEnter: (self) => {
        self.kill();
        gsap.to(targets, toVars);
      },
    });
  });
  return () => mm.revert();
}

export function useReveal(ref: RefObject<HTMLElement>, options: RevealOptions = {}) {
  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      return revealTargets([el], el, options);
    },
    { scope: ref }
  );
}

export function useRevealGroup(ref: RefObject<HTMLElement>, options: RevealOptions = {}) {
  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return;
      const items = gsap.utils.toArray<HTMLElement>('[data-reveal-item]', root);
      return revealTargets(items, root, options);
    },
    { scope: ref }
  );
}
