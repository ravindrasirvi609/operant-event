import { AccountScreen } from '@/screens/account';
import { GuestScreen } from '@/screens/account/guest';
import { useSession } from '@/session/session-provider';

export default function Route() {
  return useSession().status === 'signedIn' ? <AccountScreen /> : <GuestScreen />;
}
