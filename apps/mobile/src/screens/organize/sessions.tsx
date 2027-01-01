import { errorMessage } from '@/api/errors';
import { useConference, usePublishSession, useSessions } from '@/api/organizer';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Notice } from '@/components/notice';
import { QueryScreen } from '@/components/query-view';
import { Row, Section } from '@/components/section';
import { formatTime } from '@/lib/format';
import { groupByDay } from '@/lib/program-days';

export function SessionsScreen({ conferenceId }: { conferenceId: string }) {
  const query = useSessions(conferenceId);
  const timezone = useConference(conferenceId).data?.timezone;
  const publish = usePublishSession(conferenceId);

  return (
    <QueryScreen query={query}>
      {(sessions) =>
        sessions.length === 0 ? (
          <EmptyState icon="programme" title="No sessions yet">
            Plan the programme on the website, then publish sessions here or there.
          </EmptyState>
        ) : (
          <>
            {publish.isError ? <Notice tone="danger">{errorMessage(publish.error)}</Notice> : null}
            {groupByDay(sessions, timezone).map(({ day, items }) => (
              <Section key={day} title={day}>
                {items.map(({ id, title, startTime, endTime, room, status }) => (
                  <Row
                    key={id}
                    title={title}
                    detail={[`${formatTime(startTime, timezone)} – ${formatTime(endTime, timezone)}`, room]
                      .filter(Boolean)
                      .join(', ')}
                    end={
                      status === 'PUBLISHED' ? (
                        <Badge tone="success" label="Published" />
                      ) : (
                        <Button
                          title="Publish"
                          variant="secondary"
                          loading={publish.isPending && publish.variables === id}
                          disabled={publish.isPending}
                          onPress={() => publish.mutate(id)}
                        />
                      )
                    }
                  />
                ))}
              </Section>
            ))}
          </>
        )
      }
    </QueryScreen>
  );
}
