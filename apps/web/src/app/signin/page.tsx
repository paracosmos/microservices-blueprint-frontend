import { enabledOAuthProviders } from '@blueprint/auth';
import { safeNextPath } from '@blueprint/auth/client';
import { SignInPage } from '@blueprint/app/sign-in-page';

import { SignIn } from '@/components/sign-in';
import { SocialSignIn } from '@/components/social-sign-in';

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export default async function Page({
  searchParams,
}: Readonly<{
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const query = await searchParams;
  return (
    <SignInPage>
      <div className="flex w-full max-w-sm flex-col items-center gap-4">
        <SignIn />
        <SocialSignIn
          providers={enabledOAuthProviders()}
          next={safeNextPath(first(query.next), '/me')}
          error={first(query.error)}
          link={first(query.link)}
        />
      </div>
    </SignInPage>
  );
}
