'use client';

import { getErrorMessage } from '@/lib/axios';
import { Button } from './ui';

interface Props {
  label: string;
  query: { data: unknown; isPending: boolean; isError: boolean; isFetching: boolean; error: unknown; refetch: () => unknown };
  enabled?: boolean;
}

export function QueryStatus({ label, query, enabled = true }: Props) {
  if (!enabled) return <p role="status" className="text-sm text-text-secondary py-6">Select a period to load {label}.</p>;
  if (query.isError) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">
        <div>
          <p className="font-medium">{query.data === undefined ? `Could not load ${label}` : `Showing last loaded ${label}`}</p>
          <p>{getErrorMessage(query.error)} {query.data !== undefined && 'Refresh failed; these values may be out of date.'}</p>
        </div>
        <Button variant="secondary" onClick={() => query.refetch()} disabled={query.isFetching}>Retry {label}</Button>
      </div>
    );
  }
  if (query.isPending) return <div role="status" className="border border-border rounded-md p-5 space-y-3"><p className="text-sm text-text-secondary">Loading {label}…</p><div aria-hidden className="space-y-3"><div className="h-3 w-2/3 bg-slate-100 rounded-sm" /><div className="h-3 w-full bg-slate-100 rounded-sm" /><div className="h-3 w-4/5 bg-slate-100 rounded-sm" /></div></div>;
  if (query.isFetching) return <p role="status" className="text-sm text-text-secondary">Refreshing {label}…</p>;
  return null;
}
