import type { Metadata } from 'next';
import { EventPage } from '@/components/events/event-page';
import { getPublicEvent } from '@/lib/events/public-api';

interface Props {
  params: Promise<{ organizationSlug: string; eventSlug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { organizationSlug, eventSlug } = await params;
  const { event } = await getPublicEvent(organizationSlug, eventSlug);
  return { title: event.name, description: event.description?.slice(0, 160) };
}

export default async function PublicEventPage({ params }: Props) {
  const { organizationSlug, eventSlug } = await params;
  return <EventPage page={await getPublicEvent(organizationSlug, eventSlug)} />;
}
