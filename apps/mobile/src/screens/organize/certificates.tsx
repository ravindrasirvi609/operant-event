import { errorMessage } from '@/api/errors';
import { useConferenceCertificates, useGenerateCertificates, useIssueCertificate } from '@/api/organizer';
import type { ConferenceCertificate } from '@/api/types';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Notice } from '@/components/notice';
import { QueryList } from '@/components/query-list';
import { Row } from '@/components/section';
import { countOf } from '@/lib/format';
import { CERTIFICATE_STATUS, CERTIFICATE_TYPE } from '@/lib/labels';

const nameOf = ({ registration: { user, registrationNumber } }: ConferenceCertificate) =>
  [user?.firstName, user?.lastName].filter(Boolean).join(' ') || registrationNumber;

/** The same rule as in the API: whatever was not issued or revoked before. */
const canIssue = ({ status }: ConferenceCertificate) => status === 'ELIGIBLE' || status === 'GENERATED';

export function ConferenceCertificatesScreen({ conferenceId }: { conferenceId: string }) {
  const query = useConferenceCertificates(conferenceId);
  const generate = useGenerateCertificates(conferenceId);
  const issue = useIssueCertificate(conferenceId);
  const problem = generate.error ?? issue.error;

  return (
    <QueryList
      query={query}
      items={query.data}
      header={
        <>
          <Button
            title="Generate for checked-in attendees"
            variant="secondary"
            loading={generate.isPending}
            onPress={() => generate.mutate()}
          />
          {problem ? <Notice tone="danger">{errorMessage(problem)}</Notice> : null}
          {generate.isSuccess ? (
            <Notice tone={generate.data.length ? 'success' : 'info'}>
              {generate.data.length
                ? `${countOf(generate.data.length, 'new certificate')} to issue.`
                : 'Nobody else has earned a certificate yet.'}
            </Notice>
          ) : null}
        </>
      }
      empty={
        <EmptyState icon="certificate" title="No certificates yet">
          Generate them once attendees have checked in, then issue them one by one.
        </EmptyState>
      }
      renderItem={(certificate) => (
        <Row
          title={nameOf(certificate)}
          detail={`${CERTIFICATE_TYPE[certificate.certificateType]}\n${certificate.certificateNumber}`}
          below={<Badge {...CERTIFICATE_STATUS[certificate.status]} />}
          end={
            canIssue(certificate) ? (
              <Button
                title="Issue"
                variant="secondary"
                loading={issue.isPending && issue.variables === certificate.id}
                disabled={issue.isPending}
                onPress={() => issue.mutate(certificate.id)}
              />
            ) : undefined
          }
        />
      )}
    />
  );
}
