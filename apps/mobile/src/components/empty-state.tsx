import type { ReactNode } from 'react';
import { View } from 'react-native';
import { spacing } from '@/theme';
import { IconTile, type IconName } from './icon';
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
      <IconTile name={icon} size={72} />
      <Text variant="title" style={{ marginTop: spacing.sm, textAlign: 'center' }}>
        {title}
      </Text>
      {children ? (
        <Text color="muted" style={{ textAlign: 'center', maxWidth: 320 }}>
          {children}
        </Text>
      ) : null}
      {action ? <View style={{ marginTop: spacing.sm }}>{action}</View> : null}
    </View>
  );
}
