import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { Suspense } from 'react';
import { EventDirectory, readFilter, type DirectoryFilter } from '@/components/events/event-directory';
import { MAIN_ACTION } from '@/components/public/main-action';
import { PageBanner } from '@/components/public/page-banner';
import { PublicHeader } from '@/components/public/public-site';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from '@/lib/auth/cookies';
import { getEvents } from '@/lib/events/public-api';

export const metadata: Metadata = {
  title: 'All events',
  description: 'Find a conference or event, register for it, or submit an abstract.',
};

/** Every published event. Visitors see it at `/` too (lib/auth/route-protection.ts). */
export default async function EventsPage({ searchParams }: PageProps<'/events'>) {
  const filter = readFilter(await searchParams);
  const cookieStore = await cookies();
  const hasSession = cookieStore.has(ACCESS_TOKEN_COOKIE) || cookieStore.has(REFRESH_TOKEN_COOKIE);
  return (
    <>
      <PublicHeader shortLogo>
        <nav aria-label="Your account" className="flex items-center gap-2 whitespace-nowrap sm:gap-4">
          {hasSession ? (
            <ButtonLink href="/" className="h-11 px-5 text-base">
              My dashboard
            </ButtonLink>
          ) : (
            <>
              <Link href="/login" className="rounded-lg px-2 py-2 font-medium underline-offset-4 hover:underline">
                Log in
              </Link>
              <ButtonLink href="/register" className="h-11 px-5 text-base">
                Sign up
              </ButtonLink>
            </>
          )}
        </nav>
      </PublicHeader>
      <main className="w-full space-y-12 pb-16 lg:space-y-16">
        <PageBanner title="Find your next event" hue="sun" seed="all-events">
          <search>
            <form action="/events" className="space-y-2">
              <label htmlFor="event-search" className="block font-medium">
                Event, city or organizer
              </label>
              <div className="flex flex-wrap gap-3">
                <Input
                  // A new search shows its own words, also after "Show all events".
                  key={filter.search}
                  id="event-search"
                  name="search"
                  type="search"
                  enterKeyHint="search"
                  autoCorrect="off"
                  maxLength={200}
                  defaultValue={filter.search}
                  className="h-13 flex-1 basis-56 bg-card px-4 text-base text-foreground md:text-base"
                />
                <Button type="submit" className={MAIN_ACTION}>
                  Search
                </Button>
              </div>
            </form>
          </search>
        </PageBanner>
        <div className="mx-auto w-full max-w-6xl space-y-16 px-5 sm:px-8">
          <Suspense key={JSON.stringify(filter)} fallback={<LoadingEvents />}>
            <Events filter={filter} />
          </Suspense>
        </div>
      </main>
    </>
  );
}

async function Events({ filter }: { filter: DirectoryFilter }) {
  const [upcoming, past] = await Promise.all([
    getEvents('upcoming', filter),
    getEvents('past', { search: filter.search, page: filter.past }),
  ]);
  return <EventDirectory filter={filter} upcoming={upcoming} past={past} />;
}

function LoadingEvents() {
  return (
    <div role="status" aria-label="Loading events" className="grid gap-5 md:grid-cols-2">
      <Skeleton className="leaf h-80 [--leaf:3.5rem] md:col-span-2" />
      <Skeleton className="leaf h-80 [--leaf:3.5rem]" />
      <Skeleton className="leaf h-80 [--leaf:3.5rem]" />
    </div>
  );
}
