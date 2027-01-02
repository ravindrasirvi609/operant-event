import { useState } from 'react';
import { View } from 'react-native';
import { useDeleteAccount, useMe } from '@/api/account';
import { errorMessage } from '@/api/errors';
import { Button } from '@/components/button';
import { TextField } from '@/components/field';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { confirm } from '@/lib/confirm';
import { countOf, formatDate } from '@/lib/format';
import { scanQueue } from '@/lib/scan-queue';
import { useSession } from '@/session/session-provider';
import { spacing } from '@/theme';

export function DeleteAccountScreen() {
  const userId = useMe().data?.id;
  const { signOut } = useSession();
  const deletion = useDeleteAccount();
  const [password, setPassword] = useState('');

  async function submit() {
    await scanQueue.load();
    const unsent = scanQueue.snapshot().waiting.filter((scan) => scan.userId === userId).length;
    const sure = await confirm({
      title: 'Delete your account?',
      message: unsent
        ? `${countOf(unsent, 'check-in')} not sent yet will be lost. You are signed out on all devices.`
        : 'You are signed out on all devices.',
      action: 'Delete account',
      destructive: true,
    });
    if (sure) {
      deletion.mutate(password);
    }
  }

  async function leave() {
    if (userId) {
      await scanQueue.forget(userId);
    }
    await signOut();
  }

  if (deletion.data) {
    return (
      <Screen>
        <Text variant="title">Your account is closed</Text>
        <Text>
          {`It is deleted on ${formatDate(deletion.data.deletesAt)}. To keep it, log in on the website before then.`}
        </Text>
        <Button title="Done" onPress={() => void leave()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={{ gap: spacing.md }}>
        <Text>
          Your account is closed at once. For 30 days you can still keep it by logging in on the website. After that
          your name and email address are removed for good.
        </Text>
        <Text color="muted">Payments, invoices and the abstracts you submitted stay with the organizers.</Text>
      </View>
      {deletion.isError ? <Notice tone="danger">{errorMessage(deletion.error)}</Notice> : null}
      <TextField
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
      />
      <Button
        title="Delete account"
        variant="danger"
        disabled={!password}
        loading={deletion.isPending}
        onPress={() => void submit()}
      />
    </Screen>
  );
}
