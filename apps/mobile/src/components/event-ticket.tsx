import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { MyRegistration } from '@/api/types';
import { formatEventDates, placeOf } from '@/lib/format';
import { REGISTRATION_STATUS } from '@/lib/labels';
import { radius, spacing, useTheme } from '@/theme';
import { brandOf } from '@/theme/brand';
import { Badge } from './badge';
import { Text } from './text';

const NOTCH = 20;

/** A ticket in the organizer's colour, torn along a perforated edge. */
export function EventTicket({
  registration,
  stub,
  onPress,
}: {
  registration: MyRegistration;
  /** Below the perforation. */
  stub: ReactNode;
  onPress?(): void;
}) {
  const theme = useTheme();
  const { conference, registrationType } = registration;
  const brand = brandOf(conference.organization.brandColor, theme);
  const place = placeOf(conference.venueName, conference.city);
  return (
    <Pressable
      accessible={onPress !== undefined}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityHint={onPress ? 'Opens your ticket' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      <View
        style={{
          gap: spacing.lg,
          padding: spacing.xl,
          paddingBottom: spacing.xl + NOTCH / 2,
          borderTopLeftRadius: radius.lg,
          borderTopRightRadius: radius.lg,
          borderCurve: 'continuous',
          backgroundColor: brand.background,
        }}
      >
        <Text variant="small" style={{ color: brand.text, fontWeight: '600' }}>
          {conference.organization.name}
        </Text>
        <View style={{ gap: spacing.sm }}>
          <Text variant="display" style={{ color: brand.text }}>
            {conference.name}
          </Text>
          <Text style={{ color: brand.text }}>{formatEventDates(conference)}</Text>
          {place ? <Text style={{ color: brand.text }}>{place}</Text> : null}
        </View>
      </View>
      <View style={{ height: 0, zIndex: 1, justifyContent: 'center' }}>
        <View
          style={{
            marginHorizontal: NOTCH,
            borderTopWidth: 2,
            borderStyle: 'dashed',
            borderColor: theme.border,
          }}
        />
        {(['left', 'right'] as const).map((side) => (
          <View
            key={side}
            style={{
              position: 'absolute',
              [side]: -NOTCH / 2,
              width: NOTCH,
              height: NOTCH,
              borderRadius: NOTCH / 2,
              backgroundColor: theme.canvas,
            }}
          />
        ))}
      </View>
      <View
        style={{
          gap: spacing.lg,
          padding: spacing.xl,
          borderWidth: 1,
          borderTopWidth: 0,
          borderColor: theme.border,
          borderBottomLeftRadius: radius.lg,
          borderBottomRightRadius: radius.lg,
          borderCurve: 'continuous',
          backgroundColor: theme.card,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="heading" accessibilityRole="none">
              {registrationType.category.name}
            </Text>
            <Text variant="small" color="muted" selectable style={{ fontVariant: ['tabular-nums'] }}>
              {registration.registrationNumber}
            </Text>
          </View>
          <Badge {...REGISTRATION_STATUS[registration.status]} />
        </View>
        {stub}
      </View>
    </Pressable>
  );
}
