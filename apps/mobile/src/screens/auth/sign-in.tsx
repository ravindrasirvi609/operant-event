import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { TextInput, View } from 'react-native';
import { errorMessage } from '@/api/errors';
import { Button } from '@/components/button';
import { TextField } from '@/components/field';
import { Notice } from '@/components/notice';
import { hasErrors, isEmail, type Errors } from '@/lib/form';
import { useSession } from '@/session/session-provider';
import { spacing } from '@/theme';
import { AuthPage } from './auth-page';

export function SignInScreen() {
  const router = useRouter();
  const { signIn, expired } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors<'email' | 'password'>>({});
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);

  async function submit() {
    const found = {
      email: isEmail(email.trim()) ? undefined : 'Enter your email address.',
      password: password ? undefined : 'Enter your password.',
    };
    setErrors(found);
    setProblem(undefined);
    if (hasErrors(found)) {
      return;
    }
    setBusy(true);
    try {
      await signIn(email.trim(), password);
    } catch (error) {
      setProblem(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <AuthPage title="Sign in" intro="Your tickets, abstracts, reviews and events in one place.">
      {problem ? (
        <Notice tone="danger">{problem}</Notice>
      ) : expired ? (
        <Notice>Your session ended. Sign in again to continue.</Notice>
      ) : null}
      <View style={{ gap: spacing.lg }}>
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={errors.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="username"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordInput.current?.focus()}
        />
        <TextField
          ref={passwordInput}
          label="Password"
          value={password}
          onChangeText={setPassword}
          error={errors.password}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
        <Button title="Sign in" loading={busy} onPress={() => void submit()} />
      </View>
      <View style={{ gap: spacing.sm }}>
        <Button title="Create an account" variant="secondary" onPress={() => router.push('/sign-up')} />
        <Button
          title="Forgot your password?"
          variant="plain"
          onPress={() => router.push('/forgot-password')}
        />
      </View>
    </AuthPage>
  );
}
