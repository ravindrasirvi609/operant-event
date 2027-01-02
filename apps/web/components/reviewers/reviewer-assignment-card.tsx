import { StatusBadge } from '@/components/ui/status-badge';
import { ABSTRACT_STATUS_LABELS, SUBMISSION_TYPE_LABELS } from '@/lib/abstracts/labels';
import { ASSIGNMENT_STATUSES, RECOMMENDATION_LABELS } from '@/lib/reviewers/summary';
import type { ReviewAssignmentProjection } from '@/lib/reviewers/types';
import { formatDate } from '@/lib/format/date';

/** Names no author: AbstractContent does, when the review is open. */
export function ReviewerAssignmentCard({ assignment }: { assignment: ReviewAssignmentProjection }) {
  const status = ASSIGNMENT_STATUSES[assignment.status];
  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-medium">{assignment.abstract.title}</h3>
        <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
      </div>
      <dl className="grid grid-cols-2 gap-1 text-xs text-muted-foreground">
        <dt>Submission type</dt>
        <dd>{SUBMISSION_TYPE_LABELS[assignment.abstract.submissionType]}</dd>
        <dt>Abstract status</dt>
        <dd>{ABSTRACT_STATUS_LABELS[assignment.abstract.status]}</dd>
        <dt>Due date</dt>
        <dd>{assignment.dueDate ? formatDate(assignment.dueDate) : 'No due date'}</dd>
      </dl>
      {assignment.review ? (
        <div className="rounded-md bg-muted/50 p-2 text-xs">
          <span className="font-medium">Your submitted recommendation: </span>
          {RECOMMENDATION_LABELS[assignment.review.recommendation]}
        </div>
      ) : null}
    </div>
  );
}
