import type { Metadata } from 'next';
import { ConferenceSettings } from '@/components/conferences/conference-settings';

export const metadata: Metadata = { title: 'Conference settings' };

export default async function ConferenceSettingsPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;
  return <ConferenceSettings conferenceId={conferenceId} />;
}
