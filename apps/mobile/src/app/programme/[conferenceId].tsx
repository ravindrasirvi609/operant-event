import { useLocalSearchParams } from 'expo-router';
import { ProgrammeScreen } from '@/screens/events/programme';

export default function Route() {
  const params = useLocalSearchParams<{ conferenceId: string }>();
  return <ProgrammeScreen {...params} />;
}
