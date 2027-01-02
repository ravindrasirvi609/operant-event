import { Stack } from 'expo-router';
import { fonts, useTheme } from '@/theme';

/** The header of a tab's first screen. Everything deeper opens above the tabs. */
export function TabStack({ title }: { title: string }) {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerLargeTitleEnabled: true,
        headerLargeTitleStyle: { fontFamily: fonts.bold, color: theme.text },
        headerTitleStyle: { fontFamily: fonts.bold, fontSize: process.env.EXPO_OS === 'ios' ? 17 : 26 },
        headerTitleAlign: process.env.EXPO_OS === 'ios' ? 'center' : 'left',
        headerShadowVisible: false,
        headerLargeTitleShadowVisible: false,
        headerStyle: { backgroundColor: theme.canvas },
      }}
    >
      <Stack.Screen name="index" options={{ title }} />
    </Stack>
  );
}
