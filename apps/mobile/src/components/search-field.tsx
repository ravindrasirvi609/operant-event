import { Pressable, TextInput, View } from 'react-native';
import { spacing, type, useTheme } from '@/theme';
import { useInputStyle } from './field';
import { Icon } from './icon';

export function SearchField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange(value: string): void;
}) {
  const theme = useTheme();
  const look = useInputStyle();
  return (
    <View style={[look, { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 0 }]}>
      <Icon name="search" />
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={theme.muted}
        value={value}
        onChangeText={onChange}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        style={{ flex: 1, minHeight: 46, fontSize: type.body.fontSize, color: theme.text }}
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          hitSlop={12}
          onPress={() => onChange('')}
        >
          <Icon name="close" size={18} />
        </Pressable>
      ) : null}
    </View>
  );
}
