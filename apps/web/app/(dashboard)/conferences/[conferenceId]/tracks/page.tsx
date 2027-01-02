import type { Metadata } from 'next';
import { TrackList } from '@/components/conferences/track-list';

export const metadata: Metadata = { title: 'Tracks' };

export default async function ConferenceTracksPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;

  return <TrackList conferenceId={conferenceId} />;
}
