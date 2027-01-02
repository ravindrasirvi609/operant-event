import { Stack, useRouter } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { Linking, Platform, View } from 'react-native';
import { useEvent, useSponsors } from '@/api/events';
import { useMyRegistrations } from '@/api/registrations';
import type { EventPage } from '@/api/types';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { Poster } from '@/components/poster';
import { QueryScreen } from '@/components/query-view';
import { Detail, Row, Section } from '@/components/section';
import { Text } from '@/components/text';
import { formatDateTime, formatMoney, placeOf } from '@/lib/format';
import { useSession } from '@/session/session-provider';
import { radius, spacing } from '@/theme';

export function EventScreen({
  organizationSlug,
  eventSlug,
}: {
  organizationSlug: string;
  eventSlug: string;
}) {
  const query = useEvent(organizationSlug, eventSlug);
  return (
    <>
      <Stack.Screen options={{ title: query.data?.event.name ?? 'Event' }} />
      <QueryScreen query={query}>{(page) => <EventDetails page={page} />}</QueryScreen>
    </>
  );
}

function EventDetails({ page: { organization, event, registration, abstracts } }: { page: EventPage }) {
  const router = useRouter();
  const conferenceId = event.id;
  const sponsors = useSponsors(conferenceId);
  const signedIn = useSession().status === 'signedIn';
  const mine = useMyRegistrations(signedIn).data?.find(
    ({ conference, status }) =>
      conference.id === conferenceId && status !== 'CANCELLED' && status !== 'REFUNDED',
  );
  const venue = placeOf(event.venueName, event.venueAddress, event.city, event.country);

  return (
    <>
      <View style={{ borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
        <Poster event={event} organizer={organization} />
      </View>

      <View style={{ gap: spacing.md }}>
        {mine ? (
          <Button
            title={mine.status === 'PENDING' ? 'Complete your registration' : 'Open your ticket'}
            icon="ticket"
            onPress={() =>
              router.push({
                pathname:
                  mine.status === 'PENDING'
                    ? '/registrations/[registrationId]/checkout'
                    : '/registrations/[registrationId]',
                params: { registrationId: mine.id },
              })
            }
          />
        ) : registration.isOpen ? (
          <Button
            title={signedIn ? 'Register' : 'Sign in to register'}
            onPress={() =>
              signedIn
                ? router.push({ pathname: '/conferences/[conferenceId]/register', params: { conferenceId } })
                : router.push('/sign-in')
            }
          />
        ) : (
          <Notice>Registration is not open.</Notice>
        )}
        {abstracts.isOpen ? (
          <Button
            title={signedIn ? 'Submit an abstract' : 'Sign in to submit an abstract'}
            variant="secondary"
            onPress={() =>
              signedIn
                ? router.push({
                    pathname: '/my-abstracts/new',
                    params: { conferenceId, conferenceName: event.name },
                  })
                : router.push('/sign-in')
            }
          />
        ) : null}
      </View>

      {event.description ? <Text selectable>{event.description}</Text> : null}

      <Section>
        <Row
          icon="programme"
          title="Programme"
          detail="Sessions, rooms and speakers"
          onPress={() =>
            router.push({
              pathname: '/programme/[conferenceId]',
              params: { conferenceId },
            })
          }
        />
        {venue ? <Row icon="place" title="Venue" detail={venue} onPress={() => void openMap(venue)} /> : null}
        {event.website ? (
          <Row
            icon="link"
            title="Website"
            detail={event.website}
            onPress={() => void openWebsite(event.website)}
          />
        ) : null}
        {event.contactEmail ? (
          <Row
            icon="mail"
            title="Contact"
            detail={event.contactEmail}
            onPress={() => void Linking.openURL(`mailto:${event.contactEmail}`).catch(() => undefined)}
          />
        ) : null}
      </Section>

      <Section
        title="Registration"
        footer={
          registration.isOpen && registration.closesAt
            ? `Closes ${formatDateTime(registration.closesAt, event.timezone)}, event time.`
            : undefined
        }
      >
        {registration.categories.map(({ name, description, price, currency }) => (
          <Row
            key={name}
            title={name}
            detail={description ?? undefined}
            end={
              <Text variant="heading" accessibilityRole="none" style={{ fontVariant: ['tabular-nums'] }}>
                {formatMoney(price, currency)}
              </Text>
            }
          />
        ))}
      </Section>

      {abstracts.isOpen && abstracts.closesAt ? (
        <Section title="Call for abstracts">
          <Detail label="Closes">{`${formatDateTime(abstracts.closesAt, event.timezone)}, event time`}</Detail>
        </Section>
      ) : null}

      <Section title="Sponsors">
        {sponsors.data?.map(({ id, name, tier, website }) => (
          <Row
            key={id}
            title={name}
            detail={`${tier[0]}${tier.slice(1).toLowerCase()} sponsor`}
            onPress={website ? () => void openWebsite(website) : undefined}
          />
        ))}
      </Section>
    </>
  );
}

/** Organizers type these addresses, so nothing but a web page is opened. */
async function openWebsite(address: string | null) {
  if (address && /^https?:\/\//i.test(address)) {
    await openBrowserAsync(address).catch(() => undefined);
  }
}

async function openMap(place: string) {
  const query = encodeURIComponent(place);
  await Linking.openURL(
    Platform.select({
      ios: `https://maps.apple.com/?q=${query}`,
      default: `https://www.google.com/maps/search/?api=1&query=${query}`,
    }),
  ).catch(() => undefined);
}
