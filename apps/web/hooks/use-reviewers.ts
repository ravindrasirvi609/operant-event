'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api/client';
import type { Reviewer } from '@/lib/reviewers/types';

const REVIEWERS_QUERY_KEY = ['reviewers'];

/** Who reviews for one event. */
export function useConferenceReviewers(conferenceId: string) {
  return useQuery({
    queryKey: [...REVIEWERS_QUERY_KEY, 'conference', conferenceId],
    queryFn: () => apiGet<Reviewer[]>(`conferences/${conferenceId}/reviewers`),
    enabled: Boolean(conferenceId),
  });
}

/** Everyone who reviews for any event of the organization. */
export function useOrganizationReviewers(organizationId: string) {
  return useQuery({
    queryKey: [...REVIEWERS_QUERY_KEY, 'organization', organizationId],
    queryFn: () => apiGet<Reviewer[]>('reviewers'),
    enabled: Boolean(organizationId),
  });
}

/** The same person can be in the lists of several events, so a change refreshes them all. */
function useReviewerMutation<Input>(mutationFn: (input: Input) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: REVIEWERS_QUERY_KEY }),
  });
}

export const useAddReviewer = (conferenceId: string) =>
  useReviewerMutation((input: { userId: string } | { email: string }) =>
    apiPost<Reviewer>(`conferences/${conferenceId}/reviewers`, input),
  );

export const useRemoveReviewer = (conferenceId: string) =>
  useReviewerMutation((reviewerId: string) => apiDelete(`conferences/${conferenceId}/reviewers/${reviewerId}`));

export interface UpdateReviewerProfileInput {
  institution?: string;
  designation?: string;
  bio?: string;
  expertise?: string[];
  keywords?: string[];
}

export const useUpdateReviewerProfile = () =>
  useReviewerMutation(({ reviewerId, input }: { reviewerId: string; input: UpdateReviewerProfileInput }) =>
    apiPut(`reviewers/${reviewerId}/profile`, input),
  );
