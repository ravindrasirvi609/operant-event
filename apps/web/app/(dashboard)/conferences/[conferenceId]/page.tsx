import type { Metadata } from 'next';
import { ConferenceOverview } from '@/components/conferences/conference-overview';

export const metadata: Metadata = { title: 'Conference overview' };

export default async function ConferenceOverviewPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;
  return <ConferenceOverview conferenceId={conferenceId} />;
}
