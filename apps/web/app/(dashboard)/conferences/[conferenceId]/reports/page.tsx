import type { Metadata } from 'next';
import { DashboardTabs } from '@/components/reports/dashboard-tabs';

export const metadata: Metadata = { title: 'Reports' };

export default async function ReportsPage({
  params,
}: {
  params: Promise<{ conferenceId: string }>;
}) {
  const { conferenceId } = await params;

  return (
    <div className="w-full min-w-0 space-y-6">
      <section className="min-w-0 rounded-xl border bg-card p-3 shadow-sm sm:p-5">
        <DashboardTabs conferenceId={conferenceId} />
      </section>
    </div>
  );
}
