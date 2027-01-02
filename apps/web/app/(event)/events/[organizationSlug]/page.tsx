import type { Metadata } from 'next';
import Link from 'next/link';
import { EventArt } from '@/components/events/event-art';
import { EventHeader } from '@/components/events/event-header';
import { formatCountdown, formatEventDates, isOver, surfaceOf } from '@/lib/events/brand';
import { getPublicOrganization } from '@/lib/events/public-api';
import type { PublicEventSummary, PublicOrganization } from '@/lib/events/types';
import { cn } from '@/lib/utils';

interface Props {
  params: Promise<{ organizationSlug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { organization } = await getPublicOrganization((await params).organizationSlug);
  return { title: `Events by ${organization.name}` };
}

export default async function PublicOrganizationPage({ params }: Props) {
  const { organization, events } = await getPublicOrganization((await params).organizationSlug);
  const past = events.filter((event) => isOver(event));
  // The API lists the latest first. What comes next matters most here.
  const upcoming = events.filter((event) => !isOver(event)).reverse();
  return (
    <>
      <EventHeader organization={organization} seed={organization.slug}>
        <h1 className="display text-[clamp(4rem,2rem+8vw,9rem)]">Events</h1>
      </EventHeader>
      <main className="mx-auto w-full max-w-6xl space-y-16 px-5 py-12 sm:px-8 lg:py-16">
        {events.length === 0 ? (
          <p className="display max-w-xl text-4xl">No events announced yet. Check back soon.</p>
        ) : null}

        {upcoming.length > 0 ? (
          <section className="space-y-6">
            <h2 className="display text-4xl">Coming up</h2>
            <ul className="grid gap-5 md:grid-cols-2">
              {upcoming.map((event, index) => (
                <EventPoster
                  key={event.slug}
                  event={event}
                  organization={organization}
                  // The next event gets the whole row, and so does one that would stand alone in the last.
                  wide={index === 0 || (index === upcoming.length - 1 && index % 2 === 1)}
                />
              ))}
            </ul>
          </section>
        ) : null}

        {past.length > 0 ? (
          <section className="space-y-4">
            <h2 className="display text-4xl">Past events</h2>
            <ul className="divide-y">
              {past.map((event) => (
                <li key={event.slug}>
                  <Link
                    href={`/events/${organization.slug}/${event.slug}`}
                    className="group flex items-center gap-5 rounded-lg py-4"
                  >
                    <span className="leaf size-16 shrink-0 overflow-hidden">
                      <EventArt {...artOf(organization, event)} columns={2} rows={2} />
                    </span>
                    <span>
                      <span className="block text-xl font-semibold underline-offset-4 group-hover:underline">
                        {event.name}
                      </span>
                      <span className="text-muted-foreground">{whenAndWhere(event)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>
    </>
  );
}

function artOf(organization: PublicOrganization, event: PublicEventSummary) {
  const seed = `${organization.slug}/${event.slug}`;
  return { seed, color: surfaceOf(organization.brandColor, seed).backgroundColor };
}

const placeOf = (event: PublicEventSummary) => [event.city, event.country].filter(Boolean).join(', ');
const whenAndWhere = (event: PublicEventSummary) => [formatEventDates(event), placeOf(event)].filter(Boolean).join(', ');

function EventPoster({
  event,
  organization,
  wide,
}: {
  event: PublicEventSummary;
  organization: PublicOrganization;
  wide: boolean;
}) {
  const art = artOf(organization, event);
  return (
    <li className={wide ? 'md:col-span-2' : undefined}>
      <Link
        href={`/events/${organization.slug}/${event.slug}`}
        className={cn('leaf grid h-full overflow-hidden [--leaf:3.5rem]', wide && 'md:grid-cols-[1.2fr_1fr]')}
        style={surfaceOf(organization.brandColor, art.seed)}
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
            </div>
          </div>
        </div>
      </Link>
    </li>
  );
}
