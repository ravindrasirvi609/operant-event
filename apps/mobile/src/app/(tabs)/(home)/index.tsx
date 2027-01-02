import { Stack } from 'expo-router';
import { DiscoverScreen } from '@/screens/events/discover';
import { HomeScreen } from '@/screens/home';
import { useSession } from '@/session/session-provider';

export default function Route() {
  return useSession().status === 'signedIn' ? (
    <HomeScreen />
  ) : (
    <>
      {/* The header keeps what the last screen gave it: the name of whoever signed out. */}
      <Stack.Screen options={{ title: 'Events', headerRight: () => null }} />
      <DiscoverScreen />
    </>
  );
}
