'use client';

import { AsyncBoundary } from '@/components/query/async-boundary';
import { Button } from '@/components/ui/button';
import { useAnswerInvitation, useInvitations } from '@/hooks/use-invitations';
import { formatDate } from '@/lib/format/date';

export function InvitationList() {
  const invitationsQuery = useInvitations();
  const answerInvitation = useAnswerInvitation();

  return (
    <div className="max-w-2xl space-y-4">
      {answerInvitation.isError ? (
        <p role="alert" className="text-sm text-destructive">
          {answerInvitation.error.message}
        </p>
      ) : null}
      <AsyncBoundary
        query={invitationsQuery}
        empty={<p className="text-sm text-muted-foreground">You have no pending invitations.</p>}
      >
        {(invitations) => (
          <ul className="space-y-3">
            {invitations.map((invitation) => (
              <li
                key={invitation.id}
                className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium">{invitation.organization.name}</p>
                  <p className="text-sm text-muted-foreground">
                    Invited you as {invitation.roles.join(', ') || 'a member'} on{' '}
                    {formatDate(invitation.invitedAt)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={answerInvitation.isPending}
                    onClick={() => answerInvitation.mutate({ invitationId: invitation.id, answer: 'accept' })}
                  >
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={answerInvitation.isPending}
                    onClick={() => answerInvitation.mutate({ invitationId: invitation.id, answer: 'decline' })}
                  >
                    Decline
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </AsyncBoundary>
    </div>
  );
}
