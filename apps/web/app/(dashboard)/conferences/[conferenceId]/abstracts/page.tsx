import type { Metadata } from 'next';
import { OrganizerAbstractsTable } from '@/components/abstracts/organizer-abstracts-table';

export const metadata: Metadata = { title: 'Abstracts' };

export default async function ConferenceAbstractsPage({
  params,
  searchParams,
}: {
  params: Promise<{ conferenceId: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const { conferenceId } = await params;
  const { status } = await searchParams;
  const initialStatus = status === 'awaiting' ? 'AWAITING_DECISION' : 'ALL';
  return <OrganizerAbstractsTable key={initialStatus} conferenceId={conferenceId} initialStatus={initialStatus} />;
}
