import { useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, useTheme } from '@/theme';
import type { Option } from './choices';
import { Field, TextField, useInputStyle, type FieldProps } from './field';
import { Icon } from './icon';
import { Row } from './section';
import { Text } from './text';

const SEARCH_FROM = 10;

/** One choice out of a list that is too long for the screen itself. */
export function SelectField<Value extends string>({
  options,
  value,
  onChange,
  placeholder = 'Choose one',
  ...field
}: FieldProps & {
  options: readonly Option<Value>[];
  value: NoInfer<Value> | undefined;
  onChange(value: NoInfer<Value>): void;
  placeholder?: string;
}) {
  const theme = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const look = useInputStyle(field.error);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const chosen = options.find((option) => option.value === value);
  const wanted = search.trim().toLowerCase();
  const found = options.filter(({ label, detail }) =>
    `${label} ${detail ?? ''}`.toLowerCase().includes(wanted),
  );

  function close() {
    setOpen(false);
    setSearch('');
  }

  return (
    <Field {...field}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${field.label}, ${chosen?.label ?? placeholder}`}
        accessibilityHint="Opens the list"
        onPress={() => setOpen(true)}
        style={[look, { flexDirection: 'row', alignItems: 'center', gap: spacing.sm }]}
      >
        <Text color={chosen ? 'text' : 'muted'} style={{ flex: 1 }}>
          {chosen?.label ?? placeholder}
        </Text>
        <Icon name="next" size={16} />
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={close}>
        <View style={{ flex: 1, paddingTop: top, backgroundColor: theme.background }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.lg, gap: spacing.md }}>
            <Text variant="title" style={{ flex: 1 }}>
              {field.label}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={close}>
              <Icon name="close" color="text" size={22} />
            </Pressable>
          </View>
          {options.length >= SEARCH_FROM ? (
            <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
              <TextField label="Search" value={search} onChangeText={setSearch} autoCorrect={false} />
            </View>
          ) : null}
          <FlatList
            data={found}
            keyExtractor={(option) => option.value}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: bottom + spacing.lg }}
            ListEmptyComponent={
              <Text color="muted" style={{ padding: spacing.lg }}>
                Nothing matches your search.
              </Text>
            }
            renderItem={({ item }) => (
              <Row
                title={item.label}
                detail={item.detail}
                opens={false}
                end={item.value === value ? <Icon name="check" color="link" /> : undefined}
                onPress={() => {
                  onChange(item.value);
                  close();
                }}
              />
            )}
          />
        </View>
      </Modal>
    </Field>
  );
}
