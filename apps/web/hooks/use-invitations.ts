'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost } from '@/lib/api/client';
import type { Invitation } from '@/lib/organizations/types';

const INVITATIONS_QUERY_KEY = ['organizations', 'invitations'];

/** Organizations waiting for the signed-in user to accept or decline. */
export function useInvitations() {
  return useQuery({
    queryKey: INVITATIONS_QUERY_KEY,
    queryFn: () => apiGet<Invitation[]>('organizations/invitations'),
  });
}

export function useAnswerInvitation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ invitationId, answer }: { invitationId: string; answer: 'accept' | 'decline' }) =>
      apiPost(`organizations/invitations/${invitationId}/${answer}`),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: INVITATIONS_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ['organizations', 'me'] }),
      ]);
    },
  });
}
