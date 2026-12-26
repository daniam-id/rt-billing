export const MOTION = {
  duration: {
    press: 0.12,
    fast: 0.15,
    base: 0.2,
    page: 0.24,
    modal: 0.24,
    drawer: 0.3,
    reveal: 0.42,
    count: 0.5,
    exit: 0.14,
    accordion: 0.28,
  },
  ease: {
    out: 'power2.out',
    outStrong: 'power3.out',
    inOut: 'power2.inOut',
    in: 'power2.in',
    linear: 'none',
  },
  distance: {
    micro: 4,
    page: 8,
    reveal: 12,
    dialog: 8,
  },
  scale: {
    press: 0.98,
    dialog: 0.98,
    dialogExit: 0.99,
  },
  stagger: {
    tight: 0.04,
    base: 0.06,
  },
} as const;

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
