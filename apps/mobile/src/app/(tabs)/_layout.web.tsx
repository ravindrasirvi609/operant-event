import { Tabs } from 'expo-router';
import { Icon, type IconName } from '@/components/icon';
import { useOrganization } from '@/session/organization-provider';
import { useTheme } from '@/theme';

/** The browser has no native tab bar, so the preview draws its own. */
export default function TabsLayout() {
  const theme = useTheme();
  const { organizations } = useOrganization();
  const tab = (title: string, icon: IconName) => ({
    title,
    tabBarIcon: ({ focused }: { focused: boolean }) => (
      <Icon name={icon} color={focused ? 'link' : 'muted'} />
    ),
  });
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: theme.link }}>
      <Tabs.Screen name="(home)" options={tab('Home', 'home')} />
      <Tabs.Screen name="discover" options={tab('Events', 'search')} />
      <Tabs.Screen name="work" options={tab('Abstracts', 'work')} />
      <Tabs.Screen
        name="organize"
        options={{ ...tab('Organize', 'organize'), ...(organizations.length === 0 && { href: null }) }}
      />
      <Tabs.Screen name="account" options={tab('Account', 'account')} />
    </Tabs>
  );
}
