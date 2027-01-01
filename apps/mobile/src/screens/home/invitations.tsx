import { View } from 'react-native';
import { useAnswerInvitation, useInvitations } from '@/api/account';
import { errorMessage } from '@/api/errors';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Notice } from '@/components/notice';
import { QueryScreen } from '@/components/query-view';
import { Detail, Section } from '@/components/section';
import { formatDate } from '@/lib/format';
import { spacing } from '@/theme';

export function InvitationsScreen() {
  const query = useInvitations();
  const answer = useAnswerInvitation();
  const isBusy = (id: string, kind: 'accept' | 'decline') =>
    answer.isPending && answer.variables.id === id && answer.variables.answer === kind;

  return (
    <QueryScreen query={query}>
      {(invitations) => (
        <>
          {answer.isError ? <Notice tone="danger">{errorMessage(answer.error)}</Notice> : null}
          {answer.isSuccess && answer.variables.answer === 'accept' ? (
            <Notice tone="success">You joined. The organization is in the Organize tab.</Notice>
          ) : null}
          {invitations.length === 0 ? (
            <EmptyState icon="organize" title="No open invitations">
              When an organizer invites you to their team, you can accept it here.
            </EmptyState>
          ) : null}
          {invitations.map(({ id, organization, roles, invitedAt }) => (
            <Section key={id} title={organization.name}>
              <Detail label="Role">{roles.join(', ')}</Detail>
              <Detail label="Invited">{formatDate(invitedAt)}</Detail>
              <View style={{ flexDirection: 'row', gap: spacing.sm, padding: spacing.lg }}>
                <Button
                  title="Decline"
                  variant="secondary"
                  style={{ flex: 1 }}
                  loading={isBusy(id, 'decline')}
                  disabled={answer.isPending}
                  onPress={() => answer.mutate({ id, answer: 'decline' })}
                />
                <Button
                  title="Accept"
                  style={{ flex: 1 }}
                  loading={isBusy(id, 'accept')}
                  disabled={answer.isPending}
                  onPress={() => answer.mutate({ id, answer: 'accept' })}
                />
              </View>
            </Section>
          ))}
        </>
      )}
    </QueryScreen>
  );
}
