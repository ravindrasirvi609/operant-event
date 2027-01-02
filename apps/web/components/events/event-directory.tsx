import Link from 'next/link';
import { ButtonLink } from '@/components/ui/button-link';
import type { Page } from '@/lib/api/page';
import type { DirectoryEvent } from '@/lib/events/types';
import { EventPosters, PastEvents } from './event-lists';

/** What the address says: `?search=pune&page=2&past=3`. */
export interface DirectoryFilter {
  search: string;
  page: number;
  /** The page of the events that are over. */
  past: number;
}

type SearchParams = Record<string, string | string[] | undefined>;

/** Reads the address. Anything that makes no sense counts as left out. */
export function readFilter(params: SearchParams): DirectoryFilter {
  const text = (name: string) => [params[name]].flat()[0]?.trim() ?? '';
  const pageNumber = (name: string) => (/^[1-9]\d{0,4}$/.test(text(name)) ? Number(text(name)) : 1);
  // The API takes at most 200 letters.
  return { search: text('search').slice(0, 200), page: pageNumber('page'), past: pageNumber('past') };
}

function directoryPath({ search, page, past }: DirectoryFilter): string {
  const query = new URLSearchParams({
    ...(search && { search }),
    ...(page > 1 && { page: String(page) }),
    ...(past > 1 && { past: String(past) }),
  }).toString();
  return query ? `/events?${query}` : '/events';
}

interface EventDirectoryProps {
  filter: DirectoryFilter;
  upcoming: Page<DirectoryEvent>;
  past: Page<DirectoryEvent>;
}

/** The events of every organization: those to come, then those that are over. */
export function EventDirectory({ filter, upcoming, past }: EventDirectoryProps) {
  if (upcoming.total + past.total === 0) {
    return filter.search ? (
      <div className="space-y-6">
        <p className="display max-w-3xl text-4xl">No events match “{filter.search}”</p>
        <p className="text-lg text-muted-foreground">Try another name, city or organizer.</p>
        <ShowAll />
      </div>
    ) : (
      <p className="display max-w-xl text-4xl">No events announced yet. Check back soon.</p>
    );
  }
  return (
    <>
      {filter.search ? (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-lg">
            {upcoming.total + past.total} found for “{filter.search}”
          </p>
          <ShowAll />
        </div>
      ) : null}

      {upcoming.total > 0 ? (
        <section className="space-y-6">
          <h2 className="display text-4xl">Coming up</h2>
          <EventPosters events={upcoming.items} showOrganizer />
          <PageLinks label="Pages of events coming up" page={upcoming} pathOf={(page) => directoryPath({ ...filter, page })} />
        </section>
      ) : null}

      {past.total > 0 ? (
        <section className="space-y-4">
          <h2 className="display text-4xl">Past events</h2>
          <PastEvents events={past.items} showOrganizer />
          <PageLinks label="Pages of past events" page={past} pathOf={(page) => directoryPath({ ...filter, past: page })} />
        </section>
      ) : null}
    </>
  );
}

function ShowAll() {
  return (
    <ButtonLink href="/events" variant="outline" className="h-11 px-5 text-base">
      Show all events
    </ButtonLink>
  );
}

function PageLinks({ label, page, pathOf }: { label: string; page: Page<unknown>; pathOf: (page: number) => string }) {
  const last = Math.ceil(page.total / page.pageSize);
  // An address can name a page past the end: that one is empty and only leads back.
  const isEmpty = page.page > last;
  if (last <= 1 && !isEmpty) {
    return null;
  }
  const link = 'py-2 font-medium text-primary underline-offset-4 hover:underline';
  return (
    <nav aria-label={label} className="flex items-center gap-6">
      {page.page > 1 ? (
        <Link href={pathOf(Math.min(page.page - 1, last))} className={link}>
          Previous
        </Link>
      ) : null}
      <span className="text-muted-foreground">
        {isEmpty ? 'No events on this page' : `Page ${page.page} of ${last}`}
      </span>
      {page.page < last ? (
        <Link href={pathOf(page.page + 1)} className={link}>
          Next
        </Link>
      ) : null}
    </nav>
  );
}
