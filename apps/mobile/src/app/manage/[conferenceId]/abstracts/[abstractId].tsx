import { useLocalSearchParams } from 'expo-router';
import { OrganizerAbstractScreen } from '@/screens/organize/abstract';

export default function Route() {
  const params = useLocalSearchParams<{ conferenceId: string; abstractId: string }>();
  return <OrganizerAbstractScreen {...params} />;
}
