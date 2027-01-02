import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { CheckinDashboard } from '@/components/checkin/checkin-dashboard';

export const metadata: Metadata = { title: 'Check-ins' };

export default async function CheckinsPage({ params }: { params: Promise<{ conferenceId: string }> }) {
  const { conferenceId } = await params;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Check-ins</h2>
        <Button render={<Link href={`/checkin/${conferenceId}`} />}>Open scanner</Button>
      </div>
      <CheckinDashboard conferenceId={conferenceId} />
    </div>
  );
}
