import { NativeTabs } from 'expo-router/native-tabs';
import { useOrganization } from '@/session/organization-provider';
import { useSession } from '@/session/session-provider';
import { useTheme } from '@/theme';

export default function TabsLayout() {
  const theme = useTheme();
  const { organizations } = useOrganization();
  const signedIn = useSession().status === 'signedIn';
  return (
    <NativeTabs
      tintColor={theme.link}
      backgroundColor={theme.background}
      indicatorColor={theme.infoFill}
      labelVisibilityMode="labeled"
    >
      <NativeTabs.Trigger name="(home)">
        {/* Without an account, the first tab is the list of events. */}
        <NativeTabs.Trigger.Icon
          sf={signedIn ? 'house' : 'magnifyingglass'}
          md={signedIn ? 'home' : 'search'}
        />
        <NativeTabs.Trigger.Label>{signedIn ? 'Home' : 'Events'}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="discover" hidden={!signedIn}>
        <NativeTabs.Trigger.Icon sf="magnifyingglass" md="search" />
        <NativeTabs.Trigger.Label>Events</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="work" hidden={!signedIn}>
        <NativeTabs.Trigger.Icon sf="doc.text" md="description" />
        <NativeTabs.Trigger.Label>Abstracts</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="organize" hidden={!signedIn || organizations.length === 0}>
        <NativeTabs.Trigger.Icon sf="square.grid.2x2" md="dashboard" />
        <NativeTabs.Trigger.Label>Organize</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="account">
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
        <NativeTabs.Trigger.Label>Account</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
