import { useAuthSessions, useRevokeSession } from '@/api/account';
import { errorMessage } from '@/api/errors';
import type { AuthSession } from '@/api/types';
import { Notice } from '@/components/notice';
import { QueryScreen } from '@/components/query-view';
import { Row, Section } from '@/components/section';
import { confirm } from '@/lib/confirm';
import { deviceName } from '@/lib/device-name';
import { formatDateTime } from '@/lib/format';

export function DevicesScreen() {
  const query = useAuthSessions();
  const revoke = useRevokeSession();

  async function signOut({ id, userAgent }: AuthSession) {
    const sure = await confirm({
      title: `Sign out ${deviceName(userAgent)}?`,
      message: 'If it is this phone, you have to sign in again here.',
      action: 'Sign out',
      destructive: true,
    });
    if (sure) {
      revoke.mutate(id);
    }
  }

  return (
    <QueryScreen query={query}>
      {(sessions) => (
        <>
          {revoke.isError ? <Notice tone="danger">{errorMessage(revoke.error)}</Notice> : null}
          <Section footer="Tap a device you don't recognize to sign it out.">
            {sessions.map((session) => (
              <Row
                key={session.id}
                icon="device"
                title={deviceName(session.userAgent)}
                detail={[`Signed in ${formatDateTime(session.createdAt)}`, session.ipAddress]
                  .filter(Boolean)
                  .join('\n')}
                opens={false}
                onPress={() => void signOut(session)}
              />
            ))}
          </Section>
        </>
      )}
    </QueryScreen>
  );
}
