import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useMyEvents } from '@/api/my-events';
import type { MyEvent } from '@/api/types';
import { Badge } from '@/components/badge';
import { EmptyState } from '@/components/empty-state';
import { QueryScreen } from '@/components/query-view';
import { Row, Section } from '@/components/section';
import { Text } from '@/components/text';
import { countOf, formatEventDates, placeOf } from '@/lib/format';
import { REGISTRATION_STATUS } from '@/lib/labels';
import { useOrganization } from '@/session/organization-provider';
import { spacing } from '@/theme';

/** Everything this person does at one event, each with its own way in. */
export function MyEventScreen({ conferenceId }: { conferenceId: string }) {
  return (
    <QueryScreen query={useMyEvents()}>
      {(events) => {
        const event = events.find(({ conference }) => conference.id === conferenceId);
        return event ? (
          <Roles event={event} />
        ) : (
          <EmptyState icon="calendar" title="You have no part in this event">
            The organizer may have changed it.
          </EmptyState>
        );
      }}
    </QueryScreen>
  );
}

function Roles({
  event: { conference, registrations, abstracts, reviews, talks, team },
}: {
  event: MyEvent;
}) {
  const router = useRouter();
  const { select } = useOrganization();
  const params = { conferenceId: conference.id };

  return (
    <>
      <View style={{ gap: spacing.xs }}>
        <Text variant="display">{conference.name}</Text>
        <Text color="muted">{formatEventDates(conference)}</Text>
        <Text color="muted">
          {placeOf(conference.venueName, conference.city, conference.country) || conference.organization.name}
        </Text>
      </View>

      <Section title="What you do here">
        {registrations.map(({ id, category, status }) => (
          <Row
            key={id}
            icon="ticket"
            title="Your ticket"
            detail={category}
            below={<Badge {...REGISTRATION_STATUS[status]} />}
            onPress={() =>
              router.push({ pathname: '/registrations/[registrationId]', params: { registrationId: id } })
            }
          />
        ))}
        {talks ? (
          <Row
            icon="speaker"
            title="You are a speaker"
            detail={
              talks.sessions ? countOf(talks.sessions, 'session') : 'Your sessions are not published yet'
            }
            onPress={() => router.push('/my-talks')}
          />
        ) : null}
        {reviews ? (
          <Row
            icon="review"
            title="You review abstracts"
            detail={
              reviews.total ? `${countOf(reviews.total, 'abstract')} assigned to you` : 'Nothing assigned yet'
            }
            below={reviews.open ? <Badge tone="warning" label={`${reviews.open} to do`} /> : null}
            onPress={() => router.navigate('/work')}
          />
        ) : null}
        {abstracts ? (
          <Row
            icon="work"
            title="Your abstracts"
            detail={countOf(abstracts.total, 'abstract')}
            below={
              abstracts.needRevision ? (
                <Badge tone="warning" label={`${abstracts.needRevision} to revise`} />
              ) : null
            }
            onPress={() => router.navigate('/work')}
          />
        ) : null}
        {team?.canCheckIn ? (
          <Row
            icon="scan"
            title="Check people in"
            detail="Scan tickets at the door"
            onPress={() => {
              select(team.organizationId);
              router.push({ pathname: '/manage/[conferenceId]/check-in', params });
            }}
          />
        ) : null}
        {team ? (
          <Row
            icon="organize"
            title="Run the event"
            detail={team.roles.join(', ')}
            onPress={() => {
              select(team.organizationId);
              router.push({ pathname: '/manage/[conferenceId]', params });
            }}
          />
        ) : null}
      </Section>

      <Section>
        <Row
          icon="programme"
          title="Programme"
          onPress={() => router.push({ pathname: '/programme/[conferenceId]', params })}
        />
      </Section>
    </>
  );
}
