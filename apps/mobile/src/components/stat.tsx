import { View } from 'react-native';
import { hues, HUES, radius, spacing } from '@/theme';
import { Text } from './text';

/** A few numbers side by side, two in a line on a phone, each in its own colour. */
export function Stats({ items }: { items: { label: string; value: string }[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
      {items.map(({ label, value }, index) => {
        const { soft, ink } = hues[HUES[index % HUES.length]];
        return (
          <View
            key={label}
            accessible
            accessibilityLabel={`${label}: ${value}`}
            style={{
              flexGrow: 1,
              flexBasis: '45%',
              gap: spacing.xs,
              padding: spacing.lg,
              borderRadius: radius.lg,
              borderCurve: 'continuous',
              backgroundColor: soft,
            }}
          >
            <Text
              variant="display"
              accessibilityRole="none"
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{ color: ink, fontVariant: ['tabular-nums'] }}
            >
              {value}
            </Text>
            <Text variant="small" style={{ color: ink, fontWeight: '600' }}>
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
