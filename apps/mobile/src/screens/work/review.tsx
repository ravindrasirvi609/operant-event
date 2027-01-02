import { useState } from 'react';
import { View } from 'react-native';
import { useAnswerAssignment, useAssignedAbstract, useMyAssignments, useSendReview } from '@/api/abstracts';
import { errorMessage } from '@/api/errors';
import { RECOMMENDATIONS, type MyAssignment, type Recommendation } from '@/api/types';
import { AbstractContent } from '@/components/abstract-content';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Choices, Rating } from '@/components/choices';
import { EmptyState } from '@/components/empty-state';
import { TextField } from '@/components/field';
import { Notice } from '@/components/notice';
import { QueryScreen, queryFallback } from '@/components/query-view';
import { ReviewSummary, SCORES } from '@/components/review-summary';
import { Text } from '@/components/text';
import { confirm } from '@/lib/confirm';
import { hasErrors, optional, type Errors } from '@/lib/form';
import { formatDateOnly } from '@/lib/format';
import { ASSIGNMENT_STATUS, optionsOf, RECOMMENDATION, SUBMISSION_TYPE } from '@/lib/labels';
import { spacing } from '@/theme';

type ScoreKey = (typeof SCORES)[number]['key'];

export function ReviewScreen({ assignmentId }: { assignmentId: string }) {
  const query = useMyAssignments();
  return (
    <QueryScreen query={query}>
      {(assignments) => {
        const assignment = assignments.find(({ id }) => id === assignmentId);
        return assignment ? (
          <Assignment assignment={assignment} />
        ) : (
          <EmptyState icon="review" title="This review isn't assigned to you">
            The organizer may have given it to somebody else.
          </EmptyState>
        );
      }}
    </QueryScreen>
  );
}

function Assignment({ assignment }: { assignment: MyAssignment }) {
  const { id, abstract, conferenceName, dueDate, review, status } = assignment;
  const isOpen = status !== 'DECLINED' && status !== 'CANCELLED';
  const content = useAssignedAbstract(id, isOpen);

  return (
    <>
      <View style={{ gap: spacing.md }}>
        <Badge {...ASSIGNMENT_STATUS[review ? 'COMPLETED' : status]} />
        <Text variant="title" selectable>
          {abstract.title}
        </Text>
        <Text color="muted">
          {[
            conferenceName,
            SUBMISSION_TYPE[abstract.submissionType],
            !review && dueDate ? `Due ${formatDateOnly(dueDate)}` : null,
          ]
            .filter(Boolean)
            .join('\n')}
        </Text>
      </View>
      {isOpen ? (
        content.data ? (
          <AbstractContent content={content.data} filesPath={`review-assignments/${id}/abstract/files`} />
        ) : (
          queryFallback(content)
        )
      ) : (
        <Notice>You no longer have to review this abstract.</Notice>
      )}
      {review ? (
        <ReviewSummary review={review} title="Your review" />
      ) : isOpen ? (
        <ReviewForm assignmentId={id} />
      ) : null}
    </>
  );
}

function ReviewForm({ assignmentId }: { assignmentId: string }) {
  const send = useSendReview(assignmentId);
  const answer = useAnswerAssignment(assignmentId);
  const [scores, setScores] = useState<Partial<Record<ScoreKey, number>>>({});
  const [recommendation, setRecommendation] = useState<Recommendation>();
  const [commentsToAuthor, setCommentsToAuthor] = useState('');
  const [privateComments, setPrivateComments] = useState('');
  const [errors, setErrors] = useState<Errors<ScoreKey | 'recommendation'>>({});

  async function submit() {
    const found: typeof errors = { recommendation: recommendation ? undefined : 'Choose one.' };
    for (const { key } of SCORES) {
      found[key] = scores[key] ? undefined : 'Choose a score.';
    }
    setErrors(found);
    if (hasErrors(found) || !recommendation) {
      return;
    }
    const sure = await confirm({
      title: 'Send this review?',
      message: 'You cannot change it afterwards.',
      action: 'Send review',
    });
    if (sure) {
      send.mutate({
        ...(scores as Record<ScoreKey, number>),
        recommendation,
        commentsToAuthor: optional(commentsToAuthor),
        privateComments: optional(privateComments),
      });
    }
  }

  async function stepBack(reason: 'decline' | 'declare-conflict') {
    const sure = await confirm({
      title: reason === 'decline' ? 'Decline this review?' : 'Declare a conflict of interest?',
      message: 'The organizer finds another reviewer. This cannot be undone.',
      action: reason === 'decline' ? 'Decline' : 'Declare conflict',
      destructive: true,
    });
    if (sure) {
      answer.mutate(reason);
    }
  }

  return (
    <View style={{ gap: spacing.xl }}>
      <Text variant="title">Your review</Text>
      {SCORES.map(({ key, label }) => (
        <Rating
          key={key}
          label={label}
          low="Weak"
          high="Excellent"
          value={scores[key]}
          error={errors[key]}
          onChange={(score) => setScores((current) => ({ ...current, [key]: score }))}
        />
      ))}
      <Choices
        label="Recommendation"
        options={optionsOf(RECOMMENDATION, RECOMMENDATIONS)}
        selected={recommendation ? [recommendation] : []}
        onToggle={setRecommendation}
        error={errors.recommendation}
      />
      <TextField
        label="Comments for the author (optional)"
        hint="The author can read this."
        multiline
        value={commentsToAuthor}
        onChangeText={setCommentsToAuthor}
      />
      <TextField
        label="Private comments (optional)"
        hint="Only for the organizer. The author never sees this."
        multiline
        value={privateComments}
        onChangeText={setPrivateComments}
      />
      {hasErrors(errors) ? (
        <Notice tone="danger">Some scores or the recommendation are missing.</Notice>
      ) : null}
      {send.isError ? <Notice tone="danger">{errorMessage(send.error)}</Notice> : null}
      {answer.isError ? <Notice tone="danger">{errorMessage(answer.error)}</Notice> : null}
      <Button
        title="Send review"
        loading={send.isPending}
        disabled={answer.isPending}
        onPress={() => void submit()}
      />
      <View style={{ gap: spacing.sm }}>
        <Button
          title="I have a conflict of interest"
          variant="secondary"
          disabled={answer.isPending || send.isPending}
          onPress={() => void stepBack('declare-conflict')}
        />
        <Button
          title="Decline this review"
          variant="danger"
          disabled={answer.isPending || send.isPending}
          onPress={() => void stepBack('decline')}
        />
      </View>
    </View>
  );
}
