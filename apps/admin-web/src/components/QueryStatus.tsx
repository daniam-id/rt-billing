'use client';

import { ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { getErrorMessage } from '@/lib/axios';
import { Alert, Button, Spinner } from './ui';
import { FadeIn } from './motion/FadeIn';
import { IconRefresh } from './icons';

interface Props {
  label: string;
  query: { data: unknown; isPending: boolean; isError: boolean; isFetching: boolean; error: unknown; refetch: () => unknown };
  enabled?: boolean;
  skeleton?: ReactNode;
}

export function QueryStatus({ label, query, enabled = true, skeleton }: Props) {
  const [showRefreshing, setShowRefreshing] = useState(false);

  useEffect(() => {
    if (!enabled || !query.isFetching || query.isPending || query.isError) {
      setShowRefreshing(false);
      return;
    }
    const timer = window.setTimeout(() => setShowRefreshing(true), 180);
    return () => window.clearTimeout(timer);
  }, [enabled, query.isFetching, query.isPending, query.isError]);

  if (!enabled) {
    return (
      <FadeIn as="p" role="status" className="py-6 text-sm text-text-secondary">
        Pilih periode untuk memuat {label}.
      </FadeIn>
    );
  }
  if (query.isError) {
    return (
      <Alert tone="error">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium">
              {query.data === undefined ? `Gagal memuat ${label}` : `Menampilkan data terakhir untuk ${label}`}
            </p>
            <p className="mt-0.5 break-words">
              {getErrorMessage(query.error)} {query.data !== undefined && 'Gagal memperbarui data. Angka ini mungkin sudah berubah.'}
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={() => query.refetch()}
            disabled={query.isFetching}
            className="px-3 py-1.5 text-xs"
          >
            <IconRefresh className="h-3.5 w-3.5" />
            Coba lagi untuk {label}
          </Button>
        </div>
      </Alert>
    );
  }
  if (query.isPending) {
    return (
      <div className="relative">
        <p
          role="status"
          className="absolute left-1/2 top-0 z-10 flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-border bg-canvas px-3 py-1 text-xs text-text-secondary"
        >
          <Spinner className="h-3.5 w-3.5" />
          <span>Memuat {label}…</span>
        </p>
        {skeleton}
      </div>
    );
  }
  if (showRefreshing && typeof document !== 'undefined') {
    const region = document.getElementById('query-status-region');
    if (region) {
      return createPortal(
        <FadeIn
          role="status"
          y={4}
          className="flex items-center gap-2 rounded-full border border-border bg-canvas px-3 py-1.5 text-xs text-text-secondary"
        >
          <Spinner className="h-3.5 w-3.5" />
          <span>Memperbarui {label}…</span>
        </FadeIn>,
        region
      );
    }
  }
  return null;
}
