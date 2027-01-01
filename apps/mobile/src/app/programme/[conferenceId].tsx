import { useLocalSearchParams } from 'expo-router';
import { ProgrammeScreen } from '@/screens/events/programme';

export default function Route() {
  const params = useLocalSearchParams<{ conferenceId: string; timezone?: string }>();
  return <ProgrammeScreen {...params} />;
}
