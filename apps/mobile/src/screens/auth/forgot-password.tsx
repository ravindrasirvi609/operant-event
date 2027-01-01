import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { requestPasswordReset } from '@/api/account';
import { errorMessage } from '@/api/errors';
import { Button } from '@/components/button';
import { TextField } from '@/components/field';
import { Notice } from '@/components/notice';
import { isEmail } from '@/lib/form';
import { spacing } from '@/theme';
import { AuthPage } from './auth-page';

export function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string>();
  const request = useMutation({ mutationFn: requestPasswordReset });

  function submit() {
    const valid = isEmail(email.trim());
    setError(valid ? undefined : 'Enter your email address.');
    if (valid) {
      request.mutate(email.trim());
    }
  }

  return (
    <AuthPage title="Reset your password" intro="We email you a link to choose a new password.">
      {request.isSuccess ? (
        // The same answer for every address, so that nobody can find out who has an account.
        <Notice tone="success" icon="mail">
          {`If ${request.variables} has an account, the link is on its way. Open it on this phone or a computer, then sign in here with your new password.`}
        </Notice>
      ) : null}
      {request.isError ? <Notice tone="danger">{errorMessage(request.error)}</Notice> : null}
      <View style={{ gap: spacing.lg }}>
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          error={error}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          returnKeyType="send"
          onSubmitEditing={submit}
        />
        <Button
          title={request.isSuccess ? 'Send again' : 'Send the link'}
          loading={request.isPending}
          onPress={submit}
        />
      </View>
    </AuthPage>
  );
}
