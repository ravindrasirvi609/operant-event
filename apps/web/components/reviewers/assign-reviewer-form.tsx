'use client';

import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { ComboboxField } from '@/components/ui/combobox-field';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { useActiveOrganization } from '@/hooks/use-active-organization';
import { useOrganizerAbstracts } from '@/hooks/use-organizer-abstracts';
import { useAbstractReviews, useAssignReview, useConflictCheck } from '@/hooks/use-review-assignments';
import { useReviewers } from '@/hooks/use-reviewers';
import { ABSTRACT_STATUS_LABELS } from '@/lib/abstracts/labels';
import type { Abstract } from '@/lib/abstracts/types';
import { errorMessage } from '@/lib/api/error-message';
import { personName } from '@/lib/reviewers/summary';
import type { Reviewer } from '@/lib/reviewers/types';

export function AssignReviewerForm({
  conferenceId,
  initialAbstractId,
}: {
  conferenceId: string;
  initialAbstractId: string;
}) {
  const { activeOrgId } = useActiveOrganization();
  const abstractsQuery = useOrganizerAbstracts(conferenceId);
  const reviewersQuery = useReviewers(activeOrgId ?? '');

  return (
    <AsyncBoundary query={abstractsQuery}>
      {(abstracts) => (
        <AsyncBoundary query={reviewersQuery}>
          {(reviewers) => (
            <AssignFields
              conferenceId={conferenceId}
              initialAbstractId={initialAbstractId}
              abstracts={abstracts.filter(({ status }) => status !== 'DRAFT' && status !== 'WITHDRAWN')}
              reviewers={reviewers.filter(({ status }) => status === 'ACTIVE')}
            />
          )}
        </AsyncBoundary>
      )}
    </AsyncBoundary>
  );
}

function AssignFields({
  conferenceId,
  initialAbstractId,
  abstracts,
  reviewers,
}: {
  conferenceId: string;
  initialAbstractId: string;
  abstracts: Abstract[];
  reviewers: Reviewer[];
}) {
  const [abstractId, setAbstractId] = useState(
    abstracts.some(({ id }) => id === initialAbstractId) ? initialAbstractId : '',
  );
  const [reviewerId, setReviewerId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const assignReview = useAssignReview(conferenceId);
  const { data: assignments = [] } = useAbstractReviews(conferenceId, abstractId);
  const { data: conflict } = useConflictCheck(conferenceId, reviewerId, abstractId);
  const assigned = new Set(assignments.map((assignment) => assignment.reviewerId));

  if (abstracts.length === 0) {
    return <p className="text-muted-foreground">There are no submitted abstracts to assign yet.</p>;
  }
  if (reviewers.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 text-muted-foreground">
        There are no active reviewers yet.
        <ButtonLink variant="outline" href={`/conferences/${conferenceId}/reviewers`}>
          Add reviewers
        </ButtonLink>
      </div>
    );
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setShowErrors(true);
    if (!abstractId || !reviewerId) {
      return;
    }
    const name = personName(reviewers.find(({ id }) => id === reviewerId)?.user);
    // A blank date is left out: the API refuses an empty one.
    assignReview.mutate(
      { abstractId, reviewerId, dueDate: dueDate || undefined },
      {
        onSuccess: () => {
          toast.success(`${name} assigned`);
          setReviewerId('');
          setShowErrors(false);
        },
        onError: (error) => toast.error(errorMessage(error, 'The reviewer was not assigned. Try again.')),
      },
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <ComboboxField
        id="assign-abstract"
        label="Abstract"
        placeholder="Search by title or number"
        emptyText="No abstracts match."
        error={showErrors && !abstractId ? 'Choose an abstract.' : undefined}
        value={abstractId}
        onValueChange={(next) => {
          setAbstractId(next);
          setReviewerId('');
          setShowErrors(false);
        }}
        choices={abstracts.map(({ id, title, submissionNumber, status }) => ({
          value: id,
          label: title,
          detail: [submissionNumber, ABSTRACT_STATUS_LABELS[status]].filter(Boolean).join(', '),
        }))}
      />
      <ComboboxField
        id="assign-reviewer"
        label="Reviewer"
        placeholder="Search by name, email or expertise"
        emptyText="No reviewers match."
        error={showErrors && !reviewerId ? 'Choose a reviewer.' : undefined}
        value={reviewerId}
        onValueChange={setReviewerId}
        choices={reviewers.map(({ id, user, profile }) => ({
          value: id,
          label: personName(user),
          detail: assigned.has(id)
            ? 'Already assigned to this abstract'
            : [user?.email, ...(profile?.expertise ?? [])].filter(Boolean).join(', '),
          disabled: assigned.has(id),
        }))}
      />

      {conflict?.hasConflict ? (
        <div role="alert" className="rounded-lg bg-warning/10 px-4 py-3 text-warning">
          <p className="font-medium">Conflict of interest. Choose another reviewer.</p>
          <ul className="mt-1 list-disc pl-5">
            {conflict.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <FormField label="Due date (optional)" htmlFor="assign-due-date">
        <Input
          id="assign-due-date"
          type="date"
          className="sm:w-48"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
        />
      </FormField>

      <Button type="submit" disabled={assignReview.isPending || conflict?.hasConflict}>
        {assignReview.isPending ? 'Assigning…' : 'Assign reviewer'}
      </Button>
    </form>
  );
}
