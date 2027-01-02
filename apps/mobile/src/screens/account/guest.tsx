import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Button } from '@/components/button';
import { EventArt } from '@/components/event-art';
import { LegalLinks } from '@/components/legal-links';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { radius, spacing, useTheme } from '@/theme';

/** The Account tab of somebody who is only looking around. */
export function GuestScreen() {
  const router = useRouter();
  const theme = useTheme();
  return (
    <Screen>
      <View
        style={{
          borderRadius: radius.lg,
          borderCurve: 'continuous',
          overflow: 'hidden',
          backgroundColor: theme.brand,
        }}
      >
        <EventArt seed="Operant Event" color={theme.brand} rows={3} />
        <View style={{ gap: spacing.sm, padding: spacing.xl }}>
          <Text variant="display" color="onBrand">
            Your events, in one place
          </Text>
          <Text color="onBrand">
            Sign in to register, keep your tickets on this phone, send abstracts and get your certificates.
          </Text>
        </View>
      </View>
      <View style={{ gap: spacing.md }}>
        <Button title="Sign in" onPress={() => router.push('/sign-in')} />
        <Button title="Create an account" variant="secondary" onPress={() => router.push('/sign-up')} />
      </View>
      <LegalLinks />
    </Screen>
  );
}
