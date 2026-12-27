'use client';

import { useEffect, useId, useRef, useState, ReactNode } from 'react';
import { clsx } from 'clsx';
import { IconX } from '@/components/icons';
import { gsap, useGSAP } from '@/lib/gsap';
import { MOTION, prefersReducedMotion } from '@/lib/motion';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  panelClassName?: string;
  variant?: 'dialog' | 'drawer';
}

export function Modal({ open, onClose, title, description, children, footer, panelClassName, variant = 'dialog' }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const [visible, setVisible] = useState(open);
  if (open && !visible) setVisible(true);

  const snapshot = useRef({ title, description, children, footer, panelClassName, variant });
  if (open) snapshot.current = { title, description, children, footer, panelClassName, variant };
  const content = open ? { title, description, children, footer, panelClassName, variant } : snapshot.current;

  const previousFocus = useRef<HTMLElement | null>(null);
  const previousOverflow = useRef('');
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  useGSAP(
    () => {
      const el = dialog.current;
      if (!el || !visible) return;
      timelineRef.current?.kill();
      timelineRef.current = null;
      const reduce = prefersReducedMotion();
      const isDrawer = content.variant === 'drawer';

      if (open) {
        const wasOpen = el.open;
        if (!wasOpen) {
          previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          previousOverflow.current = document.body.style.overflow;
          document.body.style.overflow = 'hidden';
          el.showModal();
          const target =
            el.querySelector<HTMLElement>('[data-autofocus]') ??
            el.querySelector<HTMLElement>('input, select, textarea') ??
            el.querySelector<HTMLElement>('button');
          target?.focus();
        }
        if (reduce) {
          gsap.set(el, { clearProps: 'transform,opacity,visibility' });
          gsap.set(el, { '--backdrop-alpha': 0.4 });
          return;
        }
        const tl = gsap.timeline({ defaults: { ease: MOTION.ease.outStrong } });
        timelineRef.current = tl;
        if (wasOpen) {
          tl.to(el, { '--backdrop-alpha': 0.4, duration: MOTION.duration.base, ease: MOTION.ease.out }, 0);
          if (isDrawer) {
            tl.to(el, { xPercent: 0, duration: MOTION.duration.drawer, ease: MOTION.ease.outStrong, clearProps: 'transform' }, 0);
          } else {
            tl.to(el, { autoAlpha: 1, y: 0, scale: 1, duration: MOTION.duration.modal, ease: MOTION.ease.outStrong, clearProps: 'transform' }, 0);
          }
        } else {
          tl.fromTo(
            el,
            { '--backdrop-alpha': 0 },
            { '--backdrop-alpha': 0.4, duration: MOTION.duration.base, ease: MOTION.ease.out },
            0
          );
          if (isDrawer) {
            tl.fromTo(el, { xPercent: 100 }, { xPercent: 0, duration: MOTION.duration.drawer, ease: MOTION.ease.outStrong, clearProps: 'transform' }, 0);
          } else {
            tl.fromTo(
              el,
              { autoAlpha: 0, y: MOTION.distance.dialog, scale: MOTION.scale.dialog },
              { autoAlpha: 1, y: 0, scale: 1, duration: MOTION.duration.modal, ease: MOTION.ease.outStrong, clearProps: 'transform' },
              0
            );
          }
        }
        return;
      }

      const finish = () => {
        timelineRef.current = null;
        if (el.open) el.close();
        document.body.style.overflow = previousOverflow.current;
        const prev = previousFocus.current;
        previousFocus.current = null;
        if (prev instanceof HTMLElement && prev.isConnected) prev.focus();
        setVisible(false);
      };

      const hidden = getComputedStyle(el).display === 'none';
      if (reduce || hidden) {
        finish();
        return;
      }

      const tl = gsap.timeline({ onComplete: finish });
      timelineRef.current = tl;
      tl.to(el, { '--backdrop-alpha': 0, duration: MOTION.duration.exit, ease: MOTION.ease.in }, 0);
      if (isDrawer) {
        tl.to(el, { xPercent: 100, duration: MOTION.duration.drawerExit, ease: MOTION.ease.in }, 0);
      } else {
        tl.to(
          el,
          {
            autoAlpha: 0,
            y: MOTION.distance.dialogExit,
            scale: MOTION.scale.dialogExit,
            duration: MOTION.duration.exit,
            ease: MOTION.ease.in,
          },
          0
        );
      }
    },
    { dependencies: [open, visible], scope: dialog }
  );

  useEffect(() => {
    const el = dialog.current;
    return () => {
      timelineRef.current?.kill();
      if (el?.open) el.close();
      document.body.style.overflow = previousOverflow.current || '';
      const prev = previousFocus.current;
      if (prev instanceof HTMLElement && prev.isConnected) prev.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      aria-describedby={content.description ? descriptionId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      data-lenis-prevent
      className={clsx(
        'm-auto overscroll-contain border border-border bg-canvas p-0 text-text-primary',
        content.variant === 'drawer'
          ? 'ml-auto mr-0 my-0 h-dvh max-h-dvh w-72 max-w-[85vw] overflow-hidden rounded-none border-y-0 border-r-0 md:hidden'
          : 'max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-xl',
        content.panelClassName
      )}
    >
      {visible && (
        <div onClick={(e) => e.stopPropagation()} className={content.variant === 'drawer' ? 'h-full' : undefined}>
          <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
            <div className="min-w-0">
              <h2 id={titleId} className="text-base font-semibold text-text-primary">
                {content.title}
              </h2>
              {content.description && (
                <p id={descriptionId} className="mt-1 text-sm text-text-secondary">
                  {content.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup dialog"
              className="-mr-1.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-[background-color,color,transform] duration-150 ease-out hover:bg-surface hover:text-text-primary motion-safe:active:scale-[0.98] lg:h-9 lg:w-9"
            >
              <IconX className="h-4 w-4" />
            </button>
          </div>
          <div className={content.variant === 'drawer' ? 'h-[calc(100%-4.25rem)]' : 'px-5 py-4'}>{content.children}</div>
          {content.footer && (
            <div className="flex justify-end gap-2 border-t border-border bg-surface px-5 py-3">{content.footer}</div>
          )}
        </div>
      )}
    </dialog>
  );
}
