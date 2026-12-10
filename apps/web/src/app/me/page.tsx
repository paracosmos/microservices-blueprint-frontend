import { getSession } from '@blueprint/auth/next';
import { redirect } from 'next/navigation';

import { AccountCard } from '@blueprint/app/account-card';
import { SignOutButton } from '@blueprint/app/sign-out-button';
import { SiteHeader } from '@/components/site-header';

export default async function MePage() {
  const session = await getSession();
  if (!session) {
    redirect('/signin?next=/me');
  }

  return (
    <>
      <SiteHeader>
        <SignOutButton />
      </SiteHeader>
      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-10">
        <div className="w-full max-w-md">
          <AccountCard
            title="Your account"
            description={`Member id ${session.sub}`}
          />
        </div>
      </main>
    </>
  );
}
