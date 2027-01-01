import { useLocalSearchParams } from 'expo-router';
import { RegisterScreen } from '@/screens/events/register';

export default function Route() {
  const params = useLocalSearchParams<{ conferenceId: string }>();
  return <RegisterScreen {...params} />;
}
