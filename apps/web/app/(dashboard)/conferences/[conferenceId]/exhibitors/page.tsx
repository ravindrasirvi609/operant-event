import type { Metadata } from 'next';
import { ExhibitorForm } from '@/components/exhibitors/exhibitor-form';
import { ExhibitorTable } from '@/components/exhibitors/exhibitor-table';

export const metadata: Metadata = { title: 'Exhibitors' };

export default async function ExhibitorsPage({
  params,
}: {
  params: Promise<{ conferenceId: string }>;
}) {
  const { conferenceId } = await params;

  return (
    <div className="w-full min-w-0 max-w-none space-y-6">
      <section className="w-full min-w-0">
        <ExhibitorTable conferenceId={conferenceId} />
      </section>

      <section className="w-full min-w-0 rounded-2xl border bg-card p-4 shadow-sm sm:p-6">
        <ExhibitorForm conferenceId={conferenceId} />
      </section>
    </div>
  );
}
