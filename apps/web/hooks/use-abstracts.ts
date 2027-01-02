'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPost, apiPut } from '@/lib/api/client';
import type { Abstract, AuthorInput, MyAbstractDetail, SubmissionType } from '@/lib/abstracts/types';

const MY_ABSTRACTS_QUERY_KEY = ['abstracts', 'mine'];

export function useMyAbstracts() {
  return useQuery({
    queryKey: MY_ABSTRACTS_QUERY_KEY,
    queryFn: () => apiGet<Abstract[]>('abstracts/mine'),
  });
}

/** One row of the list, without the saved answers and authors. */
export function useMyAbstract(abstractId: string) {
  return useQuery({
    queryKey: MY_ABSTRACTS_QUERY_KEY,
    queryFn: () => apiGet<Abstract[]>('abstracts/mine'),
    select: (abstracts) => abstracts.find((abstract) => abstract.id === abstractId),
  });
}

/**
 * The abstract with its saved answers and authors, to carry on editing. Asked for
 * anew every time, and never again while the form is open.
 */
export function useMyAbstractDetail(abstractId: string) {
  return useQuery({
    queryKey: ['abstracts', abstractId, 'editing'],
    queryFn: () => apiGet<MyAbstractDetail>(`abstracts/${abstractId}`),
    staleTime: Infinity,
    gcTime: 0,
  });
}

export interface CreateAbstractDraftInput {
  title: string;
  submissionType: SubmissionType;
  presentationPreference?: string;
  trackId?: string;
}

export function useCreateAbstractDraft(conferenceId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateAbstractDraftInput) =>
      apiPost<Abstract>(`conferences/${conferenceId}/abstracts`, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MY_ABSTRACTS_QUERY_KEY });
    },
  });
}

export interface SaveAbstractVersionInput {
  title?: string;
  submissionType?: SubmissionType;
  presentationPreference?: string;
  trackId?: string;
  formData: Record<string, unknown>;
}

export function useSaveAbstractVersion(abstractId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveAbstractVersionInput) => apiPut<Abstract>(`abstracts/${abstractId}/versions`, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MY_ABSTRACTS_QUERY_KEY });
    },
  });
}

export function useSubmitAbstract(abstractId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost<Abstract>(`abstracts/${abstractId}/submit`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MY_ABSTRACTS_QUERY_KEY });
    },
  });
}

export function useWithdrawAbstract(abstractId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiPost<Abstract>(`abstracts/${abstractId}/withdraw`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: MY_ABSTRACTS_QUERY_KEY });
    },
  });
}

export function useSetAbstractAuthors(abstractId: string) {
  return useMutation({
    mutationFn: (authors: AuthorInput[]) => apiPut(`abstracts/${abstractId}/authors`, { authors }),
  });
}
