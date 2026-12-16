import {
  enabledOAuthProviders,
  fetchTermsInEffect,
  loadAuthConfig,
} from '@blueprint/auth';
import { safeNextPath } from '@blueprint/auth/client';
import { getSession } from '@blueprint/auth/next';
import { SignInPage } from '@blueprint/app/sign-in-page';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { SignUp } from '@/components/sign-up';
import { PRIVACY_PATH, TERMS_PATH } from '@/lib/legal';
import { ACCOUNT_PATH, signInHref } from '@/lib/routes';
import { firstParam, type SearchParams } from '@/lib/search-params';

export const metadata: Metadata = { title: '회원가입 | Blueprint' };

export default async function Page({
  searchParams,
}: Readonly<{ searchParams: SearchParams }>) {
  const next = safeNextPath(
    firstParam((await searchParams).next),
    ACCOUNT_PATH,
  );
  if (await getSession()) {
    redirect(next);
  }
  const terms = await fetchTermsInEffect(loadAuthConfig()).catch((error) => {
    console.error('terms lookup failed', error);
    return null;
  });

  return (
    <SignInPage>
      <div className="flex w-full max-w-sm flex-col items-center gap-4">
        {terms ? (
          <SignUp terms={terms} />
        ) : (
          <p role="alert" className="text-sm text-destructive">
            지금은 가입할 수 없습니다. 잠시 후 다시 시도해 주세요.
          </p>
        )}
        {terms?.length === 0 ? (
          <p className="text-center text-xs text-muted-foreground">
            가입하면{' '}
            <Link href={TERMS_PATH} className="underline">
              이용약관
            </Link>
            과{' '}
            <Link href={PRIVACY_PATH} className="underline">
              개인정보처리방침
            </Link>
            에 동의하는 것으로 봅니다.
          </p>
        ) : null}
        <p className="text-center text-sm text-muted-foreground">
          {enabledOAuthProviders().length > 0
            ? '이미 계정이 있거나 Google·GitHub로 시작하려면'
            : '이미 계정이 있으신가요?'}{' '}
          <Link href={signInHref(next)} className="underline">
            로그인
          </Link>
        </p>
      </div>
    </SignInPage>
  );
}
