import type { Metadata } from 'next';
import Link from 'next/link';
import { EventHeader } from '@/components/events/event-header';
import { formatEventDates } from '@/lib/events/brand';
import { getPublicOrganization } from '@/lib/events/public-api';

interface Props {
  params: Promise<{ organizationSlug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { organization } = await getPublicOrganization((await params).organizationSlug);
  return { title: `Events by ${organization.name}` };
}

export default async function PublicOrganizationPage({ params }: Props) {
  const { organization, events } = await getPublicOrganization((await params).organizationSlug);
  return (
    <>
      <EventHeader organization={organization}>
        <h1 className="text-3xl font-semibold tracking-tight">Events</h1>
      </EventHeader>
      <main className="mx-auto w-full max-w-4xl px-4 py-10">
        {events.length === 0 ? <p className="text-muted-foreground">No events announced yet.</p> : null}
        <ul className="divide-y">
          {events.map((event) => (
            <li key={event.slug} className="py-4">
              <Link href={`/events/${organization.slug}/${event.slug}`} className="text-lg font-medium hover:underline">
                {event.name}
              </Link>
              <p className="text-sm text-muted-foreground">
                {[formatEventDates(event), event.city, event.country].filter(Boolean).join(' · ')}
              </p>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
