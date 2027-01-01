import { RegistrantTable } from '@/components/registrations/registrant-table';

export default async function RegistrantsPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;
  return <RegistrantTable conferenceId={conferenceId} />;
}
