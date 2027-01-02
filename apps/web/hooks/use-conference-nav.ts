'use client';

import { useConferenceCan } from '@/hooks/use-conference-can';
import { useMyConferencePermissions } from '@/hooks/use-conferences';
import { conferenceNav } from '@/lib/navigation/organizer-nav';

export function useConferenceNav(conferenceId: string) {
  const { isPending } = useMyConferencePermissions(conferenceId);
  return { groups: conferenceNav(conferenceId, useConferenceCan(conferenceId)), isPending };
}
