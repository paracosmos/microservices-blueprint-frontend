import { getSession } from '@blueprint/auth/next';

import { NotificationsLink } from './notifications-link';

/** The way to the notifications, for a signed-in member only. */
export async function MemberNotifications() {
  const session = await getSession();
  return session ? <NotificationsLink memberId={session.sub} /> : null;
}
