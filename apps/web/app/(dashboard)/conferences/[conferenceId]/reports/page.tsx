
'use client';

import { use } from 'react';
import { DashboardTabs } from '@/components/reports/dashboard-tabs';

export default function ReportsPage({
  params,
}: {
  params: Promise<{ conferenceId: string }>;
}) {
  const { conferenceId } = use(params);

  return (
    <div className="w-full min-w-0 space-y-6">
      <section className="min-w-0 rounded-xl border bg-card p-3 shadow-sm sm:p-5">
        <DashboardTabs conferenceId={conferenceId} />
      </section>
    </div>
  );
}
