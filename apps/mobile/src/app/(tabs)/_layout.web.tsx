import { Tabs } from 'expo-router';
import { Icon, type IconName } from '@/components/icon';
import { useOrganization } from '@/session/organization-provider';
import { useSession } from '@/session/session-provider';
import { useTheme } from '@/theme';

/** The browser has no native tab bar, so the preview draws its own. */
export default function TabsLayout() {
  const theme = useTheme();
  const { organizations } = useOrganization();
  const signedIn = useSession().status === 'signedIn';
  const only = (shown: boolean) => (shown ? {} : { href: null });
  const tab = (title: string, icon: IconName) => ({
    title,
    tabBarIcon: ({ focused }: { focused: boolean }) => (
      <Icon name={icon} color={focused ? 'link' : 'muted'} />
    ),
  });
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: theme.link }}>
      <Tabs.Screen name="(home)" options={signedIn ? tab('Home', 'home') : tab('Events', 'search')} />
      <Tabs.Screen name="discover" options={{ ...tab('Events', 'search'), ...only(signedIn) }} />
      <Tabs.Screen name="work" options={{ ...tab('Abstracts', 'work'), ...only(signedIn) }} />
      <Tabs.Screen
        name="organize"
        options={{ ...tab('Organize', 'organize'), ...only(signedIn && organizations.length > 0) }}
      />
      <Tabs.Screen name="account" options={tab('Account', 'account')} />
    </Tabs>
  );
}
