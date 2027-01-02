
'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api/client';
import type {
  Sponsor,
  SponsorPaymentStatus,
  SponsorTier,
} from '@/lib/sponsors/types';

function sponsorsQueryKey(conferenceId: string) {
  return ['conferences', conferenceId, 'sponsors'];
}

/** A caller without SPONSOR_MANAGE cannot list sponsors. */
export function useSponsors(conferenceId: string) {
  return useQuery({
    queryKey: sponsorsQueryKey(conferenceId),
    queryFn: () =>
      apiGet<Sponsor[]>(`conferences/${conferenceId}/sponsors`),
    enabled: Boolean(conferenceId),
  });
}

export interface CreateSponsorInput {
  name: string;
  tier: SponsorTier;
  contactName?: string;
  contactEmail?: string;
  website?: string;
  notes?: string;
  logoFileId?: string;
}

/** Payment status starts as PENDING and can be changed with PATCH. */
export function useCreateSponsor(conferenceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateSponsorInput) =>
      apiPost<Sponsor>(`conferences/${conferenceId}/sponsors`, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: sponsorsQueryKey(conferenceId),
      });
    },
  });
}

/** `null` clears a field. */
export interface UpdateSponsorInput {
  name?: string;
  tier?: SponsorTier;
  contactName?: string | null;
  contactEmail?: string | null;
  website?: string | null;
  notes?: string | null;
  logoFileId?: string;
  paymentStatus?: SponsorPaymentStatus;
}

export function useUpdateSponsor(conferenceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      sponsorId,
      input,
    }: {
      sponsorId: string;
      input: UpdateSponsorInput;
    }) =>
      apiPatch<Sponsor>(
        `conferences/${conferenceId}/sponsors/${sponsorId}`,
        input,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: sponsorsQueryKey(conferenceId),
      });
    },
  });
}

export function useDeleteSponsor(conferenceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sponsorId: string) =>
      apiDelete(`conferences/${conferenceId}/sponsors/${sponsorId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: sponsorsQueryKey(conferenceId),
      });
    },
  });
}
