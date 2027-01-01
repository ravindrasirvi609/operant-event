import { useRef, useState, type ComponentRef } from 'react';
import { View, type TextInput } from 'react-native';
import { errorMessage } from '@/api/errors';
import { Button } from '@/components/button';
import { TextField } from '@/components/field';
import { Notice } from '@/components/notice';
import { hasErrors, isEmail, type Errors } from '@/lib/form';
import { useSession, type NewPerson } from '@/session/session-provider';
import { spacing } from '@/theme';
import { AuthPage } from './auth-page';

const PASSWORD_LENGTH = 10;

export function SignUpScreen() {
  const { signUp } = useSession();
  const [person, setPerson] = useState<NewPerson>({ firstName: '', lastName: '', email: '', password: '' });
  const [errors, setErrors] = useState<Errors<keyof NewPerson>>({});
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const lastName = useRef<ComponentRef<typeof TextInput>>(null);
  const email = useRef<ComponentRef<typeof TextInput>>(null);
  const password = useRef<ComponentRef<typeof TextInput>>(null);

  const field = (key: keyof NewPerson) => ({
    value: person[key],
    error: errors[key],
    onChangeText: (value: string) => setPerson((current) => ({ ...current, [key]: value })),
  });

  async function submit() {
    const cleaned = {
      firstName: person.firstName.trim(),
      lastName: person.lastName.trim(),
      email: person.email.trim(),
      password: person.password,
    };
    const found = {
      firstName: cleaned.firstName ? undefined : 'Enter your first name.',
      lastName: cleaned.lastName ? undefined : 'Enter your last name.',
      email: isEmail(cleaned.email) ? undefined : 'Enter your email address.',
      password:
        cleaned.password.length >= PASSWORD_LENGTH
          ? undefined
          : `Use at least ${PASSWORD_LENGTH} characters.`,
    };
    setErrors(found);
    setProblem(undefined);
    if (hasErrors(found)) {
      return;
    }
    setBusy(true);
    try {
      await signUp(cleaned);
    } catch (error) {
      setProblem(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <AuthPage title="Create an account" intro="One account works for every event and organizer.">
      {problem ? <Notice tone="danger">{problem}</Notice> : null}
      <View style={{ gap: spacing.lg }}>
        <TextField
          label="First name"
          autoComplete="given-name"
          textContentType="givenName"
          hint="As it should be on your certificates."
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => lastName.current?.focus()}
          {...field('firstName')}
        />
        <TextField
          ref={lastName}
          label="Last name"
          autoComplete="family-name"
          textContentType="familyName"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => email.current?.focus()}
          {...field('lastName')}
        />
        <TextField
          ref={email}
          label="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="username"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => password.current?.focus()}
          {...field('email')}
        />
        <TextField
          ref={password}
          label="Password"
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          hint={`At least ${PASSWORD_LENGTH} characters.`}
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
          {...field('password')}
        />
        <Button title="Create account" loading={busy} onPress={() => void submit()} />
      </View>
    </AuthPage>
  );
}
