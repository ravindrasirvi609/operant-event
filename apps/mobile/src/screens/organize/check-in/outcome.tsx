import { View } from 'react-native';
import { Icon, type IconName } from '@/components/icon';
import { Text } from '@/components/text';
import type { Outcome } from '@/lib/check-in';
import { formatDateTime } from '@/lib/format';
import { radius, spacing, useTheme } from '@/theme';

/** The answer to the last scan, large enough to read at arm's length. */
export function OutcomeCard({ outcome }: { outcome: Outcome }) {
  const theme = useTheme();
  const { tone, icon, title, detail } = describe(outcome);
  return (
    <View
      accessible
      accessibilityLiveRegion="assertive"
      accessibilityLabel={`${title}. ${detail}`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.lg,
        padding: spacing.lg,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        backgroundColor: theme[`${tone}Fill`],
      }}
    >
      <Icon name={icon} color={tone} size={32} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="title" color={tone}>
          {title}
        </Text>
        <Text variant="small">{detail}</Text>
      </View>
    </View>
  );
}

function describe(outcome: Outcome): {
  tone: 'success' | 'warning' | 'danger' | 'info';
  icon: IconName;
  title: string;
  detail: string;
} {
  switch (outcome.kind) {
    case 'done':
      return {
        tone: 'success',
        icon: 'check',
        title: outcome.attendee.name,
        detail: `Checked in. ${outcome.attendee.category}, ${outcome.attendee.registrationNumber}`,
      };
    case 'repeated':
      return {
        tone: 'warning',
        icon: 'warning',
        title: outcome.attendee.name,
        detail: `Already checked in on ${formatDateTime(outcome.at)}. ${outcome.attendee.category}, ${outcome.attendee.registrationNumber}`,
      };
    case 'saved':
      return {
        tone: 'info',
        icon: 'offline',
        title: 'Saved on this phone',
        detail: 'The ticket is checked when you are back online.',
      };
    case 'refused':
      return { tone: 'danger', icon: 'close', title: 'Not checked in', detail: outcome.reason };
  }
}
