import { Stack, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useClearNotifications, useMarkRead, useNotifications } from '@/api/account';
import { errorMessage } from '@/api/errors';
import type { Notification } from '@/api/types';
import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { Notice } from '@/components/notice';
import { QueryList } from '@/components/query-list';
import { Row } from '@/components/section';
import { confirm } from '@/lib/confirm';
import { formatDateTime } from '@/lib/format';
import { notificationLink } from '@/lib/notification-link';
import { radius, useTheme } from '@/theme';

export function NotificationsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const query = useNotifications();
  const markRead = useMarkRead();
  const clear = useClearNotifications();

  function open(notification: Notification) {
    if (!notification.readAt) {
      markRead.mutate(notification.id);
    }
    const link = notificationLink(notification);
    if (link) {
      router.push(link);
    }
  }

  async function clearAll() {
    const sure = await confirm({
      title: 'Clear all notifications?',
      message: 'They are removed here and on the website.',
      action: 'Clear all',
      destructive: true,
    });
    if (sure) {
      clear.mutate();
    }
  }

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () =>
            query.data?.length ? (
              <Button
                title="Clear all"
                variant="plain"
                loading={clear.isPending}
                onPress={() => void clearAll()}
              />
            ) : null,
        }}
      />
      <QueryList
        query={query}
        items={query.data}
        header={clear.isError ? <Notice tone="danger">{errorMessage(clear.error)}</Notice> : null}
        empty={
          <EmptyState icon="bell" title="No notifications">
            News about your registrations, abstracts and reviews is here.
          </EmptyState>
        }
        renderItem={(notification) => (
          <Row
            title={notification.title}
            detail={`${notification.message}\n${formatDateTime(notification.createdAt)}`}
            opens={notificationLink(notification) !== null}
            end={
              notification.readAt ? null : (
                <View
                  accessible
                  accessibilityLabel="Unread"
                  style={{ width: 10, height: 10, borderRadius: radius.full, backgroundColor: theme.brand }}
                />
              )
            }
            onPress={() => open(notification)}
          />
        )}
      />
    </>
  );
}
