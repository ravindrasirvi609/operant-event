import { useLocalSearchParams } from 'expo-router';
import { EditAbstractScreen } from '@/screens/work/edit-abstract';

export default function Route() {
  const params = useLocalSearchParams<{ conferenceId: string; conferenceName?: string }>();
  return <EditAbstractScreen {...params} />;
}
