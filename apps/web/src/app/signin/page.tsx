import { enabledOAuthProviders } from '@blueprint/auth';
import { safeNextPath } from '@blueprint/auth/client';
import { SignInPage } from '@blueprint/app/sign-in-page';
import Link from 'next/link';

import { SignIn } from '@/components/sign-in';
import { SocialSignIn } from '@/components/social-sign-in';
import { PRIVACY_PATH, TERMS_PATH } from '@/lib/legal';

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
        <p className="text-center text-xs text-muted-foreground">
          로그인하면{' '}
          <Link href={TERMS_PATH} className="underline">
            이용약관
          </Link>
          과{' '}
          <Link href={PRIVACY_PATH} className="underline">
            개인정보처리방침
          </Link>
          에 동의하는 것으로 봅니다.
        </p>
      </div>
    </SignInPage>
  );
}
