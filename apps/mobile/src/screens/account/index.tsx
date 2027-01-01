import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useInvitations, useMe } from '@/api/account';
import { Button } from '@/components/button';
import { QueryScreen } from '@/components/query-view';
import { Detail, Row, Section } from '@/components/section';
import { Text } from '@/components/text';
import { confirm } from '@/lib/confirm';
import { countOf } from '@/lib/format';
import { scanQueue } from '@/lib/scan-queue';
import { useSession } from '@/session/session-provider';

export function AccountScreen() {
  const router = useRouter();
  const { signOut } = useSession();
  const query = useMe();
  const invitations = useInvitations().data?.length ?? 0;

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
            <Section>
              <Detail label="Name">{`${me.firstName} ${me.lastName}`}</Detail>
              <Detail label="Email">{me.email}</Detail>
            </Section>
            <Section>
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
            <Text variant="caption" color="muted" style={{ textAlign: 'center' }}>
              Version {Constants.expoConfig?.version}
            </Text>
          </>
        )}
      </QueryScreen>
    </>
  );
}
