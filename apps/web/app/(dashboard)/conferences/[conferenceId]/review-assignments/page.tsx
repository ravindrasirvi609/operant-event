import type { Metadata } from 'next';
import { AssignmentBoard } from '@/components/reviewers/assignment-board';

export const metadata: Metadata = { title: 'Review assignments' };

export default async function ConferenceReviewAssignmentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ conferenceId: string }>;
  searchParams: Promise<{ abstract?: string }>;
}) {
  const { conferenceId } = await params;
  const { abstract } = await searchParams;
  return <AssignmentBoard key={abstract} conferenceId={conferenceId} initialAbstractId={abstract} />;
}
