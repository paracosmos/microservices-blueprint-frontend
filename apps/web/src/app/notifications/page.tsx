import { requireSession } from '@blueprint/auth/next';
import { getTranslations } from 'next-intl/server';

import { NotificationList } from '@/components/notifications/notification-list';
import { SiteHeader } from '@/components/site-header';
import { NOTIFICATIONS_PATH, signInHref } from '@/lib/routes';

export default async function NotificationsPage() {
  const session = await requireSession({
    signInPath: signInHref(NOTIFICATIONS_PATH),
  });
  const t = await getTranslations('notifications');

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          {t('title')}
        </h1>
        <NotificationList memberId={session.sub} />
      </main>
    </>
  );
}
