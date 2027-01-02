'use client';

import { useRouter } from 'next/navigation';
import { AbstractNotFound } from '@/components/abstracts/abstract-detail';
import { AbstractReviews } from '@/components/abstracts/abstract-reviews';
import { AbstractStatusBadge } from '@/components/abstracts/abstract-status-badge';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { DecisionForm } from '@/components/reviewers/decision-form';
import { PageHeader } from '@/components/ui/page-header';
import { useOrganizerAbstract } from '@/hooks/use-organizer-abstracts';

export function AbstractDecision({ conferenceId, abstractId }: { conferenceId: string; abstractId: string }) {
  const router = useRouter();
  const abstractQuery = useOrganizerAbstract(conferenceId, abstractId);

  return (
    <AsyncBoundary query={abstractQuery} isEmpty={(abstract) => !abstract} empty={<AbstractNotFound />}>
      {(abstract) => (
        <div className="space-y-6">
          <PageHeader
            title="Record decision"
            badge={<AbstractStatusBadge status={abstract.status} />}
            description={abstract.title}
          />
          {abstract.status === 'DRAFT' || abstract.status === 'WITHDRAWN' ? (
            <p className="rounded-lg bg-warning/10 px-4 py-2.5 text-sm text-warning">
              {abstract.status === 'DRAFT'
                ? "The author hasn't submitted this abstract yet."
                : 'The author has withdrawn this abstract.'}
            </p>
          ) : null}
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <DecisionForm
              abstractId={abstractId}
              onDone={() => router.push(`/conferences/${conferenceId}/abstracts/${abstractId}`)}
            />
            <AbstractReviews conferenceId={conferenceId} abstractId={abstractId} summaryOnly />
          </div>
        </div>
      )}
    </AsyncBoundary>
  );
}
