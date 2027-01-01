import { useLocalSearchParams } from 'expo-router';
import { CertificateScreen } from '@/screens/certificates/certificate';

export default function Route() {
  const params = useLocalSearchParams<{ certificateId: string }>();
  return <CertificateScreen {...params} />;
}
