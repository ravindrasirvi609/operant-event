'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiPost } from '@/lib/api/client';
import type { DecisionType } from '@/lib/reviewers/types';

export function useRecordDecision(abstractId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { decision: DecisionType; reason?: string }) =>
      apiPost(`abstracts/${abstractId}/decision`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['conferences'] }),
  });
}

export function useRequestRevision(abstractId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { reason: string; dueDate?: string }) =>
      apiPost(`abstracts/${abstractId}/request-revision`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['conferences'] }),
  });
}
