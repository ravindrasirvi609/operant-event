import { ActivityIndicator, Pressable, type StyleProp, type ViewStyle } from 'react-native';
import { radius, spacing, useTheme } from '@/theme';
import { Icon, type IconName } from './icon';
import { Text } from './text';

export interface ButtonProps {
  title: string;
  onPress(): void;
  variant?: 'primary' | 'secondary' | 'danger' | 'plain';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  style,
}: ButtonProps) {
  const theme = useTheme();
  const look = {
    primary: { fill: theme.brand, pressed: theme.brand, text: 'onBrand' },
    secondary: { fill: theme.card, pressed: theme.fill, text: 'text' },
    danger: { fill: theme.dangerFill, pressed: theme.dangerFill, text: 'danger' },
    plain: { fill: 'transparent', pressed: theme.fill, text: 'link' },
  } as const;
  const { fill, pressed: pressedFill, text } = look[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: 48,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          borderRadius: radius.md,
          borderCurve: 'continuous',
          borderWidth: 1,
          borderColor: variant === 'secondary' ? theme.border : 'transparent',
          backgroundColor: pressed ? pressedFill : fill,
          opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={theme[text]} />
      ) : (
        <>
          {icon ? <Icon name={icon} color={text} /> : null}
          <Text variant="heading" color={text} accessibilityRole="none" style={{ textAlign: 'center' }}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}
