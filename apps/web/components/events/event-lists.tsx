import Link from 'next/link';
import { formatCountdown, formatEventDates, surfaceOf } from '@/lib/events/brand';
import type { DirectoryEvent, PublicEventSummary, PublicOrganization } from '@/lib/events/types';
import { cn } from '@/lib/utils';
import { EventArt } from './event-art';

/** What is open is only known in the list of all organizations. */
export type ListedEvent = PublicEventSummary & { organization: PublicOrganization } & Partial<
    Pick<DirectoryEvent, 'registrationOpen' | 'abstractsOpen'>
  >;

interface EventListProps {
  events: ListedEvent[];
  /** Names the organizer, where events of several are together. */
  showOrganizer?: boolean;
}

const pathOf = (event: ListedEvent) => `/events/${event.organization.slug}/${event.slug}`;
const placeOf = (event: ListedEvent) => [event.city, event.country].filter(Boolean).join(', ');

function artOf({ organization, slug }: ListedEvent) {
  const seed = `${organization.slug}/${slug}`;
  return { seed, color: surfaceOf(organization.brandColor, seed).backgroundColor };
}

/** Posters of the events to come. The next one is the largest. */
export function EventPosters({ events, showOrganizer }: EventListProps) {
  return (
    <ul className="grid gap-5 md:grid-cols-2">
      {events.map((event, index) => (
        <EventPoster
          key={pathOf(event)}
          event={event}
          showOrganizer={showOrganizer}
          // The next event gets the whole row, and so does one that would stand alone in the last.
          wide={index === 0 || (index === events.length - 1 && index % 2 === 1)}
        />
      ))}
    </ul>
  );
}

function EventPoster({ event, showOrganizer, wide }: { event: ListedEvent; showOrganizer?: boolean; wide: boolean }) {
  const art = artOf(event);
  const open = [event.registrationOpen && 'Registration open', event.abstractsOpen && 'Abstracts open'].filter(Boolean);
  return (
    <li className={wide ? 'md:col-span-2' : undefined}>
      <Link
        href={pathOf(event)}
        className={cn('leaf grid h-full overflow-hidden [--leaf:3.5rem]', wide && 'md:grid-cols-[1.2fr_1fr]')}
        style={surfaceOf(event.organization.brandColor, art.seed)}
      >
        <div className={cn('relative h-36', wide && 'md:order-last md:h-full md:min-h-80')}>
          <EventArt {...art} columns={wide ? 4 : 6} rows={wide ? 3 : 2} className="absolute inset-0" />
        </div>
        <div className="flex flex-col justify-between gap-10 p-7 sm:p-9">
          <p className="font-semibold">{formatCountdown(event)}</p>
          <div className="space-y-4">
            <h3 className={cn('display', wide ? 'text-5xl lg:text-6xl' : 'text-4xl')}>{event.name}</h3>
            <div>
              <p>{formatEventDates(event)}</p>
              <p>{placeOf(event)}</p>
              {showOrganizer ? <p>Organized by {event.organization.name}</p> : null}
            </div>
            {open.length > 0 ? <p className="font-semibold">{open.join(', ')}</p> : null}
          </div>
        </div>
      </Link>
    </li>
  );
}

/** One line for each event that is over. */
export function PastEvents({ events, showOrganizer }: EventListProps) {
  return (
    <ul className="divide-y">
      {events.map((event) => (
        <li key={pathOf(event)}>
          <Link href={pathOf(event)} className="group flex items-center gap-5 rounded-lg py-4">
            <span className="leaf size-16 shrink-0 overflow-hidden">
              <EventArt {...artOf(event)} columns={2} rows={2} />
            </span>
            <span className="min-w-0">
              <span className="block text-xl font-semibold wrap-break-word underline-offset-4 group-hover:underline">
                {event.name}
              </span>
              <span className="text-muted-foreground">
                {[formatEventDates(event), placeOf(event), showOrganizer && event.organization.name]
                  .filter(Boolean)
                  .join(', ')}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
