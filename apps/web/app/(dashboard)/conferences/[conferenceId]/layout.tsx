'use client';

import { usePathname } from 'next/navigation';
import { use } from 'react';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { PageHeader } from '@/components/ui/page-header';
import { useConference } from '@/hooks/use-conferences';
import { conferenceNav } from '@/lib/navigation/organizer-nav';

export default function ConferenceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ conferenceId: string }>;
}) {
  const { conferenceId } = use(params);
  const conferenceQuery = useConference(conferenceId);
  const pathname = usePathname();
  const isOverview = pathname === `/conferences/${conferenceId}`;
  // The overview and the pages about one item bring their own heading.
  const section = conferenceNav(conferenceId, () => true)
    .flatMap((group) => group.items)
    .find((item) => item.href === pathname);

  return (
    <AsyncBoundary query={conferenceQuery}>
      {(conference) => (
        <div className="space-y-6">
          {conference.status === 'DRAFT' && !isOverview ? (
            <p className="rounded-lg bg-warning/10 px-4 py-2.5 text-sm text-warning">
              Draft: participants can&apos;t see this conference yet.
            </p>
          ) : null}
          {section && !isOverview ? <PageHeader title={section.label} /> : null}
          {children}
        </div>
      )}
    </AsyncBoundary>
  );
}
