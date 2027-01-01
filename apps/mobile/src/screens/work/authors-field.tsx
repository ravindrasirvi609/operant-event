import { View } from 'react-native';
import { Button } from '@/components/button';
import { Choices } from '@/components/choices';
import { Field, TextField } from '@/components/field';
import { Text } from '@/components/text';
import { newAuthor, type AuthorDraft } from '@/lib/abstract-form';
import { radius, spacing, useTheme } from '@/theme';

type Role = 'isPresenting' | 'isCorresponding';
const ROLES: { value: Role; label: string }[] = [
  { value: 'isPresenting', label: 'Presents this abstract' },
  { value: 'isCorresponding', label: 'Is the contact for questions' },
];

/** The authors in order. One of them presents, and one can be the contact. */
export function AuthorsField({
  authors,
  onChange,
  error,
}: {
  authors: AuthorDraft[];
  onChange(authors: AuthorDraft[]): void;
  error?: string;
}) {
  const theme = useTheme();

  const change = (index: number, changes: Partial<AuthorDraft>) =>
    onChange(authors.map((author, other) => (other === index ? { ...author, ...changes } : author)));

  const toggle = (index: number, role: Role) =>
    onChange(
      authors.map((author, other) => ({ ...author, [role]: other === index ? !author[role] : false })),
    );

  return (
    <Field label="Authors" error={error} hint="In the order they should be printed.">
      <View style={{ gap: spacing.md }}>
        {authors.map((author, index) => (
          <View
            key={index}
            style={{
              gap: spacing.lg,
              padding: spacing.lg,
              borderWidth: 1,
              borderColor: theme.border,
              borderRadius: radius.md,
              borderCurve: 'continuous',
              backgroundColor: theme.card,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text variant="heading">Author {index + 1}</Text>
              {authors.length > 1 ? (
                <Button
                  title="Remove"
                  variant="plain"
                  onPress={() => onChange(authors.filter((_, other) => other !== index))}
                />
              ) : null}
            </View>
            <TextField
              label="First name"
              value={author.firstName}
              onChangeText={(firstName) => change(index, { firstName })}
            />
            <TextField
              label="Last name"
              value={author.lastName}
              onChangeText={(lastName) => change(index, { lastName })}
            />
            <TextField
              label="Email (optional)"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={author.email}
              onChangeText={(email) => change(index, { email })}
            />
            <TextField
              label="Institution (optional)"
              value={author.institution}
              onChangeText={(institution) => change(index, { institution })}
            />
            <Choices
              label="Role"
              multiple
              options={ROLES}
              selected={ROLES.map(({ value }) => value).filter((role) => author[role])}
              onToggle={(role) => toggle(index, role)}
            />
          </View>
        ))}
        <Button
          title="Add an author"
          icon="add"
          variant="secondary"
          onPress={() => onChange([...authors, newAuthor(authors.length === 0)])}
        />
      </View>
    </Field>
  );
}
