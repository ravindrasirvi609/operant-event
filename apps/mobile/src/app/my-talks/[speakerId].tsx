import { useLocalSearchParams } from 'expo-router';
import { SpeakerProfileScreen } from '@/screens/my-events/speaker-profile';

export default function Route() {
  const params = useLocalSearchParams<{ speakerId: string }>();
  return <SpeakerProfileScreen {...params} />;
}
