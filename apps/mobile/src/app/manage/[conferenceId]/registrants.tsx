import { useLocalSearchParams } from 'expo-router';
import { RegistrantsScreen } from '@/screens/organize/registrants';

export default function Route() {
  const params = useLocalSearchParams<{ conferenceId: string }>();
  return <RegistrantsScreen {...params} />;
}
