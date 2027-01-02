import { Children, Fragment, type PropsWithChildren, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { radius, spacing, useTheme } from '@/theme';
import { Icon, IconTile, type IconName } from './icon';
import { Text } from './text';

/** A titled group of rows on one surface, with a line between them. */
export function Section({ title, footer, children }: PropsWithChildren<{ title?: string; footer?: string }>) {
  const theme = useTheme();
  const rows = Children.toArray(children);
  if (rows.length === 0) {
    return null;
  }
  return (
    <View style={{ gap: spacing.md }}>
      {title ? <Text variant="title">{title}</Text> : null}
      <View
        style={{
          backgroundColor: theme.card,
          borderRadius: radius.lg,
          borderCurve: 'continuous',
          overflow: 'hidden',
        }}
      >
        {rows.map((row, index) => (
          <Fragment key={index}>
            {index > 0 ? (
              <View style={{ height: 1, marginHorizontal: spacing.lg, backgroundColor: theme.fill }} />
            ) : null}
            {row}
          </Fragment>
        ))}
      </View>
      {footer ? (
        <Text variant="small" color="muted">
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

interface RowProps {
  title: string;
  detail?: string;
  icon?: IconName;
  /** A badge, an amount or another short thing on the right. */
  end?: ReactNode;
  /** Under the text, for badges that need the width. */
  below?: ReactNode;
  onPress?(): void;
  /** False for a row that does something here instead of opening a screen. */
  opens?: boolean;
  titleLines?: number;
}

export function Row({ title, detail, icon, end, below, onPress, opens = true, titleLines = 2 }: RowProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessible={onPress !== undefined}
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 60,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingHorizontal: spacing.lg,
        paddingVertical: spacing.md,
        backgroundColor: pressed ? theme.fill : undefined,
      })}
    >
      {icon ? <IconTile name={icon} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text numberOfLines={titleLines} style={{ fontWeight: '600' }}>
          {title}
        </Text>
        {detail ? (
          <Text variant="small" color="muted">
            {detail}
          </Text>
        ) : null}
        {below ? <View style={{ marginTop: spacing.xs }}>{below}</View> : null}
      </View>
      {end}
      {onPress && opens ? <Icon name="next" size={16} /> : null}
    </Pressable>
  );
}

/** A name and its value, for reading. */
export function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 2, paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
      <Text variant="small" color="muted">
        {label}
      </Text>
      {typeof children === 'string' ? <Text selectable>{children}</Text> : children}
    </View>
  );
}
