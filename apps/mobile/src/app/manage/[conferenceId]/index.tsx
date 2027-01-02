import { useLocalSearchParams } from 'expo-router';
import { ConferenceScreen } from '@/screens/organize/conference';

export default function Route() {
  const params = useLocalSearchParams<{ conferenceId: string }>();
  return <ConferenceScreen {...params} />;
}
