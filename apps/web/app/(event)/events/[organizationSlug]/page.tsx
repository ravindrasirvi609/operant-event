import type { Metadata } from 'next';
import { EventHeader } from '@/components/events/event-header';
import { EventPosters, PastEvents } from '@/components/events/event-lists';
import { isOver } from '@/lib/events/brand';
import { getPublicOrganization } from '@/lib/events/public-api';

interface Props {
  params: Promise<{ organizationSlug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { organization } = await getPublicOrganization((await params).organizationSlug);
  return { title: `Events by ${organization.name}` };
}

export default async function PublicOrganizationPage({ params }: Props) {
  const page = await getPublicOrganization((await params).organizationSlug);
  const { organization } = page;
  const events = page.events.map((event) => ({ ...event, organization }));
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
            <EventPosters events={upcoming} />
          </section>
        ) : null}

        {past.length > 0 ? (
          <section className="space-y-4">
            <h2 className="display text-4xl">Past events</h2>
            <PastEvents events={past} />
          </section>
        ) : null}
      </main>
    </>
  );
}
