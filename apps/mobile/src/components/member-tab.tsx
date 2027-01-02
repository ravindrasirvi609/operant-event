import { Redirect } from 'expo-router';
import { TabStack } from '@/components/tab-stack';
import { useSession } from '@/session/session-provider';

/** A tab that guests do not have. A link can still open it, and would wait for ever for their data. */
export function MemberTab({ title }: { title: string }) {
  const { status, expired } = useSession();
  // After an expired session the sign-in screen opens on top, and the tab is needed again behind it.
  return status === 'signedIn' || expired ? <TabStack title={title} /> : <Redirect href="/" />;
}
