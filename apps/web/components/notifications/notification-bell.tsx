
'use client';

import { useNotifications } from '@/hooks/use-notifications';
import { ButtonLink } from '@/components/ui/button-link';
import { Bell } from 'lucide-react';

export function NotificationBell() {
  const notificationsQuery = useNotifications();

  const unreadCount = (notificationsQuery.data ?? []).filter(
    (notification) => notification.readAt === null,
  ).length;

  return (
    <ButtonLink
      variant="ghost"
      size="icon"
      href="/notifications"
      aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
      className="relative max-md:size-9"
    >
      <Bell aria-hidden="true" />
      {unreadCount > 0 ? (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums"
        >
          {unreadCount > 99 ? '99+' : unreadCount}
        </span>
      ) : null}
    </ButtonLink>
  );
}
