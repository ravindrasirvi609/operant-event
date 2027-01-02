import { Text as NativeText, type TextProps as NativeTextProps } from 'react-native';
import { type, useTheme, type Palette } from '@/theme';

export interface TextProps extends NativeTextProps {
  variant?: keyof typeof type;
  color?: keyof Palette;
}

export function Text({ variant = 'body', color = 'text', style, ...props }: TextProps) {
  const theme = useTheme();
  const isHeading = variant === 'display' || variant === 'title' || variant === 'heading';
  return (
    <NativeText
      accessibilityRole={isHeading ? 'header' : undefined}
      {...props}
      style={[type[variant], { color: theme[color] }, style]}
    />
  );
}
