import { DiscoverScreen } from '@/screens/events/discover';
import { HomeScreen } from '@/screens/home';
import { useSession } from '@/session/session-provider';

export default function Route() {
  return useSession().status === 'signedIn' ? <HomeScreen /> : <DiscoverScreen />;
}
