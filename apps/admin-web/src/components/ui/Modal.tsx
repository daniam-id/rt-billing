'use client';

import { useEffect, useId, useRef, ReactNode } from 'react';
import { clsx } from 'clsx';
import { IconX } from '@/components/icons';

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

  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    const previous = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    element.showModal();
    const target =
      element.querySelector<HTMLElement>('[data-autofocus]') ??
      element.querySelector<HTMLElement>('input, select, textarea') ??
      element.querySelector<HTMLElement>('button');
    target?.focus();
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={clsx(
        'm-auto border border-border bg-canvas p-0 text-text-primary',
        variant === 'drawer'
          ? 'ml-auto mr-0 my-0 h-dvh max-h-dvh w-72 max-w-[85vw] overflow-hidden rounded-none border-y-0 border-r-0 md:hidden motion-safe:animate-drawer-in'
          : 'max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-xl motion-safe:animate-dialog-in',
        panelClassName
      )}
    >
      <div onClick={(e) => e.stopPropagation()} className={variant === 'drawer' ? 'h-full' : undefined}>
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-base font-semibold text-text-primary">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-1 text-sm text-text-secondary">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="-mr-1.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface hover:text-text-primary lg:h-9 lg:w-9"
          >
            <IconX className="h-4 w-4" />
          </button>
        </div>
        <div className={variant === 'drawer' ? 'h-[calc(100%-4.25rem)]' : 'px-5 py-4'}>{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 border-t border-border bg-surface px-5 py-3">{footer}</div>
        )}
      </div>
    </dialog>
  );
}
