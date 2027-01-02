import { useLocalSearchParams } from 'expo-router';
import { OrderScreen } from '@/screens/registrations/order';

export default function Route() {
  const params = useLocalSearchParams<{ orderId: string }>();
  return <OrderScreen {...params} />;
}
