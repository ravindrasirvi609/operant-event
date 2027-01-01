import { View } from 'react-native';
import { radius, spacing, useTheme } from '@/theme';
import { Text } from './text';

/** A few numbers side by side, two in a line on a phone. */
export function Stats({ items }: { items: { label: string; value: string }[] }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
      {items.map(({ label, value }) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${label}: ${value}`}
          style={{
            flexGrow: 1,
            flexBasis: '45%',
            gap: 2,
            padding: spacing.lg,
            borderWidth: 1,
            borderColor: theme.border,
            borderRadius: radius.md,
            borderCurve: 'continuous',
            backgroundColor: theme.card,
          }}
        >
          <Text
            variant="title"
            accessibilityRole="none"
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {value}
          </Text>
          <Text variant="small" color="muted">
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}
