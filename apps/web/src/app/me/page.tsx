import { getSession } from '@blueprint/auth/next';
import { redirect } from 'next/navigation';

import { AccountCard } from '@blueprint/app/account-card';
import { SignOutButton } from '@blueprint/app/sign-out-button';
import { PushNotifications } from '@/components/push-notifications';
import { SiteHeader } from '@/components/site-header';

export default async function MePage() {
  const session = await getSession();
  if (!session) {
    redirect('/signin?next=/me');
  }

  // VAPID public key (RFC 8292) the backend signs pushes with; unset hides notifications.
  const vapidPublicKey = process.env.WEB_PUSH_PUBLIC_KEY;

  return (
    <>
      <SiteHeader>
        <SignOutButton />
      </SiteHeader>
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-10">
        <div className="flex w-full max-w-md flex-col gap-6">
          <AccountCard
            title="Your account"
            description={`Member id ${session.sub}`}
          />
          {vapidPublicKey ? (
            <PushNotifications vapidPublicKey={vapidPublicKey} />
          ) : null}
        </div>
      </main>
    </>
  );
}
