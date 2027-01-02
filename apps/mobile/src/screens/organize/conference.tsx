import { Stack, useRouter } from 'expo-router';
import {
  useChangeStatus,
  useConference,
  useConferenceAbstracts,
  useOrders,
  useOverview,
  usePermissions,
} from '@/api/organizer';
import { errorMessage } from '@/api/errors';
import type { Conference, ConferenceStatus } from '@/api/types';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Notice } from '@/components/notice';
import { QueryScreen } from '@/components/query-view';
import { Detail, Row, Section } from '@/components/section';
import { Stats } from '@/components/stat';
import { confirm } from '@/lib/confirm';
import { countOf, formatEventDates, placeOf } from '@/lib/format';
import { CONFERENCE_STATUS } from '@/lib/labels';
import { PERMISSIONS } from '@/lib/permissions';
import { isWaitingForDecision } from './abstract-filters';
import { hasPaymentToCheck } from './payments';

/** The same order as in the API (conference-status.util.ts). Archiving is left to the website. */
const NEXT: Partial<Record<ConferenceStatus, { status: ConferenceStatus; action: string; effect: string }>> =
  {
    DRAFT: {
      status: 'OPEN',
      action: 'Publish event',
      effect: 'The event gets a public page, and authors can submit abstracts.',
    },
    OPEN: { status: 'REVIEW', action: 'Start the review', effect: 'The call for abstracts closes.' },
    REVIEW: {
      status: 'REGISTRATION',
      action: 'Open registration',
      effect: 'People can register for the event.',
    },
    REGISTRATION: { status: 'ONGOING', action: 'Start the event', effect: 'The event is marked as ongoing.' },
    ONGOING: { status: 'COMPLETED', action: 'Complete the event', effect: 'The event is marked as over.' },
  };

export function ConferenceScreen({ conferenceId }: { conferenceId: string }) {
  const query = useConference(conferenceId);
  return (
    <>
      <Stack.Screen options={{ title: query.data?.shortName ?? query.data?.name ?? 'Event' }} />
      <QueryScreen query={{ ...query, data: query.data ?? (query.isSuccess ? null : undefined) }}>
        {(conference) =>
          conference ? (
            <Workspace conference={conference} />
          ) : (
            <EmptyState icon="organize" title="This event isn't in the organization you chose">
              Choose the right organization in the Organize tab.
            </EmptyState>
          )
        }
      </QueryScreen>
    </>
  );
}

function Workspace({ conference }: { conference: Conference }) {
  const router = useRouter();
  const { id, status } = conference;
  const { query: permissions, can } = usePermissions(id);
  const overview = useOverview(id, can(PERMISSIONS.REPORT_VIEW)).data;
  const orders = useOrders(id, can(PERMISSIONS.REGISTRATION_READ) && can(PERMISSIONS.PAYMENT_MANAGE)).data;
  const abstracts = useConferenceAbstracts(
    id,
    can(PERMISSIONS.ABSTRACT_READ) && can(PERMISSIONS.DECISION_RECORD),
  ).data;
  const changeStatus = useChangeStatus(id);

  const params = { conferenceId: id };
  const payments = orders?.filter(hasPaymentToCheck).length ?? 0;
  const decisions = abstracts?.filter(isWaitingForDecision).length ?? 0;
  const next = NEXT[status];

  async function moveOn() {
    if (!next) {
      return;
    }
    const sure = await confirm({
      title: `${next.action}?`,
      message: `${next.effect} You cannot go back to the stage before.`,
      action: next.action,
    });
    if (sure) {
      changeStatus.mutate(next.status);
    }
  }

  return (
    <>
      <Section title={conference.name}>
        <Detail label="When">{formatEventDates(conference)}</Detail>
        {placeOf(conference.venueName, conference.city) ? (
          <Detail label="Where">{placeOf(conference.venueName, conference.city)}</Detail>
        ) : null}
        <Detail label="Stage">
          <Badge {...CONFERENCE_STATUS[status]} />
        </Detail>
      </Section>

      {can(PERMISSIONS.CHECKIN_MANAGE) ? (
        <Button
          title="Check in attendees"
          icon="scan"
          onPress={() => router.push({ pathname: '/manage/[conferenceId]/check-in', params })}
        />
      ) : null}

      <Section title="Waiting for you">
        {payments ? (
          <Row
            icon="payment"
            title={`${countOf(payments, 'payment')} to check`}
            onPress={() => router.push({ pathname: '/manage/[conferenceId]/payments', params })}
          />
        ) : null}
        {decisions ? (
          <Row
            icon="work"
            title={`${countOf(decisions, 'abstract')} without a decision`}
            onPress={() => router.push({ pathname: '/manage/[conferenceId]/abstracts', params })}
          />
        ) : null}
      </Section>

      {overview ? (
        <Stats
          items={[
            { label: 'Registrations', value: overview.totalRegistrations.toLocaleString('en-IN') },
            { label: 'Check-ins', value: overview.totalCheckins.toLocaleString('en-IN') },
            { label: 'Abstracts', value: overview.totalAbstracts.toLocaleString('en-IN') },
            { label: 'Payments collected', value: overview.totalRevenue.toLocaleString('en-IN') },
          ]}
        />
      ) : null}

      <Section title="Manage">
        {can(PERMISSIONS.REGISTRATION_READ) ? (
          <Row
            icon="people"
            title="Registrants"
            onPress={() => router.push({ pathname: '/manage/[conferenceId]/registrants', params })}
          />
        ) : null}
        {can(PERMISSIONS.REGISTRATION_READ) ? (
          <Row
            icon="payment"
            title="Payments"
            onPress={() => router.push({ pathname: '/manage/[conferenceId]/payments', params })}
          />
        ) : null}
        {can(PERMISSIONS.ABSTRACT_READ) ? (
          <Row
            icon="work"
            title="Abstracts and decisions"
            onPress={() => router.push({ pathname: '/manage/[conferenceId]/abstracts', params })}
          />
        ) : null}
        {can(PERMISSIONS.PROGRAM_MANAGE) ? (
          <Row
            icon="programme"
            title="Programme"
            onPress={() => router.push({ pathname: '/manage/[conferenceId]/sessions', params })}
          />
        ) : null}
        {can(PERMISSIONS.CERTIFICATE_MANAGE) ? (
          <Row
            icon="certificate"
            title="Certificates"
            onPress={() => router.push({ pathname: '/manage/[conferenceId]/certificates', params })}
          />
        ) : null}
      </Section>
      {permissions.data?.length === 0 ? (
        <EmptyState icon="organize" title="Nothing for you to manage here">
          Ask an administrator of the organization for a role in this event.
        </EmptyState>
      ) : null}

      {changeStatus.isError ? <Notice tone="danger">{errorMessage(changeStatus.error)}</Notice> : null}
      {next && can(PERMISSIONS.CONFERENCE_UPDATE) ? (
        <Button
          title={next.action}
          variant="secondary"
          loading={changeStatus.isPending}
          onPress={() => void moveOn()}
        />
      ) : null}
    </>
  );
}
