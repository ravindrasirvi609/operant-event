import { Stack, useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { Icon } from '@/components/icon';
import { useTheme } from '@/theme';

export const unstable_settings = { anchor: 'sign-in' };

export default function AuthLayout() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerBackButtonDisplayMode: 'minimal',
        title: '',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: theme.canvas },
      }}
    >
      <Stack.Screen name="sign-in" options={{ headerLeft: () => <CloseButton /> }} />
      <Stack.Screen name="sign-up" />
      <Stack.Screen name="forgot-password" />
    </Stack>
  );
}

/** Back to the events: nobody has to sign in to look around. */
function CloseButton() {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Close"
      hitSlop={12}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      style={{ padding: 6 }}
    >
      <Icon name="close" color="text" size={24} />
    </Pressable>
  );
}
