import { useLocalSearchParams } from 'expo-router';
import { EventScreen } from '@/screens/events/event';

export default function Route() {
  const params = useLocalSearchParams<{ organizationSlug: string; eventSlug: string }>();
  return <EventScreen {...params} />;
}
