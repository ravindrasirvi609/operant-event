import { useState, type ComponentRef, type PropsWithChildren, type Ref } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { radius, spacing, type, useTheme } from '@/theme';
import { Text } from './text';

export interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
}

/** A label, something to fill in, and what is wrong with it. */
export function Field({ label, hint, error, children }: PropsWithChildren<FieldProps>) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="small" style={{ fontWeight: '600' }}>
        {label}
      </Text>
      {children}
      {error ? (
        <Text variant="small" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" color="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export function useInputStyle(error?: string, focused = false) {
  const theme = useTheme();
  return {
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderWidth: 1.5,
    borderColor: error ? theme.danger : focused ? theme.brand : theme.border,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: theme.card,
  } as const;
}

export function TextField({
  label,
  hint,
  error,
  multiline,
  style,
  ...input
}: FieldProps & TextInputProps & { ref?: Ref<ComponentRef<typeof TextInput>> }) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const look = useInputStyle(error, focused);
  return (
    <Field label={label} hint={hint} error={error}>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        placeholderTextColor={theme.muted}
        selectionColor={theme.brand}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        {...input}
        onFocus={(event) => {
          setFocused(true);
          input.onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          input.onBlur?.(event);
        }}
        style={[
          look,
          // No line height here: iOS pushes single-line text down with one.
          { fontSize: type.body.fontSize, color: theme.text, minHeight: multiline ? 120 : look.minHeight },
          style,
        ]}
      />
    </Field>
  );
}
