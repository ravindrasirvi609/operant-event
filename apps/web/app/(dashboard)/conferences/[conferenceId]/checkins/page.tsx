import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { CheckinDashboard } from '@/components/checkin/checkin-dashboard';

export const metadata: Metadata = { title: 'Check-ins' };

export default async function CheckinsPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;
  return (
    <div className="space-y-4">
      <Button render={<Link href={`/checkin/${conferenceId}`} />}>Open scanner</Button>
      <CheckinDashboard conferenceId={conferenceId} />
    </div>
  );
}
