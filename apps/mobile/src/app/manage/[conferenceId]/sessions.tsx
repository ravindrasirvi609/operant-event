import { useLocalSearchParams } from 'expo-router';
import { SessionsScreen } from '@/screens/organize/sessions';

export default function Route() {
  const params = useLocalSearchParams<{ conferenceId: string }>();
  return <SessionsScreen {...params} />;
}
