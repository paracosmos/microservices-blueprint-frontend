import { getSession } from '@blueprint/auth/next';
import { redirect } from 'next/navigation';

import { ProfileCard } from '@/components/profile-card';
import { SignOutButton } from '@/components/sign-out-button';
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
        <ProfileCard subject={session.sub} />
      </main>
    </>
  );
}
