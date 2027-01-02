import type { Metadata } from 'next';
import { MyTalks } from '@/components/my-talks/my-talks';
import { PageHeader } from '@/components/ui/page-header';

export const metadata: Metadata = { title: 'My talks' };

export default function MyTalksPage() {
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="My talks" description="Your sessions, and how the programme introduces you." />
      <MyTalks />
    </div>
  );
}
