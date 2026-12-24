import { enabledOAuthProviders, passwordResetEnabled } from '@blueprint/auth';
import { safeNextPath } from '@blueprint/auth/client';
import { SignInPage } from '@blueprint/app/sign-in-page';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

import { SignIn } from '@/components/sign-in';
import { SocialSignIn } from '@/components/social-sign-in';
import { PRIVACY_PATH, TERMS_PATH } from '@/lib/legal';
import { ACCOUNT_PATH, PASSWORD_RESET_PATH, signUpHref } from '@/lib/routes';
import { firstParam, type SearchParams } from '@/lib/search-params';

export default async function Page({
  searchParams,
}: Readonly<{ searchParams: SearchParams }>) {
  const t = await getTranslations('signInPage');
  const query = await searchParams;
  const next = safeNextPath(firstParam(query.next), ACCOUNT_PATH);
  return (
    <SignInPage>
      <div className="flex w-full max-w-sm flex-col items-center gap-4">
        {firstParam(query.joined) === '1' ? (
          <p role="status" className="text-sm">
            {t('joined')}
          </p>
        ) : null}
        {firstParam(query.reset) === '1' ? (
          <p role="status" className="text-sm">
            {t('passwordChanged')}
          </p>
        ) : null}
        <SignIn
          passwordHint={
            passwordResetEnabled() ? (
              <Link href={PASSWORD_RESET_PATH} className="text-sm underline">
                {t('forgotPassword')}
              </Link>
            ) : null
          }
        />
        <SocialSignIn
          providers={enabledOAuthProviders()}
          next={next}
          error={firstParam(query.error)}
          link={firstParam(query.link)}
        />
        <p className="text-center text-sm text-muted-foreground">
          {t.rich('signUp', {
            link: (text) => (
              <Link href={signUpHref(next)} className="underline">
                {text}
              </Link>
            ),
          })}
        </p>
        <p className="text-center text-xs text-muted-foreground">
          {t.rich('consent', {
            terms: (text) => (
              <Link href={TERMS_PATH} className="underline">
                {text}
              </Link>
            ),
            privacy: (text) => (
              <Link href={PRIVACY_PATH} className="underline">
                {text}
              </Link>
            ),
          })}
        </p>
      </div>
    </SignInPage>
  );
}
