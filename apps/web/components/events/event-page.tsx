import Link from 'next/link';
import { brandStyle, externalHref, formatEventDates } from '@/lib/events/brand';
import type { PublicEventPage } from '@/lib/events/types';
import { EventHeader } from './event-header';
import { formatMoney } from '@/lib/format/money';

export function EventPage({ page: { organization, event, abstracts, registration } }: { page: PublicEventPage }) {
  const place = [event.venueName, event.venueAddress, event.city, event.country].filter(Boolean).join(', ');
  const deadline = (date: string) =>
    new Date(date).toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: event.timezone });

  return (
    <>
      <EventHeader organization={organization}>
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{event.name}</h1>
          <p>{formatEventDates(event)}</p>
          {place ? <p>{place}</p> : null}
        </div>
      </EventHeader>

      <main className="mx-auto w-full max-w-4xl space-y-10 px-4 py-10">
        {event.description ? <p className="max-w-prose whitespace-pre-line leading-7">{event.description}</p> : null}

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Registration</h2>
          {registration.isOpen ? (
            <>
              <ul className="divide-y rounded-lg border">
                {registration.categories.map((category) => (
                  <li key={category.name} className="flex items-baseline justify-between gap-4 p-4">
                    <div>
                      <p className="font-medium">{category.name}</p>
                      {category.description ? (
                        <p className="text-sm text-muted-foreground">{category.description}</p>
                      ) : null}
                    </div>
                    <p className="whitespace-nowrap">{formatMoney(category.price, category.currency)}</p>
                  </li>
                ))}
              </ul>
              <ActionLink href={`/conferences/${event.id}/register`} brandColor={organization.brandColor}>
                Register
              </ActionLink>
              {registration.closesAt ? <Note>Open until {deadline(registration.closesAt)}.</Note> : null}
            </>
          ) : (
            <Note>Registration is not open right now.</Note>
          )}
        </section>

        {abstracts.isOpen ? (
          <section className="space-y-4">
            <h2 className="text-xl font-semibold">Call for abstracts</h2>
            <ActionLink href={`/author/conferences/${event.id}`} brandColor={organization.brandColor}>
              Submit an abstract
            </ActionLink>
            {abstracts.closesAt ? <Note>Open until {deadline(abstracts.closesAt)}.</Note> : null}
          </section>
        ) : null}

        <section className="flex flex-wrap gap-x-6 gap-y-2 border-t pt-6 text-sm">
          <Link className="underline" href={`/conferences/${event.id}/program/view`}>
            Programme
          </Link>
          <Link className="underline" href={`/conferences/${event.id}/sponsors/view`}>
            Sponsors
          </Link>
          {event.website ? (
            <a className="underline" href={externalHref(event.website)}>
              Website
            </a>
          ) : null}
          {event.contactEmail ? (
            <a className="underline" href={`mailto:${event.contactEmail}`}>
              {event.contactEmail}
            </a>
          ) : null}
        </section>
      </main>
    </>
  );
}

function ActionLink({ href, brandColor, children }: { href: string; brandColor: string | null; children: string }) {
  return (
    <Link
      href={href}
      className="inline-block rounded-lg bg-primary px-5 py-2.5 font-medium text-primary-foreground"
      style={brandStyle(brandColor)}
    >
      {children}
    </Link>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}
