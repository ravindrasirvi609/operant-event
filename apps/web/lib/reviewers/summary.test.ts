import { expect, it } from 'vitest';
import type { AbstractReviewAssignment } from './types';
import { summarizeReviews } from './summary';

const assignment = (status: string, overallScore?: number, recommendation?: string) =>
  ({ status, review: overallScore ? { overallScore, recommendation } : null }) as unknown as AbstractReviewAssignment;

it('counts reviews received out of those still expected', () => {
  expect(
    summarizeReviews([
      assignment('COMPLETED', 5, 'ACCEPT'),
      assignment('COMPLETED', 4, 'ACCEPT'),
      assignment('PENDING'),
      assignment('DECLINED'),
      assignment('CANCELLED'),
    ]),
  ).toEqual({ expected: 3, received: 2, averageScore: 4.5, recommendations: [['ACCEPT', 2]] });
});

it('has no average before the first review', () => {
  expect(summarizeReviews([assignment('PENDING')]).averageScore).toBeNull();
});
