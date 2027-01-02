'use client';

import { Mic2, Pencil } from 'lucide-react';
import { useState } from 'react';
import { ProfileSheet } from '@/components/my-talks/profile-sheet';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { useMyTalks } from '@/hooks/use-my-events';
import { formatEventDates } from '@/lib/events/brand';
import type { MySession, MyTalks as Talks } from '@/lib/my-events/types';
import { formatEventDay, formatEventTimes } from '@/lib/program/event-time';
import type { SpeakerRole } from '@/lib/program/types';

const ROLE_LABELS: Record<SpeakerRole, string> = {
  SPEAKER: 'Speaker',
  CHAIR: 'Chair',
  CO_CHAIR: 'Co-chair',
  KEYNOTE: 'Keynote',
};

export function MyTalks() {
  const [editingId, setEditingId] = useState<string | null>(null);

  return (
    <AsyncBoundary
      query={useMyTalks()}
      empty={
        <EmptyState
          icon={Mic2}
          title="No talks yet"
          description="They appear here when an organizer adds you as a speaker with the email of this account."
        />
      }
    >
      {(events) => (
        <>
          <ul className="space-y-6">
            {events.map((event) => (
              <li key={event.id} id={event.conference.id} className="scroll-mt-20">
                <EventTalks event={event} onEdit={() => setEditingId(event.id)} />
              </li>
            ))}
          </ul>
          <ProfileSheet profile={events.find(({ id }) => id === editingId)} onClose={() => setEditingId(null)} />
        </>
      )}
    </AsyncBoundary>
  );
}

function EventTalks({ event, onEdit }: { event: Talks; onEdit: () => void }) {
  const { conference, sessions } = event;
  const position = [event.designation, event.institution, event.country].filter(Boolean).join(', ');

  return (
    <article aria-labelledby={`talks-${event.id}`} className="overflow-hidden rounded-xl border bg-card">
      <header className="space-y-1 border-b bg-muted/40 px-5 py-4">
        <h2 id={`talks-${event.id}`} className="text-lg font-semibold text-balance break-words">
          {conference.name}
        </h2>
        <p className="text-sm text-muted-foreground">{formatEventDates(conference)}</p>
      </header>
      <div className="flex items-start justify-between gap-4 border-b px-5 py-4">
        <div className="min-w-0 space-y-1">
          <p className="font-medium break-words">{event.name}</p>
          <p className="text-sm break-words text-muted-foreground">{position || 'No position or institution yet'}</p>
          <p className="text-sm break-words whitespace-pre-line text-muted-foreground">{event.bio ?? 'No bio yet'}</p>
        </div>
        <Button variant="outline" size="sm" aria-label={`Edit your profile for ${conference.name}`} onClick={onEdit}>
          <Pencil aria-hidden="true" /> Edit
        </Button>
      </div>
      {sessions.length > 0 ? (
        <>
          <ul className="divide-y">
            {sessions.map((session) => (
              <SessionItem key={session.id} session={session} timezone={conference.timezone} />
            ))}
          </ul>
          <p className="border-t px-5 py-3 text-sm text-muted-foreground">
            Times are where the event is ({conference.timezone.replaceAll('_', ' ')}).
          </p>
        </>
      ) : (
        <p className="px-5 py-4 text-sm text-muted-foreground">
          Your sessions appear here as soon as the organizer publishes them.
        </p>
      )}
    </article>
  );
}

function SessionItem({ session, timezone }: { session: MySession; timezone: string }) {
  return (
    <li className="grid gap-x-6 gap-y-2 px-5 py-4 sm:grid-cols-[9rem_1fr]">
      <p className="text-sm tabular-nums">
        <span className="block font-medium">{formatEventDay(session.startTime, timezone)}</span>
        <span className="text-muted-foreground">{formatEventTimes(session, timezone)}</span>
      </p>
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-medium break-words">{session.title}</h3>
          {session.roles.map((role) => (
            <StatusBadge key={role} tone="info">
              {ROLE_LABELS[role]}
            </StatusBadge>
          ))}
        </div>
        {session.room ? <p className="text-sm text-muted-foreground">{session.room}</p> : null}
        {session.talks.length > 0 ? (
          <ul aria-label="Your talks in this session" className="space-y-1 text-sm">
            {session.talks.map((talk) => (
              <li key={talk.id} className="flex flex-wrap gap-x-3">
                <span className="text-muted-foreground tabular-nums">{formatEventTimes(talk, timezone)}</span>
                <span className="min-w-0 break-words">{talk.title ?? 'Title to be announced'}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </li>
  );
}
