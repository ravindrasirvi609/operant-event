'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api/client';
import type { Page } from '@/lib/api/page';
import type { DirectoryEvent } from '@/lib/events/types';

/** Upcoming events of every organization, searched and paged by the server. */
export function useUpcomingEvents({ search, page }: { search: string; page: number }) {
  const query = new URLSearchParams({ page: String(page), ...(search && { search }) });
  return useQuery({
    queryKey: ['events', search, page],
    queryFn: () => apiGet<Page<DirectoryEvent>>(`events?${query}`),
    placeholderData: keepPreviousData,
  });
}
