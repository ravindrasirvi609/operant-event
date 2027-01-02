import { useLocalSearchParams } from 'expo-router';
import { ReviewScreen } from '@/screens/work/review';

export default function Route() {
  const params = useLocalSearchParams<{ assignmentId: string }>();
  return <ReviewScreen {...params} />;
}
