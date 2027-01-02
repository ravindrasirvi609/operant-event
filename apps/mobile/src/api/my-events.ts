import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '.';
import { OFFLINE } from './query-client';
import type { MyEvent, MyTalks, SpeakerProfile } from './types';

const TALKS = ['my-talks'];

/** What this person does at each event, whoever organizes it. */
export const useMyEvents = () =>
  useQuery({ queryKey: ['my-events'], queryFn: () => api.get<MyEvent[]>('my-events'), ...OFFLINE });

export const useMyTalks = () =>
  useQuery({ queryKey: TALKS, queryFn: () => api.get<MyTalks[]>('my-talks'), ...OFFLINE });

export function useSaveProfile(speakerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { [Field in keyof SpeakerProfile]: string }) =>
      api.patch(`my-talks/${speakerId}`, { body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TALKS }),
  });
}
