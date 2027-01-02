'use client';

import { useMyConferencePermissions } from '@/hooks/use-conferences';
import { hasPermission, type PermissionKey } from '@/lib/api/permissions';

/**
 * Whether to offer an action in this conference. When permissions cannot be
 * loaded everything is offered: the API still refuses what is not allowed.
 */
export function useConferenceCan(conferenceId: string) {
  const { data, isError } = useMyConferencePermissions(conferenceId);
  return (key: PermissionKey) => isError || hasPermission(data ?? [], key);
}
