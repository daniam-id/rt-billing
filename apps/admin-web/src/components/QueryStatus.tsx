'use client';

import { ReactNode } from 'react';
import { getErrorMessage } from '@/lib/axios';
import { Alert, Button, Spinner } from './ui';
import { IconRefresh } from './icons';

interface Props {
  label: string;
  query: { data: unknown; isPending: boolean; isError: boolean; isFetching: boolean; error: unknown; refetch: () => unknown };
  enabled?: boolean;
  skeleton?: ReactNode;
}

export function QueryStatus({ label, query, enabled = true, skeleton }: Props) {
  if (!enabled) {
    return (
      <p role="status" className="py-6 text-sm text-text-secondary">
        Select a period to load {label}.
      </p>
    );
  }
  if (query.isError) {
    return (
      <Alert tone="error">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-medium">
              {query.data === undefined ? `Could not load ${label}` : `Showing last loaded ${label}`}
            </p>
            <p className="mt-0.5 break-words">
              {getErrorMessage(query.error)} {query.data !== undefined && 'Refresh failed; these values may be out of date.'}
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={() => query.refetch()}
            disabled={query.isFetching}
            className="min-h-9 px-3 py-1.5 text-xs"
          >
            <IconRefresh className="h-3.5 w-3.5" />
            Retry {label}
          </Button>
        </div>
      </Alert>
    );
  }
  if (query.isPending) {
    return (
      <div className="space-y-3">
        <p role="status" className="flex items-center gap-2 py-1 text-sm text-text-secondary">
          <Spinner />
          <span>Loading {label}…</span>
        </p>
        {skeleton}
      </div>
    );
  }
  if (query.isFetching) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-text-secondary">
        <Spinner />
        <span>Refreshing {label}…</span>
      </p>
    );
  }
  return null;
}
