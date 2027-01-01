import { Pressable, ScrollView, View } from 'react-native';
import { radius, spacing, useTheme } from '@/theme';
import { Icon } from './icon';
import { Field, type FieldProps } from './field';
import { Section } from './section';
import { Text } from './text';

export interface Option<Value extends string> {
  value: Value;
  label: string;
  detail?: string;
  disabled?: boolean;
}

interface ChoicesProps<Value extends string> extends FieldProps {
  options: readonly Option<Value>[];
  selected: readonly NoInfer<Value>[];
  onToggle(value: NoInfer<Value>): void;
  /** One answer by default. */
  multiple?: boolean;
}

/** Every option on the screen, for a handful of them. */
export function Choices<Value extends string>({
  options,
  selected,
  onToggle,
  multiple = false,
  ...field
}: ChoicesProps<Value>) {
  const theme = useTheme();
  return (
    <Field {...field}>
      <View accessibilityRole={multiple ? undefined : 'radiogroup'} accessibilityLabel={field.label}>
        <Section>
          {options.map(({ value, label, detail, disabled }) => {
            const checked = selected.includes(value);
            return (
              <Pressable
                key={value}
                accessibilityRole={multiple ? 'checkbox' : 'radio'}
                accessibilityLabel={detail ? `${label}, ${detail}` : label}
                accessibilityState={{ checked, disabled }}
                disabled={disabled}
                onPress={() => onToggle(value)}
                style={({ pressed }) => ({
                  minHeight: 52,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.md,
                  paddingHorizontal: spacing.lg,
                  paddingVertical: spacing.md,
                  opacity: disabled ? 0.5 : 1,
                  backgroundColor: pressed ? theme.fill : undefined,
                })}
              >
                <View
                  style={{
                    width: 22,
                    height: 22,
                    alignItems: 'center',
                    justifyContent: 'center',
                    // A square for a choice of many, a circle for a choice of one.
                    borderRadius: multiple ? 6 : radius.full,
                    borderWidth: checked ? 0 : 1.5,
                    borderColor: theme.muted,
                    backgroundColor: checked ? theme.brand : undefined,
                  }}
                >
                  {checked ? <Icon name="check" size={14} color="onBrand" /> : null}
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text>{label}</Text>
                  {detail ? (
                    <Text variant="small" color="muted">
                      {detail}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </Section>
      </View>
    </Field>
  );
}

/** Small filters in one scrolling line. */
export function Chips<Value extends string>({
  label,
  options,
  selected,
  onSelect,
}: {
  label: string;
  options: readonly Option<Value>[];
  selected: NoInfer<Value>;
  onSelect(value: NoInfer<Value>): void;
}) {
  const theme = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      accessibilityRole="tablist"
      accessibilityLabel={label}
      contentContainerStyle={{ gap: spacing.sm }}
    >
      {options.map((option) => {
        const isSelected = option.value === selected;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: isSelected }}
            hitSlop={{ top: spacing.xs, bottom: spacing.xs }}
            onPress={() => onSelect(option.value)}
            style={({ pressed }) => ({
              minHeight: 36,
              justifyContent: 'center',
              paddingHorizontal: spacing.md,
              borderRadius: radius.full,
              borderWidth: 1,
              borderColor: isSelected ? theme.text : theme.border,
              backgroundColor: isSelected ? theme.text : theme.card,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text variant="small" color={isSelected ? 'background' : 'text'} style={{ fontWeight: '500' }}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** One to five, for scores. */
export function Rating({
  value,
  onChange,
  low,
  high,
  ...field
}: FieldProps & { value: number | undefined; onChange(value: number): void; low: string; high: string }) {
  const theme = useTheme();
  return (
    <Field {...field}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={field.label}
        style={{ flexDirection: 'row', gap: spacing.sm }}
      >
        {[1, 2, 3, 4, 5].map((score) => {
          const checked = score === value;
          return (
            <Pressable
              key={score}
              accessibilityRole="radio"
              accessibilityLabel={`${score} of 5`}
              accessibilityState={{ checked }}
              onPress={() => onChange(score)}
              style={({ pressed }) => ({
                flex: 1,
                minHeight: 48,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: radius.sm,
                borderCurve: 'continuous',
                borderWidth: 1,
                borderColor: checked ? theme.brand : theme.border,
                backgroundColor: checked ? theme.brand : pressed ? theme.fill : theme.card,
              })}
            >
              <Text variant="heading" accessibilityRole="none" color={checked ? 'onBrand' : 'text'}>
                {score}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="caption" color="muted">
          {low}
        </Text>
        <Text variant="caption" color="muted">
          {high}
        </Text>
      </View>
    </Field>
  );
}
