import { useState } from 'react';
import { View } from 'react-native';
import { useProgram } from '@/api/events';
import { useMyRegistrations } from '@/api/registrations';
import type { ProgramSessionDetail, SessionSpeaker } from '@/api/types';
import { Chips } from '@/components/choices';
import { EmptyState } from '@/components/empty-state';
import { QueryScreen } from '@/components/query-view';
import { Text } from '@/components/text';
import { formatDay, formatTime } from '@/lib/format';
import { groupByDay } from '@/lib/program-days';
import { radius, spacing, useTheme } from '@/theme';

const ROLE: Record<SessionSpeaker['role'], string> = {
  SPEAKER: 'Speaker',
  CHAIR: 'Chair',
  CO_CHAIR: 'Co-chair',
  KEYNOTE: 'Keynote',
};

export function ProgrammeScreen({ conferenceId, timezone }: { conferenceId: string; timezone?: string }) {
  const query = useProgram(conferenceId);
  const registration = useMyRegistrations().data?.find(({ conference }) => conference.id === conferenceId);
  const eventTimezone = timezone ?? registration?.conference.timezone;
  const [chosen, setChosen] = useState<string>();

  return (
    <QueryScreen query={query}>
      {(sessions) => {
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
                <Text variant="heading">{shown.day}</Text>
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

function SessionCard({ session, timezone }: { session: ProgramSessionDetail; timezone?: string }) {
  const theme = useTheme();
  const time = (from: string, to: string) => `${formatTime(from, timezone)} – ${formatTime(to, timezone)}`;
  return (
    <View
      style={{
        gap: spacing.md,
        padding: spacing.lg,
        borderWidth: 1,
        borderColor: theme.border,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        backgroundColor: theme.card,
      }}
    >
      <View style={{ gap: 2 }}>
        <Text variant="small" color="link" style={{ fontWeight: '600', fontVariant: ['tabular-nums'] }}>
          {[time(session.startTime, session.endTime), session.room].filter(Boolean).join('   ')}
        </Text>
        <Text variant="heading">{session.title}</Text>
        {session.description ? (
          <Text variant="small" color="muted">
            {session.description}
          </Text>
        ) : null}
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
          style={{ gap: 2, paddingLeft: spacing.md, borderLeftWidth: 2, borderLeftColor: theme.border }}
        >
          <Text variant="caption" color="muted" style={{ fontVariant: ['tabular-nums'] }}>
            {time(talk.startTime, talk.endTime)}
          </Text>
          <Text variant="small" style={{ fontWeight: '500' }}>
            {talk.title ?? talk.abstract?.title ?? 'Talk'}
          </Text>
          {(talk.speakerName ?? talk.speaker?.name) ? (
            <Text variant="small" color="muted">
              {talk.speakerName ?? talk.speaker?.name}
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}
