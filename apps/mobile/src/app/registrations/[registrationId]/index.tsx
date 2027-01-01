import { useLocalSearchParams } from 'expo-router';
import { TicketScreen } from '@/screens/registrations/ticket';

export default function Route() {
  const params = useLocalSearchParams<{ registrationId: string }>();
  return <TicketScreen {...params} />;
}
