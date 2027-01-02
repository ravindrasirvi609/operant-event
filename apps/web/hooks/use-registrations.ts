'use client';

import { keepPreviousData, useMutation, useQuery, type UseQueryOptions, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost } from '@/lib/api/client';
import type { Page } from '@/lib/api/page';
import type { MyRegistration, OwnRegistration, Registrant, Registration, RegistrationStatus } from '@/lib/registrations/types';

export function useMyRegistrations() {
  return useQuery({
    queryKey: ['registrations', 'mine'],
    queryFn: () => apiGet<MyRegistration[]>('registrations/mine'),
  });
}

/** Organizer's list, searched and paged by the server. */
export function useRegistrants(
  conferenceId: string,
  { search, status, page }: { search: string; status?: RegistrationStatus; page: number },
) {
  const query = new URLSearchParams({ page: String(page), ...(search && { search }), ...(status && { status }) });
  return useQuery({
    queryKey: ['conferences', conferenceId, 'registrations', search, status ?? 'all', page],
    queryFn: () => apiGet<Page<Registrant>>(`conferences/${conferenceId}/registrations?${query}`),
    placeholderData: keepPreviousData,
  });
}

function registrationQueryKey(registrationId: string) {
  return ['registrations', registrationId];
}

/**
 * `RegistrationsController` runs `JwtAuthGuard` only — same reasoning as
 * `AbstractsController`: a registrant has no organization context.
 */
export function useRegistration(
  registrationId: string,
  options?: Partial<UseQueryOptions<OwnRegistration>>,
) {
  return useQuery({
    queryKey: registrationQueryKey(registrationId),
    queryFn: () => apiGet<OwnRegistration>(`registrations/${registrationId}`),
    enabled: Boolean(registrationId),
    ...options,
  });
}

/**
 * `RegisterDto` is `{ categoryId }` only — the server resolves the
 * currently-effective pricing window and its price/currency itself.
 * Callers must never compute or send a price client-side, and must treat
 * the returned `Registration.totalAmount`/`currency` as the first
 * trustworthy price the user sees.
 */
export function useRegister(conferenceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (categoryId: string) =>
      apiPost<Registration>(`conferences/${conferenceId}/registrations`, { categoryId }),
    onSuccess: (registration) => {
      queryClient.setQueryData(registrationQueryKey(registration.id), registration);
      void queryClient.invalidateQueries({ queryKey: ['registrations', 'mine'] });
    },
  });
}
