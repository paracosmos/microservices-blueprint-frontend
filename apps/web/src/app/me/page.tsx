import {
  enabledOAuthProviders,
  OAUTH_PROVIDERS,
  oauthLinkPath,
} from '@blueprint/auth';
import { getSession } from '@blueprint/auth/next';
import { redirect } from 'next/navigation';

import { AccountCard } from '@blueprint/app/account-card';
import { SignOutButton } from '@blueprint/app/sign-out-button';
import { ConnectedAccounts } from '@/components/connected-accounts';
import { PasswordChange } from '@/components/password-change';
import { PushNotifications } from '@/components/push-notifications';
import { SECTION, SettingsAccordion } from '@/components/settings-section';
import { SiteHeader } from '@/components/site-header';
import { TwoStep } from '@/components/two-step';

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export default async function MePage({
  searchParams,
}: Readonly<{
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const query = await searchParams;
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
          <AccountCard title="내 계정" description={`회원 ID ${session.sub}`} />
          <SettingsAccordion
            initial={
              query.linked || query.link_error ? [SECTION.signIn] : undefined
            }
          >
            <ConnectedAccounts
              providers={enabledOAuthProviders().map((id) => ({
                id,
                label: OAUTH_PROVIDERS[id].label,
                linkPath: oauthLinkPath(id),
              }))}
              linked={first(query.linked)}
              linkError={first(query.link_error)}
            />
            <PasswordChange />
            <TwoStep />
            {vapidPublicKey ? (
              <PushNotifications vapidPublicKey={vapidPublicKey} />
            ) : null}
          </SettingsAccordion>
        </div>
      </main>
    </>
  );
}
