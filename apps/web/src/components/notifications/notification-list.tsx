'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useRef } from 'react';

import { ListError } from '@blueprint/app/list-controls';
import { useBoardFormat } from '@blueprint/app/use-board-format';
import type { Notification } from '@blueprint/schema';
import { Badge } from '@blueprint/ui/components/badge';
import { Button } from '@blueprint/ui/components/button';
import { Skeleton } from '@blueprint/ui/components/skeleton';

import {
  commentedPostHref,
  notificationsQuery,
  unreadIds,
  useMarkRead,
} from '@/lib/notifications';

/** The member's latest notifications; opening one marks it as read, seeing the list does not. */
export const NotificationList = ({ memberId }: { memberId: string }) => {
  const t = useTranslations();
  const list = useRef<HTMLUListElement>(null);
  const notifications = useQuery(notificationsQuery(memberId));
  const open = useMarkRead(memberId);
  const readAll = useMarkRead(memberId);

  if (notifications.isPending) {
    return <Skeleton className="h-24 w-full" />;
  }
  if (!notifications.data) {
    return (
      <ListError
        message={t('notifications.loadFailed')}
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => notifications.refetch()}
          >
            {t('list.retry')}
          </Button>
        }
      />
    );
  }
  if (notifications.data.length === 0) {
    return <p className="text-muted-foreground">{t('notifications.empty')}</p>;
  }
  const unread = unreadIds(notifications.data);
  const markAll = async () => {
    await readAll.mutateAsync(unread);
    // The button goes away with the last unread one.
    list.current?.focus();
  };

  return (
    <div className="flex flex-col gap-4">
      {unread.length > 0 && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {readAll.isError && (
            <p role="alert" className="text-sm text-destructive">
              {t('notifications.readFailed')}
            </p>
          )}
          <Button variant="outline" size="sm" onClick={markAll}>
            {t('notifications.readAll')}
          </Button>
        </div>
      )}
      <ul
        ref={list}
        tabIndex={-1}
        aria-label={t('notifications.title')}
        className="divide-y rounded-lg border outline-none"
      >
        {notifications.data.map((notification) => (
          <NotificationItem
            key={notification.id}
            notification={notification}
            onOpen={() => {
              if (!notification.readAt) {
                open.mutate([notification.id]);
              }
            }}
          />
        ))}
      </ul>
    </div>
  );
};

interface NotificationItemProps {
  notification: Notification;
  onOpen: () => void;
}

const NotificationItem = ({ notification, onOpen }: NotificationItemProps) => {
  const t = useTranslations('notifications');
  const format = useBoardFormat();
  const href = commentedPostHref(notification);
  return (
    <li className="flex flex-col gap-1 px-4 py-3">
      <span className="flex items-center justify-between gap-2">
        {href ? (
          <Link
            href={href}
            onClick={onOpen}
            className="font-medium hover:underline"
          >
            {t('commentOnPost')}
          </Link>
        ) : (
          <span className="font-medium">{t('other')}</span>
        )}
        {!notification.readAt && (
          <Badge variant="secondary">{t('unread')}</Badge>
        )}
      </span>
      <span className="text-xs text-muted-foreground">
        {format.date(Date.parse(notification.createdAt))}
      </span>
    </li>
  );
};
