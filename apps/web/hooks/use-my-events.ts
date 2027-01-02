'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPatch } from '@/lib/api/client';
import type { MyEvent, MyTalks, SpeakerProfile } from '@/lib/my-events/types';

const MY_TALKS_QUERY_KEY = ['my-talks'];

export function useMyEvents() {
  return useQuery({ queryKey: ['my-events'], queryFn: () => apiGet<MyEvent[]>('my-events') });
}

export function useMyTalks() {
  return useQuery({ queryKey: MY_TALKS_QUERY_KEY, queryFn: () => apiGet<MyTalks[]>('my-talks') });
}

export function useUpdateMyProfile(speakerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { [Field in keyof SpeakerProfile]: string }) => apiPatch(`my-talks/${speakerId}`, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MY_TALKS_QUERY_KEY }),
  });
}
