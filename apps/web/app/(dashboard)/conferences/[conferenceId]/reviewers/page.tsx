import type { Metadata } from 'next';
import { ReviewerRoster } from '@/components/reviewers/reviewer-roster';

export const metadata: Metadata = { title: 'Reviewers' };

export default function ConferenceReviewersPage() {
  return <ReviewerRoster />;
}
