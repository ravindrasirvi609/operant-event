import { useLocalSearchParams } from 'expo-router';
import { CheckoutScreen } from '@/screens/registrations/checkout';

export default function Route() {
  const params = useLocalSearchParams<{ registrationId: string }>();
  return <CheckoutScreen {...params} />;
}
