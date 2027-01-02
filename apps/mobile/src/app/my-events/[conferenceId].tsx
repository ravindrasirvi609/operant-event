import { useLocalSearchParams } from 'expo-router';
import { MyEventScreen } from '@/screens/my-events/event';

export default function Route() {
  const params = useLocalSearchParams<{ conferenceId: string }>();
  return <MyEventScreen {...params} />;
}
