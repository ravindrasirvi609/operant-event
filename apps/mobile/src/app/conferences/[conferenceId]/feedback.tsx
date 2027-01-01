import { useLocalSearchParams } from 'expo-router';
import { FeedbackScreen } from '@/screens/events/feedback';

export default function Route() {
  const params = useLocalSearchParams<{ conferenceId: string }>();
  return <FeedbackScreen {...params} />;
}
