import type { PropsWithChildren } from 'react';
import { View } from 'react-native';
import { EventArt } from '@/components/event-art';
import { Logo } from '@/components/logo';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { radius, spacing, useTheme } from '@/theme';

export function AuthPage({ title, intro, children }: PropsWithChildren<{ title: string; intro: string }>) {
  const theme = useTheme();
  return (
    <Screen>
      <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', gap: spacing.xl }}>
        <Logo />
        <View style={{ borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
          <EventArt seed="Operant Event" color={theme.brand} columns={8} />
        </View>
        <View style={{ gap: spacing.xs }}>
          <Text variant="display">{title}</Text>
          <Text color="muted">{intro}</Text>
        </View>
        {children}
      </View>
    </Screen>
  );
}
