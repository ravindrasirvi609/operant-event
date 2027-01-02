import { useState } from 'react';
import { View } from 'react-native';
import { useProgram } from '@/api/events';
import type { ProgramSessionDetail, SessionSpeaker } from '@/api/types';
import { Chips } from '@/components/choices';
import { EmptyState } from '@/components/empty-state';
import { QueryScreen } from '@/components/query-view';
import { Text } from '@/components/text';
import { formatDay, formatTime } from '@/lib/format';
import { groupByDay } from '@/lib/program-days';
import { hues, radius, spacing, type Hue } from '@/theme';

const ROLE: Record<SessionSpeaker['role'], string> = {
  SPEAKER: 'Speaker',
  CHAIR: 'Chair',
  CO_CHAIR: 'Co-chair',
  KEYNOTE: 'Keynote',
};

export function ProgrammeScreen({ conferenceId }: { conferenceId: string }) {
  const query = useProgram(conferenceId);
  const [chosen, setChosen] = useState<string>();

  return (
    <QueryScreen query={query}>
      {(sessions) => {
        const eventTimezone = sessions[0]?.conference.timezone;
        const days = groupByDay(sessions, eventTimezone);
        const today = formatDay(new Date().toISOString(), eventTimezone);
        const shown = days.find(({ day }) => day === (chosen ?? today)) ?? days[0];
        if (!shown) {
          return (
            <EmptyState icon="programme" title="The programme is not out yet">
              Sessions appear here as soon as the organizer publishes them.
            </EmptyState>
          );
        }
        return (
          <>
            <View style={{ gap: spacing.md }}>
              {days.length > 1 ? (
                <Chips
                  label="Day"
                  options={days.map(({ day }) => ({ value: day, label: day }))}
                  selected={shown.day}
                  onSelect={setChosen}
                />
              ) : (
                <Text variant="title">{shown.day}</Text>
              )}
              {eventTimezone ? (
                <Text variant="small" color="muted">
                  Times are where the event is ({eventTimezone.replaceAll('_', ' ')}).
                </Text>
              ) : null}
            </View>
            <View style={{ gap: spacing.md }}>
              {shown.items.map((session) => (
                <SessionCard key={session.id} session={session} timezone={eventTimezone} />
              ))}
            </View>
          </>
        );
      }}
    </QueryScreen>
  );
}

/** Breaks, keynotes and posters have a colour of their own, so a day can be read at a glance. */
function hueOfSession(type: string | null): Hue {
  switch (type) {
    case 'BREAK':
    case 'LUNCH':
    case 'NETWORKING':
      return 'sun';
    case 'KEYNOTE':
    case 'INVITED_TALK':
      return 'coral';
    case 'POSTER':
      return 'mint';
    case 'SPECIAL_EVENT':
      return 'pink';
    default:
      return 'violet';
  }
}

function SessionCard({ session, timezone }: { session: ProgramSessionDetail; timezone?: string }) {
  const { soft, ink, solid } = hues[hueOfSession(session.sessionType)];
  return (
    <View style={{ flexDirection: 'row', gap: spacing.md }}>
      <View style={{ width: 50, paddingTop: spacing.lg }}>
        <Text variant="heading" accessibilityRole="none" style={{ fontVariant: ['tabular-nums'] }}>
          {formatTime(session.startTime, timezone)}
        </Text>
        <Text variant="small" color="muted" style={{ fontVariant: ['tabular-nums'] }}>
          {formatTime(session.endTime, timezone)}
        </Text>
      </View>
      <View
        style={{
          flex: 1,
          gap: spacing.md,
          padding: spacing.lg,
          borderRadius: radius.lg,
          borderCurve: 'continuous',
          backgroundColor: soft,
        }}
      >
        <View style={{ gap: spacing.xs }}>
          <Text variant="heading">{session.title}</Text>
          {session.room ? (
            <Text variant="small" style={{ color: ink, fontWeight: '600' }}>
              {session.room}
            </Text>
          ) : null}
          {session.description ? <Text variant="small">{session.description}</Text> : null}
        </View>
        {session.speakers.length > 0 ? (
          <View style={{ gap: spacing.xs }}>
            {session.speakers.map(({ speakerId, role, speaker }) => (
              <Text key={`${speakerId}-${role}`} variant="small">
                {`${ROLE[role]}: ${[speaker.name, speaker.institution].filter(Boolean).join(', ')}`}
              </Text>
            ))}
          </View>
        ) : null}
        {session.presentations.map((talk) => (
          <View
            key={talk.id}
            style={{ gap: 2, paddingLeft: spacing.md, borderLeftWidth: 3, borderLeftColor: solid }}
          >
            <Text variant="caption" style={{ color: ink, fontWeight: '600', fontVariant: ['tabular-nums'] }}>
              {`${formatTime(talk.startTime, timezone)} – ${formatTime(talk.endTime, timezone)}`}
            </Text>
            <Text variant="small" style={{ fontWeight: '600' }}>
              {talk.title ?? talk.abstract?.title ?? 'Talk'}
            </Text>
            {(talk.speakerName ?? talk.speaker?.name) ? (
              <Text variant="small">{talk.speakerName ?? talk.speaker?.name}</Text>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}
