import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { MyRegistration } from '@/api/types';
import { REGISTRATION_STATUS } from '@/lib/labels';
import { radius, spacing, useTheme } from '@/theme';
import { Badge } from './badge';
import { lookOf, Poster } from './poster';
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
  return (
    <Pressable
      accessible={onPress !== undefined}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityHint={onPress ? 'Opens your ticket' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.985 : 1 }] })}
    >
      <View
        style={{
          paddingBottom: NOTCH / 2,
          borderTopLeftRadius: radius.lg,
          borderTopRightRadius: radius.lg,
          borderCurve: 'continuous',
          overflow: 'hidden',
          backgroundColor: lookOf(conference, conference.organization).background,
        }}
      >
        <Poster event={conference} organizer={conference.organization} />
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
