import type { Metadata } from 'next';
import { SpeakerRoster } from '@/components/program/speaker-roster';

export const metadata: Metadata = { title: 'Speakers' };

export default async function SpeakersPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;
  return <SpeakerRoster conferenceId={conferenceId} />;
}
