'use client';

import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { errorMessage } from '@/lib/api/error-message';

interface AsyncBoundaryProps<T> {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
  /** Rendered instead of `children` when the data is empty. */
  empty?: ReactNode;
  /** Defaults to "data is an array with length 0" — override for non-array shapes. */
  isEmpty?: (data: T) => boolean;
  /** Rendered while the query is pending — defaults to a neutral outline. */
  loading?: ReactNode;
}

/**
 * The one place every list/detail page gets its loading/error/empty state
 * from (SRS §41 DoD: "UI handles loading, empty, validation, error and
 * success states") — no page hand-rolls its own three-state branch.
 */
export function AsyncBoundary<T>({ query, children, empty, isEmpty, loading }: AsyncBoundaryProps<T>) {
  if (query.isPending) {
    return (
      loading ?? (
        <div role="status" aria-live="polite" className="space-y-3">
          <span className="sr-only">Loading…</span>
          <Skeleton className="h-9 w-2/3 max-w-sm" />
          <Skeleton className="h-28 w-full" />
        </div>
      )
    );
  }

  if (query.isError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        <p>{errorMessage(query.error, 'Something went wrong. Please try again.')}</p>
        <Button variant="outline" size="sm" onClick={() => query.refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  const data = query.data as T;
  const dataIsEmpty = isEmpty ? isEmpty(data) : Array.isArray(data) && data.length === 0;
  if (dataIsEmpty && empty !== undefined) {
    return <>{empty}</>;
  }

  return <>{children(data)}</>;
}
