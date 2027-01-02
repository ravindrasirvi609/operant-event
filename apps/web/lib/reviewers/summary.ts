import type { StatusTone } from '@/components/ui/status-badge';
import type {
  AbstractReviewAssignment,
  ReviewAssignmentStatus,
  ReviewerUser,
  ReviewRecommendation,
} from '@/lib/reviewers/types';

export const RECOMMENDATION_LABELS: Record<ReviewRecommendation, string> = {
  ACCEPT: 'Accept',
  MINOR_REVISION: 'Minor revision',
  MAJOR_REVISION: 'Major revision',
  REJECT: 'Reject',
};

export const ASSIGNMENT_STATUSES: Record<ReviewAssignmentStatus, { label: string; tone: StatusTone }> = {
  PENDING: { label: 'Not started', tone: 'neutral' },
  IN_PROGRESS: { label: 'In progress', tone: 'info' },
  COMPLETED: { label: 'Completed', tone: 'success' },
  DECLINED: { label: 'Declined', tone: 'warning' },
  OVERDUE: { label: 'Overdue', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};

export const personName = (user?: ReviewerUser) =>
  [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || 'Reviewer';

/** What the reviewers say so far. Declined and cancelled assignments are no longer expected. */
export function summarizeReviews(assignments: AbstractReviewAssignment[]) {
  const reviews = assignments.flatMap(({ review }) => (review ? [review] : []));
  const expected = assignments.filter(({ status, review }) => review || !['DECLINED', 'CANCELLED'].includes(status));
  const counts = new Map<ReviewRecommendation, number>();
  for (const { recommendation } of reviews) {
    counts.set(recommendation, (counts.get(recommendation) ?? 0) + 1);
  }
  return {
    expected: expected.length,
    received: reviews.length,
    averageScore: reviews.length
      ? reviews.reduce((sum, { overallScore }) => sum + overallScore, 0) / reviews.length
      : null,
    recommendations: [...counts],
  };
}
