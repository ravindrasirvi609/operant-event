import { useLocalSearchParams } from 'expo-router';
import { PaymentScreen } from '@/screens/organize/payment';

export default function Route() {
  const params = useLocalSearchParams<{ conferenceId: string; orderId: string }>();
  return <PaymentScreen {...params} />;
}
