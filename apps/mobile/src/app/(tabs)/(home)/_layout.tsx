import { TabStack } from '@/components/tab-stack';
import { useSession } from '@/session/session-provider';

export default function Layout() {
  return <TabStack title={useSession().status === 'signedIn' ? 'Home' : 'Events'} />;
}
