'use client';

import { FileX, UserPlus } from 'lucide-react';
import { AbstractContent } from '@/components/abstracts/abstract-content';
import { AbstractReviews } from '@/components/abstracts/abstract-reviews';
import { AbstractStatusBadge } from '@/components/abstracts/abstract-status-badge';
import { ForceSubmitButton } from '@/components/abstracts/force-submit-button';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { ButtonLink } from '@/components/ui/button-link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { useConferenceCan } from '@/hooks/use-conference-can';
import { useOrganizerAbstract } from '@/hooks/use-organizer-abstracts';
import { preferenceLabel, SUBMISSION_TYPE_LABELS } from '@/lib/abstracts/labels';
import { PERMISSIONS } from '@/lib/api/permissions';
import { formatDateTime } from '@/lib/format/date';

export function AbstractDetail({ conferenceId, abstractId }: { conferenceId: string; abstractId: string }) {
  const abstractQuery = useOrganizerAbstract(conferenceId, abstractId);
  const can = useConferenceCan(conferenceId);

  return (
    <AsyncBoundary query={abstractQuery} isEmpty={(abstract) => !abstract} empty={<AbstractNotFound />}>
      {(abstract) => (
        <div className="space-y-6">
          <PageHeader
            title={abstract.title}
            badge={<AbstractStatusBadge status={abstract.status} />}
            description={abstract.submissionNumber ?? 'No submission number yet'}
            actions={
              <>
                {abstract.status === 'DRAFT' && can(PERMISSIONS.ABSTRACT_OVERRIDE_DEADLINE) ? (
                  <ForceSubmitButton conferenceId={conferenceId} abstractId={abstract.id} />
                ) : null}
                {!['DRAFT', 'WITHDRAWN'].includes(abstract.status) && can(PERMISSIONS.REVIEW_ASSIGNMENT_MANAGE) ? (
                  <ButtonLink
                    variant="outline"
                    href={`/conferences/${conferenceId}/review-assignments?abstract=${abstract.id}`}
                  >
                    <UserPlus aria-hidden="true" /> Assign reviewer
                  </ButtonLink>
                ) : null}
                {can(PERMISSIONS.DECISION_RECORD) ? (
                  <ButtonLink href={`/conferences/${conferenceId}/abstracts/${abstract.id}/decision`}>
                    Record decision
                  </ButtonLink>
                ) : null}
              </>
            }
          />

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="space-y-6">
              <AbstractContent
                content={abstract}
                filesPath={`conferences/${conferenceId}/abstracts/${abstract.id}/files`}
              />
              <AbstractReviews conferenceId={conferenceId} abstractId={abstract.id} />
            </div>

            <Card className="max-lg:order-first">
              <CardHeader>
                <CardTitle>
                  <h2>Submission</h2>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="grid grid-cols-2 gap-4 lg:grid-cols-1">
                  <Detail label="Type">{SUBMISSION_TYPE_LABELS[abstract.submissionType]}</Detail>
                  <Detail label="Preferred format">
                    {abstract.presentationPreference ? preferenceLabel(abstract.presentationPreference) : 'None given'}
                  </Detail>
                  <Detail label="Submitted">
                    {abstract.submittedAt ? formatDateTime(abstract.submittedAt) : 'Not submitted yet'}
                  </Detail>
                </dl>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </AsyncBoundary>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium break-words">{children}</dd>
    </div>
  );
}

export function AbstractNotFound() {
  return (
    <EmptyState
      icon={FileX}
      title="Abstract not found"
      description="It may have been deleted, or it belongs to another conference."
    />
  );
}
