import { useLocalSearchParams } from 'expo-router';
import { AbstractScreen } from '@/screens/work/abstract';

export default function Route() {
  const params = useLocalSearchParams<{ abstractId: string }>();
  return <AbstractScreen {...params} />;
}
