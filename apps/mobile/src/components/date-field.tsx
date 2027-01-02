import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, View } from 'react-native';
import { fromDateOnly, toDateOnly } from '@/lib/date-only';
import { formatDate } from '@/lib/format';
import { spacing } from '@/theme';
import { Button } from './button';
import { Field, TextField, useInputStyle, type FieldProps } from './field';
import { Icon } from './icon';
import { Text } from './text';

/** A day without a time, as YYYY-MM-DD. */
export function DateField({
  value,
  onChange,
  minimum,
  ...field
}: FieldProps & { value: string | undefined; onChange(value: string | undefined): void; minimum?: Date }) {
  const look = useInputStyle(field.error);
  const date = value ? fromDateOnly(value) : undefined;

  if (Platform.OS === 'web') {
    return (
      <TextField
        {...field}
        value={value ?? ''}
        placeholder="YYYY-MM-DD"
        onChangeText={(text) => onChange(text || undefined)}
      />
    );
  }
  if (Platform.OS === 'ios' && date) {
    return (
      <Field {...field}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <DateTimePicker
            value={date}
            mode="date"
            minimumDate={minimum}
            accessibilityLabel={field.label}
            onValueChange={(_, picked) => onChange(toDateOnly(picked))}
          />
          <Button title="Clear" variant="plain" onPress={() => onChange(undefined)} />
        </View>
      </Field>
    );
  }

  function choose() {
    if (Platform.OS === 'ios') {
      // The picker itself takes the place of this button once there is a date.
      onChange(toDateOnly(minimum ?? new Date()));
      return;
    }
    DateTimePickerAndroid.open({
      value: date ?? minimum ?? new Date(),
      mode: 'date',
      minimumDate: minimum,
      onValueChange: (_, picked) => onChange(toDateOnly(picked)),
      neutralButton: date ? { label: 'Clear' } : undefined,
      onNeutralButtonPress: () => onChange(undefined),
    });
  }

  return (
    <Field {...field}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${field.label}, ${date ? formatDate(date.toISOString()) : 'no date'}`}
        onPress={choose}
        style={[look, { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }]}
      >
        <Icon name="calendar" />
        <Text color={date ? 'text' : 'muted'}>{date ? formatDate(date.toISOString()) : 'Choose a date'}</Text>
      </Pressable>
    </Field>
  );
}
