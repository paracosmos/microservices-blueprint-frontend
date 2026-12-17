import { enabledOAuthProviders, passwordResetEnabled } from '@blueprint/auth';
import { safeNextPath } from '@blueprint/auth/client';
import { SignInPage } from '@blueprint/app/sign-in-page';
import Link from 'next/link';

import { SignIn } from '@/components/sign-in';
import { SocialSignIn } from '@/components/social-sign-in';
import { PRIVACY_PATH, TERMS_PATH } from '@/lib/legal';
import { ACCOUNT_PATH, PASSWORD_RESET_PATH, signUpHref } from '@/lib/routes';
import { firstParam, type SearchParams } from '@/lib/search-params';

export default async function Page({
  searchParams,
}: Readonly<{ searchParams: SearchParams }>) {
  const query = await searchParams;
  const next = safeNextPath(firstParam(query.next), ACCOUNT_PATH);
  return (
    <SignInPage>
      <div className="flex w-full max-w-sm flex-col items-center gap-4">
        {firstParam(query.joined) === '1' ? (
          <p role="status" className="text-sm">
            가입되었습니다. 로그인해 주세요.
          </p>
        ) : null}
        {firstParam(query.reset) === '1' ? (
          <p role="status" className="text-sm">
            비밀번호를 바꿨습니다. 새 비밀번호로 로그인해 주세요.
          </p>
        ) : null}
        <SignIn
          passwordHint={
            passwordResetEnabled() ? (
              <Link href={PASSWORD_RESET_PATH} className="text-sm underline">
                비밀번호를 잊으셨나요?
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
          계정이 없으신가요?{' '}
          <Link href={signUpHref(next)} className="underline">
            회원가입
          </Link>
        </p>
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
