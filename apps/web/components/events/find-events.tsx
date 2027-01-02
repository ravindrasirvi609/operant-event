'use client';

import { CalendarDays } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { AsyncBoundary } from '@/components/query/async-boundary';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { EmptyState, NoMatches } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Pager } from '@/components/ui/pager';
import { useUpcomingEvents } from '@/hooks/use-events';
import { formatEventDates } from '@/lib/events/brand';
import type { DirectoryEvent } from '@/lib/events/types';
import { cn } from '@/lib/utils';

const NO_FILTER = { search: '', page: 1 };

/** Every upcoming event, with what is open at each one. */
export function FindEvents() {
  const [filter, setFilter] = useState(NO_FILTER);
  const [searchText, setSearchText] = useState('');
  const eventsQuery = useUpcomingEvents(filter);

  function clearSearch() {
    setSearchText('');
    setFilter(NO_FILTER);
  }

  return (
    <div className="space-y-4">
      <form
        role="search"
        className="flex gap-2 sm:max-w-md"
        onSubmit={(event) => {
          event.preventDefault();
          setFilter({ search: searchText.trim(), page: 1 });
        }}
      >
        <Input
          type="search"
          aria-label="Search events"
          placeholder="Event, city or organizer"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      <AsyncBoundary
        query={eventsQuery}
        isEmpty={({ total }) => total === 0}
        empty={
          filter.search ? (
            <NoMatches title="No events match" description="Try another name, city or organizer." onClear={clearSearch} />
          ) : (
            <EmptyState icon={CalendarDays} title="No upcoming events" description="New events appear here." />
          )
        }
      >
        {(page) => (
          <div
            aria-busy={eventsQuery.isPlaceholderData}
            className={cn('space-y-4 transition-opacity', eventsQuery.isPlaceholderData && 'opacity-60')}
          >
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {page.items.map((event) => (
                <li key={event.id}>
                  <EventCard event={event} />
                </li>
              ))}
            </ul>
            <Pager page={page} onPageChange={(next) => setFilter({ ...filter, page: next })} />
          </div>
        )}
      </AsyncBoundary>
    </div>
  );
}

function EventCard({ event }: { event: DirectoryEvent }) {
  const place = [event.venueName, event.city, event.country].filter(Boolean).join(', ');
  return (
    <article className="flex h-full flex-col gap-3 rounded-xl border bg-card p-5">
      <div className="space-y-1 text-sm text-muted-foreground">
        <h3 className="text-base font-semibold break-words text-foreground">
          <Link className="hover:underline" href={`/events/${event.organization.slug}/${event.slug}`}>
            {event.name}
          </Link>
        </h3>
        <p>{formatEventDates(event)}</p>
        {place ? <p>{place}</p> : null}
        <p>Organized by {event.organization.name}</p>
      </div>
      <div className="mt-auto flex flex-wrap gap-2">
        {event.registrationOpen ? (
          <ButtonLink size="sm" href={`/conferences/${event.id}/register`}>
            Register
          </ButtonLink>
        ) : null}
        {event.abstractsOpen ? (
          <ButtonLink size="sm" variant="outline" href={`/author/conferences/${event.id}`}>
            Submit an abstract
          </ButtonLink>
        ) : null}
        {event.registrationOpen || event.abstractsOpen ? null : (
          <p className="text-sm text-muted-foreground">Registration is not open right now.</p>
        )}
      </div>
    </article>
  );
}
