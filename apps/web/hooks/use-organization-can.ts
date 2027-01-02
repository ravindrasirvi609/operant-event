'use client';

import { useCurrentUser } from '@/hooks/use-current-user';
import { useOrganizations } from '@/hooks/use-organizations';
import { hasPermission, type PermissionKey } from '@/lib/api/permissions';

/**
 * Whether to offer something that concerns a whole organization. When that
 * cannot be known everything is offered: the API still refuses what is not allowed.
 */
export function useOrganizationCan(organizationId: string | null) {
  const { data: organizations, isError } = useOrganizations();
  const isSuperAdmin = useCurrentUser().data?.isSuperAdmin === true;
  const permissions = organizations?.find(({ id }) => id === organizationId)?.permissions ?? [];
  return (key: PermissionKey) => isSuperAdmin || isError || hasPermission(permissions, key);
}
