import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '.';
import { OFFLINE } from './query-client';
import type {
  Abstract,
  AbstractContent,
  AuthorInput,
  FormField,
  MyAbstract,
  MyAbstractDetail,
  MyAssignment,
  ReviewInput,
  SubmissionType,
  Track,
} from './types';

/* Author */

const ABSTRACTS = ['abstracts'];

export const useMyAbstracts = () =>
  useQuery({
    queryKey: [...ABSTRACTS, 'mine'],
    queryFn: () => api.get<MyAbstract[]>('abstracts/mine'),
    ...OFFLINE,
  });

export const useMyAbstract = (id: string | undefined) =>
  useQuery({
    queryKey: [...ABSTRACTS, id],
    queryFn: () => api.get<MyAbstractDetail>(`abstracts/${id}`),
    enabled: id !== undefined,
  });

export const useSubmissionForm = (conferenceId: string | undefined) =>
  useQuery({
    queryKey: ['submission-form', conferenceId],
    queryFn: async () => {
      const [fields, tracks] = await Promise.all([
        api.get<FormField[]>(`conferences/${conferenceId}/form-fields-for-submission`),
        api.get<Track[]>(`conferences/${conferenceId}/tracks-for-submission`),
      ]);
      return { fields: [...fields].sort((a, b) => a.sortOrder - b.sortOrder), tracks };
    },
    enabled: conferenceId !== undefined,
  });

export interface AbstractDraft {
  title: string;
  submissionType: SubmissionType;
  trackId?: string;
  presentationPreference?: string;
  formData: Record<string, unknown>;
  /** Only when the form asks for authors. */
  authors?: AuthorInput[];
}

/** Saves everything that was typed, creating the abstract the first time. Returns its id. */
export async function saveDraft(
  client: Pick<typeof api, 'post' | 'put'>,
  target: { conferenceId: string; abstractId?: string; onCreated(id: string): void },
  { authors, formData, ...basics }: AbstractDraft,
): Promise<string> {
  let id = target.abstractId;
  if (!id) {
    const created = await client.post<Abstract>(`conferences/${target.conferenceId}/abstracts`, {
      body: basics,
    });
    id = created.id;
    // Told at once: if the next call fails, trying again must not create a second abstract.
    target.onCreated(id);
  }
  await client.put(`abstracts/${id}/versions`, { body: { ...basics, formData } });
  if (authors && authors.length > 0) {
    await client.put(`abstracts/${id}/authors`, { body: { authors } });
  }
  return id;
}

export function useSaveDraft(target: Parameters<typeof saveDraft>[1]) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ draft, submit }: { draft: AbstractDraft; submit: boolean }) => {
      const id = await saveDraft(api, target, draft);
      if (submit) {
        await api.post(`abstracts/${id}/submit`);
      }
      return id;
    },
    // Also after a failure: part of it may have been saved.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ABSTRACTS }),
  });
}

export function useWithdrawAbstract(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post(`abstracts/${id}/withdraw`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ABSTRACTS }),
  });
}

/* Reviewer */

const REVIEWS = ['reviews'];

export const useMyAssignments = (enabled = true) =>
  useQuery({
    queryKey: [...REVIEWS, 'mine'],
    queryFn: () => api.get<MyAssignment[]>('review-assignments/mine'),
    enabled,
  });

export const useAssignedAbstract = (assignmentId: string, enabled: boolean) =>
  useQuery({
    queryKey: [...REVIEWS, assignmentId, 'abstract'],
    queryFn: () => api.get<AbstractContent>(`review-assignments/${assignmentId}/abstract`),
    enabled,
  });

export function useAnswerAssignment(assignmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (answer: 'decline' | 'declare-conflict') =>
      api.post(`review-assignments/${assignmentId}/${answer}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: REVIEWS }),
  });
}

export function useSendReview(assignmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ReviewInput) => api.post(`review-assignments/${assignmentId}/review`, { body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: REVIEWS }),
  });
}
