import { useLocalSearchParams } from 'expo-router';
import { ConferenceCertificatesScreen } from '@/screens/organize/certificates';

export default function Route() {
  const params = useLocalSearchParams<{ conferenceId: string }>();
  return <ConferenceCertificatesScreen {...params} />;
}
