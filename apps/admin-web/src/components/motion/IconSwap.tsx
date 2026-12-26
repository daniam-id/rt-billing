'use client';

import { ReactNode } from 'react';
import { clsx } from 'clsx';

export function IconSwap({
  show,
  on,
  off,
  className,
}: {
  show: boolean;
  on: ReactNode;
  off: ReactNode;
  className?: string;
}) {
  const layer =
    'absolute inset-0 flex items-center justify-center transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none';
  return (
    <span className={clsx('relative inline-flex h-5 w-5 items-center justify-center', className)} aria-hidden="true">
      <span className={clsx(layer, show ? 'scale-100 opacity-100' : 'scale-75 opacity-0')}>{on}</span>
      <span className={clsx(layer, show ? 'scale-75 opacity-0' : 'scale-100 opacity-100')}>{off}</span>
    </span>
  );
}
