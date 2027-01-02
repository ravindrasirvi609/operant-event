import type { Review } from '@/api/types';
import { RECOMMENDATION } from '@/lib/labels';
import { Detail, Section } from './section';

export const SCORES = [
  { key: 'overallScore', label: 'Overall' },
  { key: 'originalityScore', label: 'Originality' },
  { key: 'methodologyScore', label: 'Methodology' },
  { key: 'significanceScore', label: 'Significance' },
  { key: 'presentationScore', label: 'Presentation' },
] as const;

export function ReviewSummary({ review, title }: { review: Review; title: string }) {
  return (
    <Section title={title}>
      <Detail label="Recommendation">{RECOMMENDATION[review.recommendation]}</Detail>
      <Detail label="Scores out of 5">
        {SCORES.map(({ key, label }) => `${label}: ${review[key]}`).join('\n')}
      </Detail>
      {review.commentsToAuthor ? (
        <Detail label="Comments for the author">{review.commentsToAuthor}</Detail>
      ) : null}
      {review.privateComments ? (
        <Detail label="Private comments for the organizer">{review.privateComments}</Detail>
      ) : null}
    </Section>
  );
}
