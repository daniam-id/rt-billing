export const MOTION = {
  duration: {
    base: 0.2,
    page: 0.24,
    modal: 0.24,
    drawer: 0.3,
    reveal: 0.42,
    count: 0.5,
    exit: 0.14,
    accordion: 0.28,
    pop: 0.26,
    enter: 0.28,
    rowExit: 0.16,
    barUpdate: 0.45,
    drawerExit: 0.18,
  },
  ease: {
    out: 'power2.out',
    outStrong: 'power3.out',
    inOut: 'power2.inOut',
    in: 'power2.in',
  },
  distance: {
    micro: 4,
    page: 8,
    reveal: 12,
    dialog: 8,
    dialogExit: 6,
    row: 6,
  },
  scale: {
    dialog: 0.98,
    dialogExit: 0.99,
    badge: 0.9,
    badgeOpacity: 0.5,
    paidPop: 1.15,
  },
  stagger: {
    base: 0.06,
    row: 0.025,
    rowMax: 0.28,
  },
} as const;

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
