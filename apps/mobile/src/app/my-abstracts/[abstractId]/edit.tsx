import { useLocalSearchParams } from 'expo-router';
import { EditAbstractScreen } from '@/screens/work/edit-abstract';

export default function Route() {
  const params = useLocalSearchParams<{ abstractId: string }>();
  return <EditAbstractScreen {...params} />;
}
