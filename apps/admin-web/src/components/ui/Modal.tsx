'use client';

import { useEffect, useId, useRef, ReactNode } from 'react';
import { clsx } from 'clsx';
import { Button } from './index';

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  panelClassName?: string;
}

export function Modal({ open, onClose, title, children, footer, panelClassName }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    const previous = document.activeElement;
    element.showModal();
    element.querySelector<HTMLElement>('input,select,textarea')?.focus();
    return () => {
      element.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [open]);

  if (!open) return null;
  return (
    <dialog ref={dialog} aria-labelledby={titleId} onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className={clsx('m-auto w-[calc(100%_-_2rem)] max-w-md max-h-[90dvh] overflow-y-auto bg-canvas border border-border rounded-md p-0 text-text-primary backdrop:bg-black/30', panelClassName)}>
      <div onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
          <h2 id={titleId} className="text-sm font-semibold">{title}</h2>
          <Button variant="ghost" onClick={onClose}>Close</Button>
        </div>
        <div className="p-4">{children}</div>
        {footer && <div className="px-4 py-3 border-t border-border flex justify-end gap-2 bg-surface">{footer}</div>}
      </div>
    </dialog>
  );
}
