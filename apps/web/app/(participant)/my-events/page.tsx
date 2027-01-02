import type { Metadata } from 'next';
import { MyEvents } from '@/components/my-events/my-events';
import { PageHeader } from '@/components/ui/page-header';

export const metadata: Metadata = { title: 'My events' };

export default function MyEventsPage() {
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="My events" description="What you do at each event, in one place." />
      <MyEvents />
    </div>
  );
}
