import type { ReactNode } from 'react';
import { View } from 'react-native';
import { radius, spacing, useTheme } from '@/theme';
import { Icon, type IconName } from './icon';
import { Text } from './text';

type NoticeTone = 'info' | 'success' | 'warning' | 'danger';

const ICONS: Record<NoticeTone, IconName> = {
  info: 'info',
  success: 'check',
  warning: 'warning',
  danger: 'warning',
};

/** Something the person should know about this screen. Read out when it appears. */
export function Notice({
  tone = 'info',
  icon = ICONS[tone],
  children,
  action,
}: {
  tone?: NoticeTone;
  icon?: IconName;
  children: string;
  action?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      role={tone === 'danger' ? 'alert' : 'status'}
      style={{
        gap: spacing.md,
        padding: spacing.md,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        backgroundColor: theme[`${tone}Fill`],
      }}
    >
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Icon name={icon} color={tone} />
        <Text variant="small" color={tone} selectable style={{ flex: 1 }}>
          {children}
        </Text>
      </View>
      {action}
    </View>
  );
}
