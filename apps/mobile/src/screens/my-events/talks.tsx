import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useMyTalks } from '@/api/my-events';
import type { MyTalks } from '@/api/types';
import { EmptyState } from '@/components/empty-state';
import { QueryScreen } from '@/components/query-view';
import { Detail, Row, Section } from '@/components/section';
import { Text } from '@/components/text';
import { formatDay, formatEventDates, formatTime, placeOf } from '@/lib/format';
import { SPEAKER_ROLE } from '@/lib/labels';
import { spacing } from '@/theme';

export function TalksScreen() {
  return (
    <QueryScreen query={useMyTalks()}>
      {(events) =>
        events.length > 0 ? (
          events.map((event) => <EventTalks key={event.id} event={event} />)
        ) : (
          <EmptyState icon="speaker" title="No talks yet">
            They appear here when an organizer adds you as a speaker with the email of this account.
          </EmptyState>
        )
      }
    </QueryScreen>
  );
}

function EventTalks({ event }: { event: MyTalks }) {
  const router = useRouter();
  const { conference, sessions } = event;
  const { timezone } = conference;
  const times = ({ startTime, endTime }: { startTime: string; endTime: string }) =>
    `${formatTime(startTime, timezone)} – ${formatTime(endTime, timezone)}`;

  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ gap: 2 }}>
        <Text variant="title">{conference.name}</Text>
        <Text variant="small" color="muted">
          {formatEventDates(conference)}
        </Text>
      </View>
      <Section
        footer={
          sessions.length > 0
            ? `Times are where the event is (${timezone.replaceAll('_', ' ')}).`
            : 'Your sessions appear here as soon as the organizer publishes them.'
        }
      >
        {sessions.map((session) => (
          <Detail
            key={session.id}
            label={`${formatDay(session.startTime, timezone)}, ${times(session)}${session.room ? `, ${session.room}` : ''}`}
          >
            <Text style={{ fontWeight: '600' }}>{session.title}</Text>
            <Text variant="small" color="muted">
              {session.roles.map((role) => SPEAKER_ROLE[role]).join(', ')}
            </Text>
            {session.talks.map((talk) => (
              <Text key={talk.id} variant="small">
                {`${times(talk)}  ${talk.title ?? 'Title to be announced'}`}
              </Text>
            ))}
          </Detail>
        ))}
        <Row
          icon="account"
          title={event.name}
          detail={
            placeOf(event.designation, event.institution, event.country) || 'Complete your speaker profile'
          }
          onPress={() => router.push({ pathname: '/my-talks/[speakerId]', params: { speakerId: event.id } })}
        />
      </Section>
    </View>
  );
}
