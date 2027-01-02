import type { Metadata } from 'next';
import { ReviewerRoster } from '@/components/reviewers/reviewer-roster';

export const metadata: Metadata = { title: 'Reviewers' };

export default async function ConferenceReviewersPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;
  return <ReviewerRoster conferenceId={conferenceId} />;
}
