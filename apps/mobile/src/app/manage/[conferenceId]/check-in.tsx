import { useLocalSearchParams } from 'expo-router';
import { CheckInScreen } from '@/screens/organize/check-in';

export default function Route() {
  const params = useLocalSearchParams<{ conferenceId: string }>();
  return <CheckInScreen {...params} />;
}
