import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useEventDirectory } from '@/api/events';
import type { DirectoryEvent } from '@/api/types';
import { Badge } from '@/components/badge';
import { EmptyState } from '@/components/empty-state';
import { EventArt } from '@/components/event-art';
import { hueOf, Icon, type IconName } from '@/components/icon';
import { lookOf } from '@/components/poster';
import { QueryList } from '@/components/query-list';
import { SearchField } from '@/components/search-field';
import { Text } from '@/components/text';
import { formatDate, formatEventDates, placeOf } from '@/lib/format';
import { useDebounced } from '@/lib/use-debounced';
import { hues, radius, spacing } from '@/theme';

export function DiscoverScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const query = useEventDirectory(useDebounced(search.trim()));

  return (
    <QueryList
      query={query}
      cards
      items={query.data?.pages.flatMap(({ items }) => items)}
      header={<SearchField label="Search events, organizers or cities" value={search} onChange={setSearch} />}
      empty={
        search ? (
          <EmptyState icon="search" title="No events match">
            Try the organizer, the city or a shorter name.
          </EmptyState>
        ) : (
          <EmptyState icon="calendar" title="No upcoming events">
            Published events appear here until they are over.
          </EmptyState>
        )
      }
      renderItem={(event) => (
        <EventCard
          event={event}
          onPress={() =>
            router.push({
              pathname: '/events/[organizationSlug]/[eventSlug]',
              params: { organizationSlug: event.organization.slug, eventSlug: event.slug },
            })
          }
        />
      )}
    />
  );
}

function EventCard({ event, onPress }: { event: DirectoryEvent; onPress(): void }) {
  const { seed, background, text } = lookOf(event, event.organization);
  const [day, month] = formatDate(event.startDate, event.timezone).split(' ');
  const place = placeOf(event.city, event.country);
  const dates = formatEventDates(event);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[event.name, event.organization.name, dates, place].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      <EventArt seed={seed} color={background} />
      <View style={{ gap: spacing.md, padding: spacing.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <View
            style={{
              minWidth: 56,
              alignItems: 'center',
              padding: spacing.sm,
              borderRadius: radius.md,
              borderCurve: 'continuous',
              backgroundColor: background,
            }}
          >
            <Text variant="title" accessibilityRole="none" style={{ color: text }}>
              {day}
            </Text>
            <Text variant="caption" style={{ color: text, fontWeight: '600' }}>
              {month}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="title">{event.name}</Text>
            <Text variant="small" color="muted">
              {event.organization.name}
            </Text>
          </View>
        </View>
        <View style={{ gap: spacing.xs }}>
          <Fact icon="calendar">{dates}</Fact>
          {place ? <Fact icon="place">{place}</Fact> : null}
        </View>
        {event.registrationOpen || event.abstractsOpen ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {event.registrationOpen ? <Badge tone="success" label="Registration open" /> : null}
            {event.abstractsOpen ? <Badge tone="info" label="Call for abstracts" /> : null}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function Fact({ icon, children }: { icon: IconName; children: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
      <Icon name={icon} size={16} tint={hues[hueOf(icon)].ink} />
      <Text variant="small" style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}
