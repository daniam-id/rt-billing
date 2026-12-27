'use client';

import Lenis from 'lenis';
import { gsap, ScrollTrigger } from '@/lib/gsap';

export const SMOOTH_SCROLL_QUERY =
  '(min-width: 1024px) and (pointer: fine) and (hover: hover) and (prefers-reduced-motion: no-preference)';

function handleHorizontalWheel(data: { deltaX: number; deltaY: number; event: WheelEvent | TouchEvent | KeyboardEvent }): boolean {
  const event = data.event;
  if (!(event instanceof WheelEvent) || event.ctrlKey) return true;
  const target = event.target instanceof Element ? event.target : null;
  const scroller = target?.closest<HTMLElement>('[data-lenis-horizontal]');
  if (!scroller || scroller.scrollWidth <= scroller.clientWidth) return true;
  let dx = data.deltaX;
  let dy = data.deltaY;
  if (event.shiftKey && dx === 0) {
    dx = dy;
    dy = 0;
  }
  if (dx === 0) return true;
  event.preventDefault();
  scroller.scrollLeft += dx;
  data.deltaX = 0;
  data.deltaY = dy;
  return true;
}

const LENIS_OPTIONS = {
  autoRaf: false,
  lerp: 0.14,
  wheelMultiplier: 1,
  smoothWheel: true,
  syncTouch: false,
  overscroll: true,
  autoResize: true,
  anchors: false,
  stopInertiaOnNavigate: true,
  allowNestedScroll: false,
  respectReducedMotion: true,
  smoothKeyboard: false,
  virtualScroll: handleHorizontalWheel,
} as const;

const ANCHOR_DURATION = 0.6;
const ANCHOR_EASING = (t: number) => 1 - (1 - t) ** 2;

type SurfaceKind = 'window' | 'admin';

interface ActiveScroll {
  kind: SurfaceKind;
  root: HTMLElement;
  lenis: Lenis;
  tick: (time: number) => void;
  onNativeScroll: () => void;
  onPointerDown: (event: PointerEvent) => void;
}

let started = false;
let media: MediaQueryList | null = null;
let adminScroller: HTMLElement | null = null;
let active: ActiveScroll | null = null;
let created = 0;
let destroyed = 0;

function publishDebug() {
  if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return;
  (window as unknown as { __rtbSmoothScroll?: unknown }).__rtbSmoothScroll = {
    surface: active?.kind ?? null,
    active: Boolean(active),
    instances: active ? 1 : 0,
    created,
    destroyed,
  };
}

function destroyActive() {
  if (!active) return;
  const current = active;
  active = null;
  gsap.ticker.remove(current.tick);
  const scrollTarget: Window | HTMLElement = current.kind === 'window' ? window : current.root;
  scrollTarget.removeEventListener('scroll', current.onNativeScroll);
  document.removeEventListener('pointerdown', current.onPointerDown, true);
  current.lenis.destroy();
  gsap.ticker.lagSmoothing(500, 33);
  destroyed++;
  publishDebug();
  if (current.kind === 'window') ScrollTrigger.refresh();
}

function createActive(kind: SurfaceKind) {
  destroyActive();
  if (!media?.matches) return;
  const isWindow = kind === 'window';
  const root = isWindow ? document.documentElement : adminScroller;
  if (!root || !root.isConnected) return;
  const lenis = new Lenis({
    ...LENIS_OPTIONS,
    wrapper: isWindow ? window : root,
    content: isWindow ? document.documentElement : root.firstElementChild ?? root,
  });
  const tick = (time: number) => lenis.raf(time * 1000);
  const onNativeScroll = () => {
    const actual = isWindow ? window.scrollY : root.scrollTop;
    if (Math.abs(actual - lenis.animatedScroll) > 1.5) lenis.reset();
  };
  const onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0 && event.button !== 1) return;
    const target = event.target;
    if (target === root || (isWindow && target === document.body)) lenis.reset();
  };
  if (isWindow) lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  const scrollTarget: Window | HTMLElement = isWindow ? window : root;
  scrollTarget.addEventListener('scroll', onNativeScroll, { passive: true });
  document.addEventListener('pointerdown', onPointerDown, true);
  active = { kind, root, lenis, tick, onNativeScroll, onPointerDown };
  created++;
  publishDebug();
  if (isWindow) ScrollTrigger.refresh();
}

function sync() {
  if (!started) return;
  if (!media?.matches) {
    destroyActive();
    return;
  }
  const kind: SurfaceKind = adminScroller?.isConnected ? 'admin' : 'window';
  const root = kind === 'admin' ? adminScroller : document.documentElement;
  if (active && active.kind === kind && active.root === root) return;
  createActive(kind);
}

export function setAdminScroller(element: HTMLElement | null) {
  adminScroller = element;
  sync();
}

export function resetAdminScroll() {
  const main = adminScroller;
  if (!main) return;
  if (active?.kind === 'admin' && active.root === main) {
    active.lenis.reset();
    active.lenis.scrollTo(0, { immediate: true, force: true });
    active.lenis.resize();
  } else {
    main.scrollTop = 0;
  }
}

export function resetWindowScroll() {
  if (active?.kind !== 'window') return;
  active.lenis.reset();
  active.lenis.resize();
}

function scrollToTarget(target: HTMLElement, immediate = false) {
  if (!active) return;
  active.lenis.reset();
  active.lenis.scrollTo(target, {
    offset: 0,
    immediate,
    duration: ANCHOR_DURATION,
    easing: ANCHOR_EASING,
  });
}

function findAnchor(event: MouseEvent): HTMLAnchorElement | null {
  for (const node of event.composedPath()) {
    if (node instanceof HTMLAnchorElement) return node;
  }
  return null;
}

function findHashTarget(hash: string): HTMLElement | null {
  const raw = hash.slice(1);
  const direct = document.getElementById(raw);
  if (direct) return direct;
  try {
    return document.getElementById(decodeURIComponent(raw));
  } catch {
    return null;
  }
}

function onDocumentClick(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const anchor = findAnchor(event);
  if (!anchor || anchor.hasAttribute('download')) return;
  if (anchor.target && !/^(_self|_top|_parent)?$/i.test(anchor.target)) return;
  let url: URL;
  try {
    url = new URL(anchor.href, window.location.href);
  } catch {
    return;
  }
  if (url.origin !== window.location.origin || url.pathname !== window.location.pathname || !url.hash) return;
  const target = findHashTarget(url.hash);
  if (!target) return;

  if (target === adminScroller) {
    event.preventDefault();
    target.focus({ preventScroll: true });
    if (active?.kind === 'admin' && active.root === target) {
      active.lenis.reset();
      active.lenis.scrollTo(0, { immediate: true, force: true });
    } else {
      target.scrollTop = 0;
    }
    if (window.location.hash !== url.hash) window.history.pushState(null, '', url.hash);
    return;
  }

  if (!active) return;
  if (target !== active.root && !active.root.contains(target)) return;
  event.preventDefault();
  scrollToTarget(target);
  if (window.location.hash !== url.hash) window.history.pushState(null, '', url.hash);
}

function onPopState() {
  if (!active) return;
  active.lenis.reset();
  active.lenis.resize();
}

function onHashChange() {
  if (!active) return;
  const hash = window.location.hash;
  if (!hash) return;
  const target = findHashTarget(hash);
  if (!target) return;
  if (target === active.root) {
    active.lenis.reset();
    active.lenis.scrollTo(0, { duration: ANCHOR_DURATION, easing: ANCHOR_EASING });
    return;
  }
  if (!active.root.contains(target)) return;
  scrollToTarget(target);
}

const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';
}

function onKeyDown(event: KeyboardEvent) {
  if (!active || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
  if (!SCROLL_KEYS.has(event.key) || isEditable(event.target)) return;
  if (active.lenis.isScrolling === 'smooth') active.lenis.reset();
}

export function startSmoothScroll() {
  if (started || typeof window === 'undefined') return;
  started = true;
  media = window.matchMedia(SMOOTH_SCROLL_QUERY);
  media.addEventListener('change', sync);
  document.addEventListener('click', onDocumentClick);
  window.addEventListener('popstate', onPopState);
  window.addEventListener('hashchange', onHashChange);
  window.addEventListener('keydown', onKeyDown);
  sync();
}

export function stopSmoothScroll() {
  if (!started) return;
  started = false;
  media?.removeEventListener('change', sync);
  media = null;
  document.removeEventListener('click', onDocumentClick);
  window.removeEventListener('popstate', onPopState);
  window.removeEventListener('hashchange', onHashChange);
  window.removeEventListener('keydown', onKeyDown);
  destroyActive();
  if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined') {
    delete (window as unknown as { __rtbSmoothScroll?: unknown }).__rtbSmoothScroll;
  }
}
