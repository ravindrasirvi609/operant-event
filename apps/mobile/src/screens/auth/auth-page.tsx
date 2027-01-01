import type { PropsWithChildren } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { radius, spacing, useTheme } from '@/theme';

export function AuthPage({ title, intro, children }: PropsWithChildren<{ title: string; intro: string }>) {
  const theme = useTheme();
  const { top } = useSafeAreaInsets();
  return (
    <Screen>
      <View style={{ width: '100%', maxWidth: 440, alignSelf: 'center', gap: spacing.xl, paddingTop: top }}>
        <View style={{ gap: spacing.md, paddingTop: spacing.xl }}>
          <View
            accessible
            accessibilityLabel="Operant Event"
            style={{
              width: 52,
              height: 52,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: radius.md,
              borderCurve: 'continuous',
              backgroundColor: theme.brand,
            }}
          >
            <Text variant="title" color="onBrand" style={{ fontWeight: '700' }}>
              OE
            </Text>
          </View>
          <Text variant="display">{title}</Text>
          <Text color="muted">{intro}</Text>
        </View>
        {children}
      </View>
    </Screen>
  );
}
