import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useConferenceAbstracts } from '@/api/organizer';
import { Badge } from '@/components/badge';
import { Chips } from '@/components/choices';
import { EmptyState } from '@/components/empty-state';
import { QueryList } from '@/components/query-list';
import { SearchField } from '@/components/search-field';
import { Row } from '@/components/section';
import { ABSTRACT_STATUS, SUBMISSION_TYPE } from '@/lib/labels';
import { FILTERS, filterAbstracts, type AbstractFilter } from './abstract-filters';

export function AbstractsScreen({ conferenceId }: { conferenceId: string }) {
  const router = useRouter();
  const query = useConferenceAbstracts(conferenceId);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<AbstractFilter>('waiting');

  return (
    <QueryList
      query={query}
      items={query.data && filterAbstracts(query.data, filter, search)}
      header={
        <>
          <SearchField label="Search title or number" value={search} onChange={setSearch} />
          <Chips label="Abstracts" options={FILTERS} selected={filter} onSelect={setFilter} />
        </>
      }
      empty={
        <EmptyState
          icon="work"
          title={filter === 'waiting' && !search ? 'Nothing to decide' : 'No abstracts here'}
        >
          {filter === 'waiting' && !search
            ? 'New abstracts appear here when authors submit them.'
            : 'Try another title or filter.'}
        </EmptyState>
      }
      renderItem={({ id, title, submissionNumber, submissionType, status }) => (
        <Row
          title={title}
          detail={[submissionNumber, SUBMISSION_TYPE[submissionType]].filter(Boolean).join(', ')}
          below={<Badge {...ABSTRACT_STATUS[status]} />}
          onPress={() =>
            router.push({
              pathname: '/manage/[conferenceId]/abstracts/[abstractId]',
              params: { conferenceId, abstractId: id },
            })
          }
        />
      )}
    />
  );
}
