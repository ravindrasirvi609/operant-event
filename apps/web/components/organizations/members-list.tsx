
'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { useMembers, useUpdateMember } from '@/hooks/use-members';
import { useRoles } from '@/hooks/use-roles';
import {
  describeMemberRole,
  roleChoicesError,
  toRoleChoices,
  toRoleGrants,
  type RoleChoice,
} from '@/lib/organizations/role-choices';
import type { OrganizationMember, Role } from '@/lib/organizations/types';
import { RolePicker } from './role-picker';

function MemberRow({
  member,
  organizationId,
  availableRoles,
  currentUserId,
}: {
  member: OrganizationMember;
  organizationId: string;
  availableRoles: Role[];
  currentUserId?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [roleChoices, setRoleChoices] = useState<RoleChoice[]>([]);
  const [error, setError] = useState<string | null>(null);

  const updateMember = useUpdateMember(organizationId, member.id);

  async function saveRoles() {
    const rolesError = roleChoicesError(roleChoices);
    setError(rolesError);
    if (rolesError) return;

    try {
      await updateMember.mutateAsync({ roles: toRoleGrants(roleChoices) });
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update roles.');
    }
  }

  async function toggleStatus() {
    setError(null);

    try {
      await updateMember.mutateAsync({
        status: member.status === 'ACTIVE' ? 'DEACTIVATED' : 'ACTIVE',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update member status.');
    }
  }

  const isSelf = currentUserId === member.userId;
  const isActive = member.status === 'ACTIVE';

  return (
    <tr className="border-t align-top">
      <td className="py-3 pr-3">
        {member.user.firstName} {member.user.lastName}
        {isSelf ? (
          <span className="ml-2 text-xs text-muted-foreground">(You)</span>
        ) : null}
      </td>

      <td className="py-3 pr-3">{member.user.email}</td>

      <td className="py-3 pr-3">
        <Badge variant={isActive ? 'default' : 'secondary'}>
          {member.status}
        </Badge>
      </td>

      <td className="py-3 pr-3">
        {editing ? (
          <div className="min-w-44 space-y-2">
            <RolePicker roles={availableRoles} value={roleChoices} onChange={setRoleChoices} />

            <div className="flex flex-wrap gap-2 pt-2">
              <Button
                type="button"
                size="sm"
                disabled={updateMember.isPending}
                onClick={saveRoles}
              >
                Save roles
              </Button>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={updateMember.isPending}
                onClick={() => {
                  setEditing(false);
                  setError(null);
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <p>{member.roles.map(describeMemberRole).join(', ') || '—'}</p>

            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setRoleChoices(toRoleChoices(member.roles));
                setEditing(true);
                setError(null);
              }}
            >
              Edit roles
            </Button>
          </div>
        )}

        {error ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </td>

      <td className="py-3">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isSelf || updateMember.isPending}
          title={isSelf ? 'You cannot deactivate your own membership here.' : undefined}
          onClick={toggleStatus}
        >
          {updateMember.isPending
            ? 'Saving…'
            : isActive
              ? 'Deactivate'
              : 'Reactivate'}
        </Button>
      </td>
    </tr>
  );
}

export function MembersList({
  organizationId,
}: {
  organizationId: string;
}) {
  const membersQuery = useMembers(organizationId);
  const rolesQuery = useRoles(organizationId);

  // The member list endpoint does not provide the signed-in user's ID.
  // We therefore do not guess it or allow client-side identity assumptions.
  const currentUserId = undefined;

  return (
    <AsyncBoundary
      query={membersQuery}
      empty={<p className="text-sm text-muted-foreground">No members yet.</p>}
    >
      {(members) => (
        <AsyncBoundary
          query={rolesQuery}
          empty={<p className="text-sm text-muted-foreground">No roles exist yet.</p>}
        >
          {(roles) => (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="text-muted-foreground">
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Roles</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {members.map((member) => (
                    <MemberRow
                      key={member.id}
                      member={member}
                      organizationId={organizationId}
                      availableRoles={roles}
                      currentUserId={currentUserId}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AsyncBoundary>
      )}
    </AsyncBoundary>
  );
}
