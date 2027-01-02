import { Pressable, View } from 'react-native';
import { hues, radius, spacing } from '@/theme';
import { hueOf, Icon, type IconName } from './icon';
import { Text } from './text';

/** Large colourful shortcuts, two in a line. An odd last one fills its line. */
export function Tiles({ items }: { items: { icon: IconName; title: string; onPress(): void }[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
      {items.map(({ icon, title, onPress }) => {
        const { solid, onSolid } = hues[hueOf(icon)];
        return (
          <Pressable
            key={title}
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => ({
              flexGrow: 1,
              flexBasis: '45%',
              minHeight: 104,
              justifyContent: 'space-between',
              gap: spacing.md,
              padding: spacing.lg,
              borderRadius: radius.lg,
              borderCurve: 'continuous',
              backgroundColor: solid,
              opacity: pressed ? 0.88 : 1,
              transform: [{ scale: pressed ? 0.98 : 1 }],
            })}
          >
            <Icon name={icon} size={28} tint={onSolid} />
            <Text variant="heading" accessibilityRole="none" style={{ color: onSolid }}>
              {title}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
