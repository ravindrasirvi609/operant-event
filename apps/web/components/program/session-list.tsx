'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { SessionForm, type SessionFormValues } from '@/components/program/session-form';
import { SessionStatusBadge } from '@/components/program/session-status-badge';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { formatEventDay, formatEventTimes } from '@/lib/program/event-time';
import { useCreateSession, useSessions } from '@/hooks/use-sessions';
import { errorMessage } from '@/lib/api/error-message';

export function SessionList({ conferenceId }: { conferenceId: string }) {
  const sessionsQuery = useSessions(conferenceId);
  const createSession = useCreateSession(conferenceId);
  const [creating, setCreating] = useState(false);

  return (
    <div className="max-w-3xl space-y-6">
      <AsyncBoundary query={sessionsQuery} empty={<p className="text-sm text-muted-foreground">No sessions yet.</p>}>
        {(sessions) => (
          <div className="overflow-x-auto">
            <table className="w-full min-w-xl text-sm">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="py-1">Title</th>
                  <th className="py-1">When</th>
                  <th className="py-1">Room</th>
                  <th className="py-1">Status</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((session) => (
                  <tr key={session.id} className="border-t">
                    <td className="py-2">
                      <Link href={`/conferences/${conferenceId}/program/${session.id}`} className="underline">
                        {session.title}
                      </Link>
                    </td>
                    <td className="py-2">
                      {formatEventDay(session.startTime, session.conference.timezone)},{' '}
                      {formatEventTimes(session, session.conference.timezone)}
                    </td>
                    <td className="py-2">{session.room ?? '—'}</td>
                    <td className="py-2">
                      <SessionStatusBadge status={session.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AsyncBoundary>

      {creating ? (
        <SessionForm
        conferenceId={conferenceId}
          submitLabel="Create session"
          onSubmit={async (values: SessionFormValues) => {
            try {
              await createSession.mutateAsync(values);
              setCreating(false);
            } catch (error) {
              toast.error(errorMessage(error, 'The session was not created. Try again.'));
            }
          }}
        />
      ) : (
        <Button variant="outline" onClick={() => setCreating(true)}>
          New session
        </Button>
      )}
    </div>
  );
}
