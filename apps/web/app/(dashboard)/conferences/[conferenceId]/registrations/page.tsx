import type { Metadata } from 'next';
import { RegistrantTable } from '@/components/registrations/registrant-table';

export const metadata: Metadata = { title: 'Registrants' };

export default async function RegistrantsPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;
  return <RegistrantTable conferenceId={conferenceId} />;
}
