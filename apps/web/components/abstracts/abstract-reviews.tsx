'use client';

import { AsyncBoundary } from '@/components/query/async-boundary';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { useAbstractReviews } from '@/hooks/use-review-assignments';
import { formatDateTime } from '@/lib/format/date';
import { ASSIGNMENT_STATUSES, personName, RECOMMENDATION_LABELS, summarizeReviews } from '@/lib/reviewers/summary';
import type { AbstractReviewAssignment, Review } from '@/lib/reviewers/types';

const SCORES = [
  ['Overall', 'overallScore'],
  ['Originality', 'originalityScore'],
  ['Methodology', 'methodologyScore'],
  ['Significance', 'significanceScore'],
  ['Presentation', 'presentationScore'],
] as const satisfies [string, keyof Review][];

/** What the reviewers said: a summary, then each review unless `summaryOnly`. */
export function AbstractReviews({
  conferenceId,
  abstractId,
  summaryOnly = false,
}: {
  conferenceId: string;
  abstractId: string;
  summaryOnly?: boolean;
}) {
  const reviewsQuery = useAbstractReviews(conferenceId, abstractId);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Reviews</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <AsyncBoundary
          query={reviewsQuery}
          empty={<p className="text-muted-foreground">No reviewers have been assigned to this abstract.</p>}
        >
          {(assignments) => (
            <div className="space-y-5">
              <Summary assignments={assignments} />
              {summaryOnly ? null : (
                <ul className="divide-y border-t">
                  {assignments.map((assignment) => (
                    <ReviewItem key={assignment.id} assignment={assignment} />
                  ))}
                </ul>
              )}
            </div>
          )}
        </AsyncBoundary>
      </CardContent>
    </Card>
  );
}

function Summary({ assignments }: { assignments: AbstractReviewAssignment[] }) {
  const { expected, received, averageScore, recommendations } = summarizeReviews(assignments);
  return (
    <dl className="flex flex-wrap gap-x-10 gap-y-3">
      <div>
        <dt className="text-muted-foreground">Received</dt>
        <dd className="mt-0.5 font-medium tabular-nums">
          {received} of {expected}
        </dd>
      </div>
      {averageScore === null ? null : (
        <div>
          <dt className="text-muted-foreground">Average score</dt>
          <dd className="mt-0.5 font-medium tabular-nums">{averageScore.toFixed(1)} out of 5</dd>
        </div>
      )}
      {recommendations.length > 0 ? (
        <div>
          <dt className="text-muted-foreground">Recommendations</dt>
          <dd className="mt-0.5 font-medium">
            {recommendations.map(([value, count]) => `${count} ${RECOMMENDATION_LABELS[value].toLowerCase()}`).join(', ')}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

function ReviewItem({ assignment }: { assignment: AbstractReviewAssignment }) {
  const { reviewer, review } = assignment;
  const status = ASSIGNMENT_STATUSES[assignment.status];
  const name = personName(reviewer?.user);

  return (
    <li className="space-y-4 py-5 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-medium break-words">{name}</h3>
          {reviewer?.user && reviewer.user.email !== name ? (
            <p className="break-all text-muted-foreground">{reviewer.user.email}</p>
          ) : null}
        </div>
        <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
      </div>

      {review ? (
        <>
          {review.recommendation ? (
            <p>
              Recommends <span className="font-medium">{RECOMMENDATION_LABELS[review.recommendation].toLowerCase()}</span>
            </p>
          ) : null}
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-5">
            {SCORES.map(([label, key]) =>
              review[key] == null ? null : (
                <div key={key}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-medium tabular-nums">{review[key]} / 5</dd>
                </div>
              ),
            )}
          </dl>
          <Comments title="Comments to the author" text={review.commentsToAuthor} />
          <Comments title="Private comments for organizers" text={review.privateComments} />
          {review.submittedAt ? (
            <p className="text-muted-foreground">Submitted {formatDateTime(review.submittedAt)}</p>
          ) : null}
        </>
      ) : null}
    </li>
  );
}

function Comments({ title, text }: { title: string; text: string | null }) {
  return text ? (
    <div>
      <h4 className="text-muted-foreground">{title}</h4>
      <p className="mt-1 max-w-prose leading-6 break-words whitespace-pre-wrap">{text}</p>
    </div>
  ) : null;
}
