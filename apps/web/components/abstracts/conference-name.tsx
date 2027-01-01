'use client';

import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api/client';
import type { Conference } from '@/lib/conferences/types';

/** Authors have no organization, so the name comes from the list of conferences open to them. */
export function ConferenceName({ conferenceId, fallback }: { conferenceId: string; fallback: string }) {
  const { data } = useQuery({
    queryKey: ['conferences', 'for-submission'],
    queryFn: () => apiGet<Conference[]>('conferences/for-submission'),
  });
  return <>{data?.find(({ id }) => id === conferenceId)?.name ?? fallback}</>;
}
