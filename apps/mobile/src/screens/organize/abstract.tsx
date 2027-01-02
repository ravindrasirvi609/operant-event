import { useState } from 'react';
import { View } from 'react-native';
import { errorMessage } from '@/api/errors';
import {
  useAbstractReviews,
  useAssignReviewer,
  useConferenceAbstract,
  useConflictCheck,
  useDecide,
  usePermissions,
  useReviewers,
} from '@/api/organizer';
import { DECISIONS, type AbstractAssignment, type Decision } from '@/api/types';
import { AbstractContent } from '@/components/abstract-content';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Choices } from '@/components/choices';
import { DateField } from '@/components/date-field';
import { TextField } from '@/components/field';
import { Notice } from '@/components/notice';
import { QueryScreen, queryFallback } from '@/components/query-view';
import { ReviewSummary } from '@/components/review-summary';
import { Row, Section } from '@/components/section';
import { SelectField } from '@/components/select-field';
import { Text } from '@/components/text';
import { optional } from '@/lib/form';
import { ABSTRACT_STATUS, ASSIGNMENT_STATUS, DECISION, optionsOf, SUBMISSION_TYPE } from '@/lib/labels';
import { PERMISSIONS } from '@/lib/permissions';
import { useOrganization } from '@/session/organization-provider';
import { spacing } from '@/theme';
import { isWaitingForDecision } from './abstract-filters';

interface Ids {
  conferenceId: string;
  abstractId: string;
}

export function OrganizerAbstractScreen({ conferenceId, abstractId }: Ids) {
  const organizationId = useOrganization().active?.id;
  const query = useConferenceAbstract(conferenceId, abstractId);
  const reviews = useAbstractReviews(conferenceId, abstractId);
  const { can } = usePermissions(conferenceId);

  return (
    <QueryScreen query={query} refresh={() => Promise.all([query.refetch(), reviews.refetch()])}>
      {(abstract) => (
        <>
          <View style={{ gap: spacing.md }}>
            <Badge {...ABSTRACT_STATUS[abstract.status]} />
            <Text variant="title" selectable>
              {abstract.title}
            </Text>
            <Text color="muted">
              {[abstract.submissionNumber, SUBMISSION_TYPE[abstract.submissionType]]
                .filter(Boolean)
                .join(', ')}
            </Text>
          </View>

          <AbstractContent
            content={abstract}
            filesPath={`conferences/${conferenceId}/abstracts/${abstractId}/files`}
            organizationId={organizationId}
          />

          <Reviews assignments={reviews.data ?? []} />

          {can(PERMISSIONS.REVIEW_ASSIGNMENT_MANAGE) &&
          can(PERMISSIONS.REVIEWER_MANAGE) &&
          isWaitingForDecision(abstract) ? (
            <AssignReviewer
              conferenceId={conferenceId}
              abstractId={abstractId}
              assignments={reviews.data ?? []}
            />
          ) : null}

          {can(PERMISSIONS.DECISION_RECORD) && isWaitingForDecision(abstract) ? (
            <DecisionForm conferenceId={conferenceId} abstractId={abstractId} />
          ) : null}
        </>
      )}
    </QueryScreen>
  );
}

const nameOf = ({ user }: AbstractAssignment['reviewer']) =>
  [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email;

function Reviews({ assignments }: { assignments: AbstractAssignment[] }) {
  const open = assignments.filter(({ review }) => !review);
  return (
    <>
      {assignments.map(({ id, reviewer, review }) =>
        review ? <ReviewSummary key={id} review={review} title={`Review by ${nameOf(reviewer)}`} /> : null,
      )}
      <Section title="Reviews not in yet">
        {open.map(({ id, reviewer, status }) => (
          <Row key={id} title={nameOf(reviewer)} end={<Badge {...ASSIGNMENT_STATUS[status]} />} />
        ))}
      </Section>
    </>
  );
}

function AssignReviewer({
  conferenceId,
  abstractId,
  assignments,
}: Ids & { assignments: AbstractAssignment[] }) {
  const reviewers = useReviewers(conferenceId);
  const assign = useAssignReviewer(conferenceId, abstractId);
  const [reviewerId, setReviewerId] = useState<string>();
  const [dueDate, setDueDate] = useState<string>();
  const conflict = useConflictCheck(conferenceId, abstractId, reviewerId).data;

  const assigned = new Set(assignments.map((assignment) => assignment.reviewerId));
  const active = reviewers.data?.filter(({ status }) => status === 'ACTIVE') ?? [];
  const options = active
    .filter(({ id }) => !assigned.has(id))
    .map((reviewer) => ({
      value: reviewer.id,
      label: nameOf(reviewer),
      detail: [reviewer.profile?.institution, reviewer.profile?.expertise.join(', ')]
        .filter(Boolean)
        .join('\n'),
    }));

  return (
    <View style={{ gap: spacing.lg }}>
      <Text variant="title">Assign a reviewer</Text>
      {assign.isSuccess ? <Notice tone="success">Reviewer assigned.</Notice> : null}
      {assign.isError ? <Notice tone="danger">{errorMessage(assign.error)}</Notice> : null}
      {options.length > 0 || reviewerId ? (
        <>
          <SelectField label="Reviewer" options={options} value={reviewerId} onChange={setReviewerId} />
          {conflict?.hasConflict ? (
            <Notice tone="warning">{`Possible conflict of interest: ${conflict.reasons.join(' ')}`}</Notice>
          ) : null}
          <DateField label="Due date (optional)" value={dueDate} onChange={setDueDate} minimum={new Date()} />
          <Button
            title="Assign reviewer"
            variant="secondary"
            disabled={!reviewerId}
            loading={assign.isPending}
            onPress={() =>
              reviewerId &&
              assign.mutate({ reviewerId, dueDate }, { onSuccess: () => setReviewerId(undefined) })
            }
          />
        </>
      ) : reviewers.data ? (
        <Text variant="small" color="muted">
          {active.length > 0
            ? 'Every reviewer of this event already has this abstract. Add more on the website.'
            : 'This event has no reviewers yet. Add them on the website.'}
        </Text>
      ) : (
        queryFallback(reviewers)
      )}
    </View>
  );
}

const EFFECT: Record<Decision, { hint: string; reason: string; done: string }> = {
  ACCEPTED: {
    hint: 'The author is notified.',
    reason: 'Private note (optional)',
    done: 'Accept abstract',
  },
  REVISION_REQUIRED: {
    hint: 'The author gets your reason, and can edit and submit again.',
    reason: 'What should change',
    done: 'Ask for revision',
  },
  WAITLISTED: {
    hint: 'The author is notified, with your reason if you give one.',
    reason: 'Reason for the author (optional)',
    done: 'Waitlist abstract',
  },
  REJECTED: {
    hint: 'The author is notified, with your reason if you give one.',
    reason: 'Reason for the author (optional)',
    done: 'Reject abstract',
  },
};

function DecisionForm({ conferenceId, abstractId }: Ids) {
  const decide = useDecide(conferenceId, abstractId);
  const [decision, setDecision] = useState<Decision>();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();

  function submit() {
    if (!decision) {
      return;
    }
    const isMissing = decision === 'REVISION_REQUIRED' && !reason.trim();
    setError(isMissing ? 'Tell the author what to change.' : undefined);
    if (!isMissing) {
      decide.mutate({ decision, reason: optional(reason) });
    }
  }

  return (
    <View style={{ gap: spacing.lg }}>
      <Text variant="title">Decision</Text>
      <Choices
        label="What happens with this abstract?"
        options={optionsOf(DECISION, DECISIONS).map((option) => ({
          ...option,
          detail: option.value === decision ? EFFECT[option.value].hint : undefined,
        }))}
        selected={decision ? [decision] : []}
        onToggle={(value) => {
          setDecision(value);
          setError(undefined);
        }}
      />
      {decision ? (
        <>
          <TextField
            label={EFFECT[decision].reason}
            multiline
            value={reason}
            onChangeText={setReason}
            error={error}
          />
          {decide.isError ? <Notice tone="danger">{errorMessage(decide.error)}</Notice> : null}
          <Button title={EFFECT[decision].done} loading={decide.isPending} onPress={submit} />
        </>
      ) : null}
    </View>
  );
}
