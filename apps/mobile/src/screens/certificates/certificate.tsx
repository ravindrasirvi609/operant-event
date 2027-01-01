import { useMutation } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { errorMessage } from '@/api/errors';
import { openFile } from '@/api/files';
import { canDownload, useFeedback, useMyCertificates } from '@/api/registrations';
import type { MyCertificate } from '@/api/types';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Notice } from '@/components/notice';
import { QueryScreen } from '@/components/query-view';
import { Detail, Section } from '@/components/section';
import { formatDate } from '@/lib/format';
import { CERTIFICATE_STATUS, CERTIFICATE_TYPE } from '@/lib/labels';

export function CertificateScreen({ certificateId }: { certificateId: string }) {
  const query = useMyCertificates();
  return (
    <QueryScreen query={query}>
      {(certificates) => {
        const certificate = certificates.find(({ id }) => id === certificateId);
        return certificate ? (
          <CertificateDetails certificate={certificate} />
        ) : (
          <EmptyState icon="certificate" title="This certificate isn't yours">
            Sign in with the account you registered with.
          </EmptyState>
        );
      }}
    </QueryScreen>
  );
}

function CertificateDetails({ certificate }: { certificate: MyCertificate }) {
  const router = useRouter();
  const { id, conferenceId, conference, certificateType, certificateNumber, issuedAt, status } = certificate;
  const feedback = useFeedback(canDownload(certificate) ? conferenceId : undefined);
  const download = useMutation({
    mutationFn: () => openFile(`certificates/${id}/download`, `Certificate ${certificateNumber}`),
  });

  return (
    <>
      <Section title={CERTIFICATE_TYPE[certificateType]}>
        <Detail label="Event">{conference.name}</Detail>
        <Detail label="Certificate number">{certificateNumber}</Detail>
        {issuedAt ? <Detail label="Issued">{formatDate(issuedAt)}</Detail> : null}
        <Detail label="Status">
          <Badge {...CERTIFICATE_STATUS[status]} />
        </Detail>
      </Section>
      {download.isError ? <Notice tone="danger">{errorMessage(download.error)}</Notice> : null}
      {!canDownload(certificate) ? null : feedback.data === null ? (
        <Notice
          action={
            <Button
              title="Give feedback"
              onPress={() =>
                router.push({ pathname: '/conferences/[conferenceId]/feedback', params: { conferenceId } })
              }
            />
          }
        >
          The organizer asks for your feedback before you download the certificate. It takes a minute.
        </Notice>
      ) : (
        <Button
          title="Open certificate"
          icon="certificate"
          loading={download.isPending}
          onPress={() => download.mutate()}
        />
      )}
    </>
  );
}
