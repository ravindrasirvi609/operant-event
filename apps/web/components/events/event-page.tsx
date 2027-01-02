import Link from 'next/link';
import { EventArt } from '@/components/events/event-art';
import { MAIN_ACTION } from '@/components/public/main-action';
import { ButtonLink } from '@/components/ui/button-link';
import { externalHref, formatCountdown, formatEventDates, HUES, surfaceOf, type Hue } from '@/lib/events/brand';
import type { PublicEventPage } from '@/lib/events/types';
import { formatMoney } from '@/lib/format/money';
import { cn } from '@/lib/utils';
import { EventHeader } from './event-header';

export function EventPage({ page: { organization, event, abstracts, registration } }: { page: PublicEventPage }) {
  const seed = `${organization.slug}/${event.slug}`;
  const surface = surfaceOf(organization.brandColor, seed);
  const place = [event.venueName, event.venueAddress, event.city, event.country].filter(Boolean).join(', ');
  const deadline = (date: string) =>
    new Date(date).toLocaleDateString('en-GB', { dateStyle: 'long', timeZone: event.timezone });

  return (
    <>
      <EventHeader organization={organization} seed={seed}>
        <div className="space-y-6">
          <p className="leaf w-fit bg-white px-4 py-2 font-semibold text-[#14163a]">{formatCountdown(event)}</p>
          <h1 className="display text-[clamp(2.75rem,1.5rem+5vw,6.25rem)]">{event.name}</h1>
          <div className="space-y-1 text-lg sm:text-xl">
            <p className="font-semibold">{formatEventDates(event)}</p>
            {place ? <p className="max-w-xl text-pretty">{place}</p> : null}
          </div>
        </div>
      </EventHeader>

      <main className="mx-auto grid w-full max-w-6xl gap-x-16 gap-y-14 px-5 py-10 sm:px-8 lg:grid-cols-[1fr_25rem] lg:py-16">
        <div className="space-y-8 lg:order-last lg:-mt-36">
          <section className="drop-shadow-[0_1rem_2rem_rgb(20_22_58/0.14)]">
            <div className={cn('space-y-5 rounded-t-3xl bg-card p-7', registration.isOpen ? 'ticket-body' : 'rounded-b-3xl')}>
              <h2 className="display text-3xl">Registration</h2>
              {registration.isOpen ? (
                <ul className="space-y-5">
                  {registration.categories.map((category) => (
                    <li key={category.name} className="flex items-baseline justify-between gap-6">
                      <div>
                        <p className="font-semibold">{category.name}</p>
                        {category.description ? (
                          <p className="text-sm text-muted-foreground">{category.description}</p>
                        ) : null}
                      </div>
                      <p className="text-lg font-semibold whitespace-nowrap tabular-nums">
                        {formatMoney(category.price, category.currency)}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted-foreground">Registration is not open right now.</p>
              )}
            </div>
            {registration.isOpen ? (
              <div className="ticket-stub space-y-3 rounded-b-3xl p-7" style={surface}>
                <ButtonLink
                  href={`/conferences/${event.id}/register`}
                  className={cn(MAIN_ACTION, 'w-full text-lg hover:opacity-90')}
                  // The surface's own two colours the other way round always stand out from it.
                  style={{ backgroundColor: surface.color, color: surface.backgroundColor }}
                >
                  Register
                </ButtonLink>
                {registration.closesAt ? (
                  <p className="text-center text-sm">Open until {deadline(registration.closesAt)}.</p>
                ) : null}
              </div>
            ) : null}
          </section>

          {abstracts.isOpen ? (
            <section className="space-y-4 rounded-3xl bg-card p-7">
              <h2 className="display text-3xl">Call for abstracts</h2>
              <p className="text-muted-foreground">
                Got something to present? Send it in.
                {abstracts.closesAt ? ` Open until ${deadline(abstracts.closesAt)}.` : null}
              </p>
              <ButtonLink
                href={`/author/conferences/${event.id}`}
                variant="outline"
                className={cn(MAIN_ACTION, 'w-full border-2 border-foreground bg-transparent')}
              >
                Submit an abstract
              </ButtonLink>
            </section>
          ) : null}
        </div>

        <div className="space-y-12">
          {event.description ? (
            <p className="max-w-[62ch] text-lg leading-8 text-pretty whitespace-pre-line">{event.description}</p>
          ) : null}

          <nav aria-label="More about this event" className="grid gap-4 sm:grid-cols-2">
            <PosterLink href={`/conferences/${event.id}/program/view`} hue="sun" seed={`${seed}/programme`}>
              Programme
            </PosterLink>
            <PosterLink href={`/conferences/${event.id}/sponsors/view`} hue="mint" seed={`${seed}/sponsors`}>
              Sponsors
            </PosterLink>
          </nav>

          {event.website || event.contactEmail ? (
            <section className="space-y-2">
              <h2 className="display text-3xl">Questions?</h2>
              <p className="flex flex-wrap gap-x-8">
                {event.contactEmail ? (
                  <a className={CONTACT_LINK} href={`mailto:${event.contactEmail}`}>
                    {event.contactEmail}
                  </a>
                ) : null}
                {event.website ? (
                  <a className={CONTACT_LINK} href={externalHref(event.website)}>
                    Website
                  </a>
                ) : null}
              </p>
            </section>
          ) : null}
        </div>
      </main>
    </>
  );
}

const CONTACT_LINK = 'py-2 text-lg font-medium text-primary underline underline-offset-4 wrap-anywhere hover:no-underline';

function PosterLink({ href, hue, seed, children }: { href: string; hue: Hue; seed: string; children: string }) {
  const { solid, onSolid } = HUES[hue];
  return (
    <Link
      href={href}
      className="leaf overflow-hidden [--leaf:3rem]"
      style={{ backgroundColor: solid, color: onSolid }}
    >
      <div className="h-28">
        <EventArt seed={seed} color={solid} columns={5} rows={2} />
      </div>
      <p className="display p-6 text-3xl">{children}</p>
    </Link>
  );
}
