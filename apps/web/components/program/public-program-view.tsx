'use client';

import { Shape } from '@/components/events/event-art';
import { BackButton } from '@/components/public/back-button';
import { PageBanner } from '@/components/public/page-banner';
import { PublicHeader } from '@/components/public/public-site';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { usePublicProgram } from '@/hooks/use-sessions';
import { HUES, type Hue } from '@/lib/events/brand';
import type { Cell } from '@/lib/events/pattern';
import { formatEventDay, formatEventTime, formatEventTimes } from '@/lib/program/event-time';
import {
  SESSION_TYPE_LABELS,
  SPEAKER_ROLE_LABELS,
  type PresentationAssignment,
  type PublicProgramSession,
} from '@/lib/program/types';

/** Sessions to rest or meet, without speakers or presentations. */
const PAUSES = ['BREAK', 'LUNCH', 'NETWORKING', 'SPECIAL_EVENT'];

const typeOf = (session: PublicProgramSession) => (session.sessionType ?? '').trim().toUpperCase();

interface Look {
  hue: Hue;
  shape: Cell['shape'];
}

const PAUSE_LOOK: Look = { hue: 'sun', shape: 'circle' };
const LOOKS: Look[] = [
  { hue: 'blue', shape: 'leaf' },
  { hue: 'coral', shape: 'quarter' },
  { hue: 'violet', shape: 'ring' },
  { hue: 'pink', shape: 'bars' },
  { hue: 'mint', shape: 'leaf' },
];

/** Each type of session has its own colour and shape, in the order the types appear. */
function looksByType(sessions: PublicProgramSession[]) {
  const types = [...new Set(sessions.map(typeOf))].filter((type) => !PAUSES.includes(type));
  return new Map(types.map((type, index) => [type, LOOKS[index % LOOKS.length]]));
}

function groupByDay(sessions: PublicProgramSession[]) {
  const days = new Map<string, PublicProgramSession[]>();
  for (const session of sessions) {
    const day = formatEventDay(session.startTime, session.conference.timezone);
    days.set(day, [...(days.get(day) ?? []), session]);
  }
  return [...days].map(([day, items]) => ({ day, items }));
}

const weekday = ({ startTime, conference }: PublicProgramSession) =>
  new Date(startTime).toLocaleDateString('en-GB', { weekday: 'long', timeZone: conference.timezone });

export function PublicProgramView({ conferenceId }: { conferenceId: string }) {
  const programQuery = usePublicProgram(conferenceId);

  return (
    <>
      <PublicHeader>
        <BackButton fallback="/" />
      </PublicHeader>
      <main className="pb-20">
        <PageBanner title="Programme" hue="sun" seed={`${conferenceId}/programme`}>
          <p className="text-lg">All times are local to the event.</p>
        </PageBanner>

        <div className="mx-auto w-full max-w-6xl px-5 pt-12 sm:px-8">
          <AsyncBoundary
            query={programQuery}
            empty={
              <div className="space-y-3 py-8">
                <h2 className="display text-4xl">No published sessions yet</h2>
                <p className="text-lg text-muted-foreground">Sessions appear here as soon as they are published.</p>
              </div>
            }
          >
            {(sessions) => {
              const days = groupByDay(sessions);
              const looks = looksByType(sessions);
              return (
                <div className="space-y-16">
                  {days.length > 1 ? (
                    <nav aria-label="Days" className="flex flex-wrap gap-3">
                      {days.map(({ day }, index) => (
                        <a
                          key={day}
                          href={`#day-${index + 1}`}
                          className="leaf bg-card px-5 py-3 font-semibold [--leaf:1rem] hover:bg-foreground hover:text-background"
                        >
                          {day}
                        </a>
                      ))}
                    </nav>
                  ) : null}

                  {days.map(({ day, items }, index) => (
                    <section key={day} id={`day-${index + 1}`} className="scroll-mt-6 space-y-6">
                      <h2 className="display text-4xl sm:text-5xl">
                        {weekday(items[0])}, {day}
                      </h2>
                      <ol className="space-y-4">
                        {items.map((session) => (
                          <li key={session.id} className="grid gap-x-8 gap-y-2 md:grid-cols-[7rem_1fr]">
                            <p className="pt-5 tabular-nums max-md:hidden">
                              <span className="block text-2xl font-semibold">
                                {formatEventTime(session.startTime, session.conference.timezone)}
                              </span>
                              <span className="text-muted-foreground">
                                to {formatEventTime(session.endTime, session.conference.timezone)}
                              </span>
                            </p>
                            <Session session={session} look={looks.get(typeOf(session)) ?? PAUSE_LOOK} />
                          </li>
                        ))}
                      </ol>
                    </section>
                  ))}
                </div>
              );
            }}
          </AsyncBoundary>
        </div>
      </main>
    </>
  );
}

function Session({ session, look }: { session: PublicProgramSession; look: Look }) {
  const pause = PAUSES.includes(typeOf(session));
  // Older sessions may carry words of the organizer's own.
  const type = SESSION_TYPE_LABELS[typeOf(session)] ?? session.sessionType;
  const { solid, soft, ink } = HUES[look.hue];

  return (
    <article className="rounded-2xl p-5 sm:p-6" style={{ backgroundColor: pause ? soft : 'var(--card)' }}>
      <div className="flex gap-4 sm:gap-5">
        <svg aria-hidden="true" viewBox="0 0 60 60" className="mt-1 size-8 shrink-0 sm:size-10">
          <Shape shape={look.shape} fill={solid} />
        </svg>
        <div className="min-w-0 flex-1 space-y-2">
          <h3 className="text-xl leading-snug font-semibold text-pretty wrap-anywhere sm:text-2xl">{session.title}</h3>
          <p className="flex flex-wrap gap-x-5 gap-y-1">
            <span className="font-semibold tabular-nums md:hidden">
              {formatEventTimes(session, session.conference.timezone)}
            </span>
            {session.room ? <span>{session.room}</span> : null}
            {type && type !== session.title ? <span style={{ color: ink }}>{type}</span> : null}
          </p>
          {session.description ? (
            <p className="max-w-[65ch] text-pretty text-muted-foreground">{session.description}</p>
          ) : null}
          {!pause && session.speakers.length > 0 ? (
            <ul aria-label="Speakers" className="flex flex-wrap gap-2 pt-2">
              {session.speakers.map(({ speakerId, role, speaker }) => (
                <li key={`${speakerId}-${role}`} className="rounded-lg bg-muted px-3 py-1.5">
                  <span className="font-medium">{speaker.name}</span>{' '}
                  <span className="text-sm text-muted-foreground">{SPEAKER_ROLE_LABELS[role]}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      {!pause && session.presentations?.length > 0 ? (
        <section className="mt-6 border-t pt-2 sm:ms-15">
          <h4 className="sr-only">Presentations</h4>
          <ol className="divide-y">
            {session.presentations.map((presentation) => (
              <Presentation key={presentation.id} presentation={presentation} timezone={session.conference.timezone} />
            ))}
          </ol>
        </section>
      ) : null}
    </article>
  );
}

function Presentation({ presentation, timezone }: { presentation: PresentationAssignment; timezone: string }) {
  const { abstract, speaker } = presentation;
  const from = [speaker?.designation, speaker?.institution ?? presentation.speakerAffiliation].filter(Boolean);
  return (
    <li className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[8rem_1fr]">
      <p className="text-muted-foreground tabular-nums">{formatEventTimes(presentation, timezone)}</p>
      <div className="min-w-0 space-y-1">
        <p className="font-semibold text-pretty wrap-anywhere">
          {abstract?.title ?? presentation.title ?? 'Title to be announced'}
        </p>
        <p>{speaker?.name ?? presentation.speakerName ?? 'Presenter to be announced'}</p>
        {from.length > 0 ? <p className="text-sm text-muted-foreground">{from.join(', ')}</p> : null}
        {abstract?.submissionNumber ? (
          <p className="text-sm text-muted-foreground">Abstract {abstract.submissionNumber}</p>
        ) : null}
      </div>
    </li>
  );
}
