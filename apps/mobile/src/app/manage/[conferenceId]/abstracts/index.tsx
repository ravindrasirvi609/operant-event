import { useLocalSearchParams } from 'expo-router';
import { AbstractsScreen } from '@/screens/organize/abstracts';

export default function Route() {
  const params = useLocalSearchParams<{ conferenceId: string }>();
  return <AbstractsScreen {...params} />;
}
