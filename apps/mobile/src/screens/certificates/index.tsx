import { useRouter } from 'expo-router';
import { useMyCertificates } from '@/api/registrations';
import { Badge } from '@/components/badge';
import { EmptyState } from '@/components/empty-state';
import { QueryList } from '@/components/query-list';
import { Row } from '@/components/section';
import { CERTIFICATE_STATUS, CERTIFICATE_TYPE } from '@/lib/labels';

export function CertificatesScreen() {
  const router = useRouter();
  const query = useMyCertificates();
  return (
    <QueryList
      query={query}
      items={query.data}
      empty={
        <EmptyState icon="certificate" title="No certificates yet">
          Organizers issue them after the event. You get a notification when yours is ready.
        </EmptyState>
      }
      renderItem={({ id, certificateType, conference, status }) => (
        <Row
          icon="certificate"
          title={CERTIFICATE_TYPE[certificateType]}
          detail={conference.name}
          below={status === 'ISSUED' ? undefined : <Badge {...CERTIFICATE_STATUS[status]} />}
          onPress={() =>
            router.push({ pathname: '/certificates/[certificateId]', params: { certificateId: id } })
          }
        />
      )}
    />
  );
}
