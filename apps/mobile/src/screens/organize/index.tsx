import { useRouter } from 'expo-router';
import { useConferences } from '@/api/organizer';
import type { Conference } from '@/api/types';
import { Badge } from '@/components/badge';
import { EmptyState } from '@/components/empty-state';
import { QueryScreen } from '@/components/query-view';
import { Row, Section } from '@/components/section';
import { SelectField } from '@/components/select-field';
import { formatEventDates } from '@/lib/format';
import { CONFERENCE_STATUS } from '@/lib/labels';
import { useOrganization } from '@/session/organization-provider';

const isFinished = ({ status }: Conference) => status === 'COMPLETED' || status === 'ARCHIVED';

export function OrganizeScreen() {
  const router = useRouter();
  const query = useConferences();
  const { organizations, active, select } = useOrganization();

  const row = (conference: Conference) => (
    <Row
      key={conference.id}
      title={conference.name}
      detail={formatEventDates(conference)}
      below={<Badge {...CONFERENCE_STATUS[conference.status]} />}
      onPress={() =>
        router.push({ pathname: '/manage/[conferenceId]', params: { conferenceId: conference.id } })
      }
    />
  );

  return (
    <QueryScreen
      query={query}
      header={
        organizations.length > 1 ? (
          <SelectField
            label="Organization"
            options={organizations.map(({ id, name }) => ({ value: id, label: name }))}
            value={active?.id}
            onChange={select}
          />
        ) : null
      }
    >
      {(conferences) => {
        const sorted = [...conferences].sort((a, b) => b.startDate.localeCompare(a.startDate));
        return (
          <>
            {conferences.length === 0 ? (
              <EmptyState icon="organize" title="No events yet">
                Create an event on the website. You can run it from here.
              </EmptyState>
            ) : null}
            <Section title={organizations.length > 1 ? 'Events' : active?.name}>
              {sorted.filter((conference) => !isFinished(conference)).map(row)}
            </Section>
            <Section title="Finished">{sorted.filter(isFinished).map(row)}</Section>
          </>
        );
      }}
    </QueryScreen>
  );
}
