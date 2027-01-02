import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useInvitations, useMe } from '@/api/account';
import { Button } from '@/components/button';
import { LegalLinks } from '@/components/legal-links';
import { QueryScreen } from '@/components/query-view';
import { Row, Section } from '@/components/section';
import { Text } from '@/components/text';
import { confirm } from '@/lib/confirm';
import { countOf } from '@/lib/format';
import { pick } from '@/lib/pattern';
import { scanQueue } from '@/lib/scan-queue';
import { useSession } from '@/session/session-provider';
import { hues, HUES, radius, spacing } from '@/theme';

export function AccountScreen() {
  const router = useRouter();
  const { signOut } = useSession();
  const query = useMe();
  const invitations = useInvitations().data?.length ?? 0;
  const { solid, onSolid } = hues[pick(HUES, query.data?.id ?? '')];

  async function leave(userId: string | undefined) {
    await scanQueue.load();
    const unsent = scanQueue.snapshot().waiting.filter((scan) => scan.userId === userId).length;
    const sure = await confirm(
      unsent
        ? {
            title: `${countOf(unsent, 'check-in')} not sent yet`,
            message: 'Signing out deletes them. Connect to the internet first to send them.',
            action: 'Delete and sign out',
            destructive: true,
          }
        : {
            title: 'Sign out?',
            message: 'Tickets saved on this phone are removed until you sign in again.',
            action: 'Sign out',
          },
    );
    if (sure) {
      if (userId) {
        await scanQueue.forget(userId);
      }
      await signOut();
    }
  }

  return (
    <>
      <QueryScreen query={query}>
        {(me) => (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.lg }}>
              <View
                aria-hidden
                style={{
                  width: 72,
                  height: 72,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: radius.full,
                  backgroundColor: solid,
                }}
              >
                <Text variant="title" accessibilityRole="none" style={{ color: onSolid }}>
                  {`${me.firstName[0] ?? ''}${me.lastName[0] ?? ''}`.toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="title">{`${me.firstName} ${me.lastName}`}</Text>
                <Text variant="small" color="muted" selectable>
                  {me.email}
                </Text>
              </View>
            </View>
            <Section>
              {me.isSpeaker ? (
                <Row icon="speaker" title="Your talks" onPress={() => router.push('/my-talks')} />
              ) : null}
              <Row icon="certificate" title="Certificates" onPress={() => router.push('/certificates')} />
              <Row icon="bell" title="Notifications" onPress={() => router.push('/notifications')} />
              <Row
                icon="organize"
                title="Invitations"
                detail={invitations ? `${invitations} open` : undefined}
                onPress={() => router.push('/invitations')}
              />
              <Row icon="device" title="Signed-in devices" onPress={() => router.push('/devices')} />
            </Section>
            <Button title="Sign out" variant="secondary" onPress={() => void leave(me.id)} />
            <Button title="Delete account" variant="plain" onPress={() => router.push('/delete-account')} />
            <LegalLinks />
            <Text variant="caption" color="muted" style={{ textAlign: 'center' }}>
              Version {Constants.expoConfig?.version}
            </Text>
          </>
        )}
      </QueryScreen>
    </>
  );
}
