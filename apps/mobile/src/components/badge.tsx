import { View } from 'react-native';
import type { Tone } from '@/lib/labels';
import { radius, spacing, useTheme } from '@/theme';
import { Text } from './text';

/** Colour always comes with a word, so a status never depends on colour alone. */
export function Badge({ tone, label }: Tone) {
  const theme = useTheme();
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: spacing.sm,
        paddingVertical: 2,
        borderRadius: radius.full,
        backgroundColor: tone === 'neutral' ? theme.fill : theme[`${tone}Fill`],
      }}
    >
      <Text variant="caption" color={tone === 'neutral' ? 'muted' : tone} style={{ fontWeight: '600' }}>
        {label}
      </Text>
    </View>
  );
}
