import { useState } from 'react';
import { useRegistrants } from '@/api/organizer';
import type { RegistrationStatus } from '@/api/types';
import { Badge } from '@/components/badge';
import { Chips } from '@/components/choices';
import { EmptyState } from '@/components/empty-state';
import { QueryList } from '@/components/query-list';
import { SearchField } from '@/components/search-field';
import { Row } from '@/components/section';
import { Text } from '@/components/text';
import { countOf, formatMoney } from '@/lib/format';
import { REGISTRATION_STATUS } from '@/lib/labels';
import { useDebounced } from '@/lib/use-debounced';

type Filter = RegistrationStatus | 'ALL';
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'ALL', label: 'All' },
  ...(['CONFIRMED', 'CHECKED_IN', 'PENDING', 'CANCELLED', 'REFUNDED'] as const).map((value) => ({
    value,
    label: REGISTRATION_STATUS[value].label,
  })),
];

export function RegistrantsScreen({ conferenceId }: { conferenceId: string }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('ALL');
  const query = useRegistrants(
    conferenceId,
    useDebounced(search.trim()),
    filter === 'ALL' ? undefined : filter,
  );
  const pages = query.data?.pages;

  return (
    <QueryList
      query={query}
      items={pages?.flatMap(({ items }) => items)}
      header={
        <>
          <SearchField label="Search name, email or number" value={search} onChange={setSearch} />
          <Chips label="Status" options={FILTERS} selected={filter} onSelect={setFilter} />
          {pages?.[0] ? (
            <Text variant="small" color="muted">
              {countOf(pages[0].total, 'registrant')}
            </Text>
          ) : null}
        </>
      }
      empty={
        search || filter !== 'ALL' ? (
          <EmptyState icon="search" title="Nobody matches">
            Try another name or status.
          </EmptyState>
        ) : (
          <EmptyState icon="people" title="No registrants yet">
            People appear here as soon as they register.
          </EmptyState>
        )
      }
      renderItem={({ user, registrationNumber, registrationType, status, totalAmount, currency }) => (
        <Row
          title={`${user.firstName} ${user.lastName}`}
          detail={[
            user.email,
            `${registrationNumber}, ${registrationType.category.name}`,
            formatMoney(totalAmount, currency),
          ].join('\n')}
          below={<Badge {...REGISTRATION_STATUS[status]} />}
        />
      )}
    />
  );
}
