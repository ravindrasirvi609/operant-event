'use client';

import { ChevronRight, CircleCheck, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { ConferenceStages } from '@/components/conferences/conference-stages';
import { ConferenceStatusBadge } from '@/components/conferences/conference-status-badge';
import { PublishConferenceButton } from '@/components/conferences/publish-conference-button';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Figure, Figures } from '@/components/ui/figures';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton } from '@/components/ui/skeleton';
import { useConference, useMyConferencePermissions } from '@/hooks/use-conferences';
import { useConferenceOrders } from '@/hooks/use-orders';
import { useOrganization } from '@/hooks/use-organizations';
import { useDashboard } from '@/hooks/use-reports';
import { useReviewDashboard } from '@/hooks/use-review-assignments';
import { formatAmounts } from '@/lib/format/money';
import { hasPermission, PERMISSIONS, type PermissionKey } from '@/lib/api/permissions';
import { attentionItems, countPaymentsToVerify } from '@/lib/conferences/attention';
import type { Conference } from '@/lib/conferences/types';
import { formatEventDates } from '@/lib/events/brand';
import { DASHBOARDS, type AbstractsQuery, type ConferenceOverviewQuery } from '@/lib/reports/types';

type Can = (key: PermissionKey) => boolean;

export function ConferenceOverview({ conferenceId }: { conferenceId: string }) {
  const conferenceQuery = useConference(conferenceId);
  const permissionsQuery = useMyConferencePermissions(conferenceId);

  return (
    <AsyncBoundary query={conferenceQuery}>
      {(conference) => (
        <div className="space-y-8">
          <OverviewHeader
            conference={conference}
            canPublish={hasPermission(permissionsQuery.data ?? [], PERMISSIONS.CONFERENCE_UPDATE)}
          />
          <ConferenceStages status={conference.status} />
          <AsyncBoundary query={permissionsQuery}>
            {(permissions) => {
              const can: Can = (key) => hasPermission(permissions, key);
              return (
                <>
                  {can(PERMISSIONS.REPORT_VIEW) ? <Totals conferenceId={conferenceId} /> : null}
                  <Attention conference={conference} can={can} />
                </>
              );
            }}
          </AsyncBoundary>
        </div>
      )}
    </AsyncBoundary>
  );
}

function OverviewHeader({ conference, canPublish }: { conference: Conference; canPublish: boolean }) {
  const { data: organization } = useOrganization(conference.organizationId);
  const place = [conference.venueName, conference.city, conference.country].filter(Boolean).join(', ');
  const isPublic = !['DRAFT', 'ARCHIVED'].includes(conference.status);

  return (
    <PageHeader
      title={conference.name}
      badge={<ConferenceStatusBadge status={conference.status} />}
      description={
        <>
          <p>{formatEventDates(conference)}</p>
          {place ? <p>{place}</p> : null}
        </>
      }
      actions={
        <>
          {organization && isPublic ? (
            <ButtonLink variant="outline" href={`/events/${organization.slug}/${conference.slug}`}>
              <ExternalLink aria-hidden="true" /> Open public page
            </ButtonLink>
          ) : null}
          {canPublish ? <PublishConferenceButton conferenceId={conference.id} status={conference.status} /> : null}
        </>
      }
    />
  );
}

function Totals({ conferenceId }: { conferenceId: string }) {
  const query = useDashboard<ConferenceOverviewQuery>(conferenceId, DASHBOARDS.CONFERENCE_OVERVIEW);

  return (
    <AsyncBoundary query={query} loading={<Skeleton className="h-24 rounded-xl" />}>
      {(totals) => (
        <Figures className="grid-cols-2 lg:grid-cols-4">
          <Figure label="Registrations" value={totals.totalRegistrations} />
          <Figure label="Abstracts" value={totals.totalAbstracts} />
          <Figure label="Payments collected" value={formatAmounts(totals.revenue)} />
          <Figure label="Check-ins" value={totals.totalCheckins} />
        </Figures>
      )}
    </AsyncBoundary>
  );
}

function Attention({ conference, can }: { conference: Conference; can: Can }) {
  // An empty id keeps a query switched off: nothing is requested that the member may not see.
  const when = (...keys: PermissionKey[]) => (keys.every(can) ? conference.id : '');
  const canPublish = can(PERMISSIONS.CONFERENCE_UPDATE);
  const orders = useConferenceOrders(when(PERMISSIONS.PAYMENT_MANAGE), 'PENDING');
  const abstracts = useDashboard<AbstractsQuery>(
    when(PERMISSIONS.REPORT_VIEW, PERMISSIONS.ABSTRACT_READ),
    DASHBOARDS.ABSTRACTS,
  );
  const reviews = useReviewDashboard(when(PERMISSIONS.REVIEW_ASSIGNMENT_MANAGE, PERMISSIONS.ABSTRACT_READ));
  const queries = [orders, abstracts, reviews];

  if (!canPublish && queries.every((query) => query.isPending && !query.isLoading)) {
    return null;
  }

  const items = attentionItems({
    conferenceId: conference.id,
    status: conference.status,
    canPublish,
    paymentsToVerify: orders.data && countPaymentsToVerify(orders.data),
    abstractsByStatus: abstracts.data?.byStatus,
    overdueReviews: reviews.data?.overdue,
  });
  const isLoading = queries.some((query) => query.isLoading);
  const failed = queries.filter((query) => query.isError);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Needs attention</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.length > 0 ? (
          <ul className="-mx-2">
            {items.map((item) => (
              <li key={item.title}>
                <Link
                  href={item.href}
                  className="flex items-center gap-3 rounded-lg px-2 py-2.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{item.title}</span>
                    <span className="block text-muted-foreground">{item.description}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
        {isLoading ? <Skeleton className="h-10" /> : null}
        {!isLoading && items.length === 0 && failed.length === 0 ? (
          <p className="flex items-center gap-2 text-muted-foreground">
            <CircleCheck className="size-4 text-success" aria-hidden="true" /> Nothing is waiting for you right now.
          </p>
        ) : null}
        {failed.length > 0 ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-muted-foreground">
            Some items could not be loaded.
            <Button variant="outline" size="sm" onClick={() => failed.forEach((query) => void query.refetch())}>
              Try again
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
