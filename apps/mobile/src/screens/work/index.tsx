import { useRouter } from 'expo-router';
import { useMyAbstracts, useMyAssignments } from '@/api/abstracts';
import { useMe } from '@/api/account';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { QueryScreen } from '@/components/query-view';
import { Row, Section } from '@/components/section';
import { formatDateOnly } from '@/lib/format';
import { ABSTRACT_STATUS, ASSIGNMENT_STATUS } from '@/lib/labels';

/** Everything this person writes or judges, across organizers. */
export function WorkScreen() {
  const router = useRouter();
  const isReviewer = useMe().data?.isReviewer === true;
  const abstracts = useMyAbstracts();
  const assignments = useMyAssignments(isReviewer);

  return (
    <QueryScreen
      query={abstracts}
      refresh={() => Promise.all([abstracts.refetch(), ...(isReviewer ? [assignments.refetch()] : [])])}
    >
      {(mine) => (
        <>
          <Section title="Abstracts to review">
            {assignments.data?.map(({ id, abstract, conferenceName, dueDate, status, review }) => (
              <Row
                key={id}
                title={abstract.title}
                detail={[conferenceName, !review && dueDate ? `Due ${formatDateOnly(dueDate)}` : null]
                  .filter(Boolean)
                  .join('\n')}
                below={<Badge {...ASSIGNMENT_STATUS[review ? 'COMPLETED' : status]} />}
                onPress={() =>
                  router.push({ pathname: '/my-reviews/[assignmentId]', params: { assignmentId: id } })
                }
              />
            ))}
          </Section>
          {mine.length > 0 ? (
            <Section title="Your abstracts">
              {mine.map(({ id, title, conference, status }) => (
                <Row
                  key={id}
                  title={title}
                  detail={conference.name}
                  below={<Badge {...ABSTRACT_STATUS[status]} />}
                  onPress={() =>
                    router.push({ pathname: '/my-abstracts/[abstractId]', params: { abstractId: id } })
                  }
                />
              ))}
            </Section>
          ) : (
            <EmptyState
              icon="work"
              title="No abstracts yet"
              action={<Button title="Find an event" onPress={() => router.navigate('/discover')} />}
            >
              Open an event with a call for abstracts to submit your first one.
            </EmptyState>
          )}
        </>
      )}
    </QueryScreen>
  );
}
