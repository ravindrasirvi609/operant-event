
'use client';

import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useInviteMember, useMembers, useUpdateMember } from '@/hooks/use-members';
import { useRoles } from '@/hooks/use-roles';
import { errorMessage } from '@/lib/api/error-message';
import {
  describeMemberRole,
  roleChoicesError,
  toRoleChoices,
  toRoleGrants,
  type RoleChoice,
} from '@/lib/organizations/role-choices';
import type { MembershipStatus, OrganizationMember, Role } from '@/lib/organizations/types';
import { RolePicker } from './role-picker';

const STATUS_LABELS: Record<MembershipStatus, string> = {
  INVITED: 'Invited',
  ACTIVE: 'Active',
  DEACTIVATED: 'Deactivated',
};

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

  const [confirmingDeactivate, setConfirmingDeactivate] = useState(false);

  const updateMember = useUpdateMember(organizationId, member.id);
  const inviteMember = useInviteMember(organizationId);

  async function saveRoles() {
    const rolesError = roleChoicesError(roleChoices);
    setError(rolesError);
    if (rolesError) return;

    try {
      await updateMember.mutateAsync({ roles: toRoleGrants(roleChoices) });
      setEditing(false);
    } catch (err) {
      setError(errorMessage(err, 'The roles could not be saved. Please try again.'));
    }
  }

  async function changeStatus(status: 'ACTIVE' | 'DEACTIVATED') {
    setError(null);

    try {
      await updateMember.mutateAsync({ status });
    } catch (err) {
      setError(errorMessage(err, 'The change could not be saved. Please try again.'));
    }
    setConfirmingDeactivate(false);
  }

  async function sendInvitationAgain() {
    setError(null);

    const { email, firstName, lastName } = member.user;
    try {
      await inviteMember.mutateAsync({
        email,
        firstName,
        lastName,
        roles: toRoleGrants(toRoleChoices(member.roles)),
      });
    } catch (err) {
      setError(errorMessage(err, 'The invitation could not be sent. Please try again.'));
    }
  }

  const isSelf = currentUserId === member.userId;
  const isActive = member.status === 'ACTIVE';
  // Only the invited person can accept, so a cancelled invitation has no "Reactivate".
  const canChangeStatus = isActive || member.joinedAt !== null;
  const isSaving = updateMember.isPending || inviteMember.isPending;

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
          {STATUS_LABELS[member.status]}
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
        {member.status === 'INVITED' ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" disabled={isSaving} onClick={sendInvitationAgain}>
              {inviteMember.isPending ? 'Sending…' : 'Send again'}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isSaving}
              onClick={() => changeStatus('DEACTIVATED')}
            >
              Cancel invitation
            </Button>
            {inviteMember.isSuccess ? (
              <p role="status" className="w-full text-sm text-muted-foreground">
                Invitation sent again.
              </p>
            ) : null}
          </div>
        ) : canChangeStatus ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isSelf || isSaving}
            title={isSelf ? 'You cannot deactivate your own membership here.' : undefined}
            onClick={() => (isActive ? setConfirmingDeactivate(true) : changeStatus('ACTIVE'))}
          >
            {updateMember.isPending ? 'Saving…' : isActive ? 'Deactivate' : 'Reactivate'}
          </Button>
        ) : null}

        <ConfirmDialog
          open={confirmingDeactivate}
          onOpenChange={setConfirmingDeactivate}
          title={`Deactivate ${member.user.firstName} ${member.user.lastName}?`}
          description="They lose access to this organization right away. You can reactivate them at any time."
          confirmLabel="Deactivate"
          onConfirm={() => changeStatus('DEACTIVATED')}
          isConfirming={updateMember.isPending}
        />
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

  const currentUserId = useCurrentUser().data?.id;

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
