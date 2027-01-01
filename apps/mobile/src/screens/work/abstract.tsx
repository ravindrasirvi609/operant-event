import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useMyAbstract, useMyAbstracts, useSubmissionForm, useWithdrawAbstract } from '@/api/abstracts';
import { errorMessage } from '@/api/errors';
import type { AbstractStatus } from '@/api/types';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { QueryScreen } from '@/components/query-view';
import { Detail, Section } from '@/components/section';
import { Text } from '@/components/text';
import { confirm } from '@/lib/confirm';
import { formatDateTime } from '@/lib/format';
import { ABSTRACT_STATUS, SUBMISSION_TYPE } from '@/lib/labels';
import { spacing } from '@/theme';

/** What each status means for the author. */
const MEANING: Partial<Record<AbstractStatus, string>> = {
  DRAFT: 'Only you can see this. Submit it before the call for abstracts closes.',
  REVISION_REQUIRED: 'The organizer asked for changes. The notification says what to change.',
  WAITLISTED: 'The organizer may still accept this if a place becomes free.',
};
const EDITABLE: AbstractStatus[] = ['DRAFT', 'REVISION_REQUIRED'];
/** The same list as in the API: after that, only the organizer can take it out. */
const WITHDRAWABLE: AbstractStatus[] = [...EDITABLE, 'SUBMITTED', 'SCREENING', 'UNDER_REVIEW'];

export function AbstractScreen({ abstractId }: { abstractId: string }) {
  const router = useRouter();
  const query = useMyAbstract(abstractId);
  const conference = useMyAbstracts().data?.find(({ id }) => id === abstractId)?.conference;
  const form = useSubmissionForm(query.data?.conferenceId).data;
  const withdraw = useWithdrawAbstract(abstractId);

  async function askWithdraw() {
    const sure = await confirm({
      title: 'Withdraw this abstract?',
      message: 'It is taken out of the review. This cannot be undone.',
      action: 'Withdraw',
      destructive: true,
    });
    if (sure) {
      withdraw.mutate();
    }
  }

  return (
    <QueryScreen query={query}>
      {(abstract) => {
        const track = form?.tracks.find(({ id }) => id === abstract.trackId);
        const meaning = MEANING[abstract.status];
        return (
          <>
            <View style={{ gap: spacing.md }}>
              <Badge {...ABSTRACT_STATUS[abstract.status]} />
              <Text variant="title" selectable>
                {abstract.title}
              </Text>
              {conference ? <Text color="muted">{conference.name}</Text> : null}
            </View>
            {meaning ? (
              <Notice tone={abstract.status === 'REVISION_REQUIRED' ? 'warning' : 'info'}>{meaning}</Notice>
            ) : null}
            {EDITABLE.includes(abstract.status) ? (
              <Button
                title={abstract.status === 'DRAFT' ? 'Continue writing' : 'Revise'}
                onPress={() =>
                  router.push({ pathname: '/my-abstracts/[abstractId]/edit', params: { abstractId } })
                }
              />
            ) : null}

            <Section>
              {abstract.submissionNumber ? (
                <Detail label="Submission number">{abstract.submissionNumber}</Detail>
              ) : null}
              {abstract.submittedAt ? (
                <Detail label="Submitted">{formatDateTime(abstract.submittedAt)}</Detail>
              ) : null}
              <Detail label="Type">{SUBMISSION_TYPE[abstract.submissionType]}</Detail>
              {track ? <Detail label="Track">{track.name}</Detail> : null}
              {abstract.authors.length > 0 ? (
                <Detail label="Authors">
                  {abstract.authors
                    .map(({ author, isPresenting }) =>
                      [
                        `${author.firstName} ${author.lastName}`,
                        author.institution ? `, ${author.institution}` : '',
                        isPresenting ? ' (presenting)' : '',
                      ].join(''),
                    )
                    .join('\n')}
                </Detail>
              ) : null}
            </Section>

            <Section title="Your answers">
              {form?.fields.map(({ id, fieldKey, fieldType, label }) => {
                const value = abstract.formData?.[fieldKey];
                if (value === undefined || value === null || value === '') {
                  return null;
                }
                return (
                  <Detail key={id} label={label}>
                    {fieldType === 'FILE'
                      ? 'PDF attached'
                      : typeof value === 'boolean'
                        ? value
                          ? 'Yes'
                          : 'No'
                        : Array.isArray(value)
                          ? value.join(', ')
                          : String(value)}
                  </Detail>
                );
              })}
            </Section>

            {withdraw.isError ? <Notice tone="danger">{errorMessage(withdraw.error)}</Notice> : null}
            {WITHDRAWABLE.includes(abstract.status) ? (
              <Button
                title="Withdraw abstract"
                variant="danger"
                loading={withdraw.isPending}
                onPress={() => void askWithdraw()}
              />
            ) : null}
          </>
        );
      }}
    </QueryScreen>
  );
}
