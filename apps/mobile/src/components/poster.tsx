import { Image } from 'expo-image';
import { View } from 'react-native';
import { logoUrl } from '@/api/events';
import { formatEventDates, placeOf } from '@/lib/format';
import { fonts, radius, spacing } from '@/theme';
import { brandOf } from '@/theme/brand';
import { EventArt } from './event-art';
import { Text } from './text';

export interface PosterEvent {
  name: string;
  slug: string;
  startDate: string;
  endDate: string;
  timezone: string;
  venueName?: string | null;
  city?: string | null;
}

interface Organizer {
  name: string;
  slug: string;
  brandColor: string | null;
  hasLogo?: boolean;
}

/** The colour and the shapes of one event, the same wherever it appears. */
export function lookOf(event: { slug: string }, organizer: { slug: string; brandColor: string | null }) {
  const seed = `${organizer.slug}/${event.slug}`;
  return { seed, ...brandOf(organizer.brandColor, seed) };
}

/** An event in its organizer's colour. The page of the event and the top of a ticket. */
export function Poster({ event, organizer }: { event: PosterEvent; organizer: Organizer }) {
  const { seed, background, text } = lookOf(event, organizer);
  const place = placeOf(event.venueName, event.city);
  return (
    <View style={{ backgroundColor: background }}>
      <EventArt seed={seed} color={background} />
      <View style={{ gap: spacing.md, padding: spacing.xl }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          {organizer.hasLogo ? (
            <Image
              source={logoUrl(organizer.slug)}
              accessible={false}
              contentFit="contain"
              style={{ width: 36, height: 36, borderRadius: radius.sm, backgroundColor: '#ffffff' }}
            />
          ) : null}
          <Text variant="small" style={{ flex: 1, color: text, fontWeight: '600' }}>
            {organizer.name}
          </Text>
        </View>
        <Text variant="display" style={{ color: text }}>
          {event.name}
        </Text>
        <View style={{ gap: 2 }}>
          <Text style={{ color: text, fontFamily: fonts.semibold, fontWeight: undefined }}>
            {formatEventDates(event)}
          </Text>
          {place ? <Text style={{ color: text }}>{place}</Text> : null}
        </View>
      </View>
    </View>
  );
}
