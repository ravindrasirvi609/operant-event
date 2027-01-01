import { useLocalSearchParams } from 'expo-router';
import { PaymentsScreen } from '@/screens/organize/payments';

export default function Route() {
  const params = useLocalSearchParams<{ conferenceId: string }>();
  return <PaymentsScreen {...params} />;
}
