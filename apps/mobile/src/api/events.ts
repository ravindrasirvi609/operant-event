import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api } from '.';
import { OFFLINE } from './query-client';
import type { DirectoryEvent, EventPage, Page, ProgramSessionDetail, PublicSponsor } from './types';

export const nextPage = ({ page, pageSize, total }: Page<unknown>) =>
  page * pageSize < total ? page + 1 : undefined;

export const useEventDirectory = (search: string) =>
  useInfiniteQuery({
    queryKey: ['events', search],
    queryFn: ({ pageParam, signal }) =>
      api.get<Page<DirectoryEvent>>(`events?page=${pageParam}&search=${encodeURIComponent(search)}`, {
        signal,
      }),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    placeholderData: keepPreviousData,
  });

export const useEvent = (organizationSlug: string, eventSlug: string) =>
  useQuery({
    queryKey: ['event', organizationSlug, eventSlug],
    queryFn: () =>
      api.get<EventPage>(
        `public/organizations/${encodeURIComponent(organizationSlug)}/events/${encodeURIComponent(eventSlug)}`,
      ),
    ...OFFLINE,
  });

export const logoUrl = (organizationSlug: string) =>
  api.url(`public/organizations/${encodeURIComponent(organizationSlug)}/logo`);

export const useProgram = (conferenceId: string) =>
  useQuery({
    queryKey: ['program', conferenceId],
    queryFn: () => api.get<ProgramSessionDetail[]>(`conferences/${conferenceId}/program`),
    ...OFFLINE,
  });

export const useSponsors = (conferenceId: string | undefined) =>
  useQuery({
    queryKey: ['sponsors', conferenceId],
    queryFn: () => api.get<PublicSponsor[]>(`conferences/${conferenceId}/public-sponsors`),
    enabled: conferenceId !== undefined,
  });
