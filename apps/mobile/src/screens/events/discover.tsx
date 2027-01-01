import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useEventDirectory } from '@/api/events';
import type { DirectoryEvent } from '@/api/types';
import { Badge } from '@/components/badge';
import { EmptyState } from '@/components/empty-state';
import { QueryList } from '@/components/query-list';
import { SearchField } from '@/components/search-field';
import { Row } from '@/components/section';
import { formatEventDates, placeOf } from '@/lib/format';
import { useDebounced } from '@/lib/use-debounced';
import { spacing, useTheme } from '@/theme';
import { brandOf } from '@/theme/brand';

export function DiscoverScreen() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const query = useEventDirectory(useDebounced(search.trim()));

  return (
    <QueryList
      query={query}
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
        <EventRow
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

function EventRow({ event, onPress }: { event: DirectoryEvent; onPress(): void }) {
  const theme = useTheme();
  const place = placeOf(event.city, event.country);
  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={{ width: 4, backgroundColor: brandOf(event.organization.brandColor, theme).background }} />
      <View style={{ flex: 1 }}>
        <Row
          title={event.name}
          detail={[event.organization.name, formatEventDates(event), place].filter(Boolean).join('\n')}
          below={
            event.registrationOpen || event.abstractsOpen ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {event.registrationOpen ? <Badge tone="success" label="Registration open" /> : null}
                {event.abstractsOpen ? <Badge tone="info" label="Call for abstracts" /> : null}
              </View>
            ) : undefined
          }
          onPress={onPress}
        />
      </View>
    </View>
  );
}
