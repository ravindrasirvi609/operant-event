import { Stack } from 'expo-router';

/** The header of a tab's first screen. Everything deeper opens above the tabs. */
export function TabStack({ title }: { title: string }) {
  return (
    <Stack screenOptions={{ headerLargeTitleEnabled: true }}>
      <Stack.Screen name="index" options={{ title }} />
    </Stack>
  );
}
