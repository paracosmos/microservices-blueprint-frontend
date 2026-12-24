'use client';

import { useQuery } from '@tanstack/react-query';
import { BellIcon } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { NOTIFICATIONS_MAX } from '@blueprint/schema';
import { Badge } from '@blueprint/ui/components/badge';
import { buttonVariants } from '@blueprint/ui/components/button';

import { notificationsQuery, unreadIds } from '@/lib/notifications';
import { NOTIFICATIONS_PATH } from '@/lib/routes';

/** Links to the notifications with the number unread; without a number when it cannot be read. */
export const NotificationsLink = ({ memberId }: { memberId: string }) => {
  const t = useTranslations('notifications');
  const { data = [] } = useQuery(notificationsQuery(memberId));
  const unread = unreadIds(data).length;
  // A full list may leave older ones out.
  const count = unread >= NOTIFICATIONS_MAX ? `${unread}+` : String(unread);

  return (
    <Link
      href={NOTIFICATIONS_PATH}
      aria-label={unread > 0 ? t('linkUnread', { count }) : t('title')}
      className={buttonVariants({
        variant: 'outline',
        size: 'icon',
        className: 'relative',
      })}
    >
      <BellIcon />
      {unread > 0 && (
        <Badge className="absolute -top-1.5 -right-1.5 h-4 min-w-4 px-1 text-[0.625rem]">
          {count}
        </Badge>
      )}
    </Link>
  );
};
