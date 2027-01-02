'use client';

import { use, useState } from 'react';
import { toast } from 'sonner';
import { AbstractContent } from '@/components/abstracts/abstract-content';
import { ReviewerAssignmentCard } from '@/components/reviewers/reviewer-assignment-card';
import { ReviewScoreForm } from '@/components/reviewers/review-score-form';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { useDeclareConflict, useDeclineAssignment, useMyReviewAbstract, useMyReviewAssignment, useSubmitReview } from '@/hooks/use-my-reviews';
import { errorMessage } from '@/lib/api/error-message';

const REVIEWABLE_STATUSES = new Set(['PENDING', 'IN_PROGRESS', 'OVERDUE']);
const CLOSED_STATUSES = new Set(['DECLINED', 'CANCELLED']);
const DECIDABLE_STATUSES = new Set(['PENDING', 'IN_PROGRESS']);

export default function MyReviewAssignmentPage({ params }: { params: Promise<{ assignmentId: string }> }) {
  const { assignmentId } = use(params);
  const assignmentQuery = useMyReviewAssignment(assignmentId);
  const declineAssignment = useDeclineAssignment();
  const declareConflict = useDeclareConflict();
  const submitReview = useSubmitReview(assignmentId);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  return (
    <AsyncBoundary
      query={assignmentQuery}
      isEmpty={(assignment) => !assignment}
      empty={<p className="text-sm text-muted-foreground">Assignment not found.</p>}
    >
      {(assignment) => {
        const a = assignment!;
        const canReview = REVIEWABLE_STATUSES.has(a.status) && !a.review;
        const canDecide = DECIDABLE_STATUSES.has(a.status);

        return (
          <div className="max-w-2xl space-y-6">
            <h1 className="text-xl font-semibold">Review an abstract</h1>
            <ReviewerAssignmentCard assignment={a} />
            {CLOSED_STATUSES.has(a.status) ? null : <SubmittedAbstract assignmentId={assignmentId} />}

            {canDecide ? (
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setDeclineOpen(true)}>
                  Decline
                </Button>
                <Button variant="outline" onClick={() => setConflictOpen(true)}>
                  Declare conflict of interest
                </Button>
              </div>
            ) : null}

            {canReview ? (
              <div className="space-y-3 border-t pt-6">
                <h2 className="text-sm font-semibold">Submit your review</h2>
                {submitError ? (
                  <p role="alert" className="text-sm text-destructive">
                    {submitError}
                  </p>
                ) : null}
                <ReviewScoreForm
                  isSubmitting={submitReview.isPending}
                  onSubmit={async (values) => {
                    setSubmitError(null);
                    try {
                      await submitReview.mutateAsync(values);
                    } catch (error) {
                      setSubmitError(errorMessage(error, 'The review was not submitted. Try again.'));
                    }
                  }}
                />
              </div>
            ) : null}

            <ConfirmDialog
              open={declineOpen}
              onOpenChange={setDeclineOpen}
              title="Decline this assignment?"
              description="This is one-way from your side — only a chair can reassign it afterward."
              confirmLabel="Decline"
              isConfirming={declineAssignment.isPending}
              onConfirm={() =>
                declineAssignment.mutate(assignmentId, {
                  onSuccess: () => setDeclineOpen(false),
                  onError: (error) => toast.error(errorMessage(error, 'The assignment was not declined. Try again.')),
                })
              }
            />
            <ConfirmDialog
              open={conflictOpen}
              onOpenChange={setConflictOpen}
              title="Declare a conflict of interest?"
              description="This is one-way from your side — only a chair can reassign it afterward."
              confirmLabel="Declare conflict"
              isConfirming={declareConflict.isPending}
              onConfirm={() =>
                declareConflict.mutate(assignmentId, {
                  onSuccess: () => setConflictOpen(false),
                  onError: (error) => toast.error(errorMessage(error, 'The conflict was not declared. Try again.')),
                })
              }
            />
          </div>
        );
      }}
    </AsyncBoundary>
  );
}

function SubmittedAbstract({ assignmentId }: { assignmentId: string }) {
  return (
    <AsyncBoundary query={useMyReviewAbstract(assignmentId)}>
      {(content) => <AbstractContent content={content} filesPath={`review-assignments/${assignmentId}/abstract/files`} />}
    </AsyncBoundary>
  );
}
