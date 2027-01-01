import type { ReactNode } from 'react';
import { View } from 'react-native';
import { spacing } from '@/theme';
import { Icon, type IconName } from './icon';
import { Text } from './text';

/** What to do when there is nothing here yet. */
export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: IconName;
  title: string;
  children?: string;
  action?: ReactNode;
}) {
  return (
    <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl }}>
      <Icon name={icon} size={32} />
      <Text variant="heading" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      {children ? (
        <Text variant="small" color="muted" style={{ textAlign: 'center', maxWidth: 320 }}>
          {children}
        </Text>
      ) : null}
      {action ? <View style={{ marginTop: spacing.sm }}>{action}</View> : null}
    </View>
  );
}
