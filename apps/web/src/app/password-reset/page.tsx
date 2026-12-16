import { enabledOAuthProviders, passwordResetEnabled } from '@blueprint/auth';
import { SignInPage } from '@blueprint/app/sign-in-page';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { PasswordReset } from '@/components/password-reset';
import { SIGN_IN_PATH } from '@/lib/routes';

export const metadata: Metadata = { title: '비밀번호 재설정 | Blueprint' };

export default function Page() {
  if (!passwordResetEnabled()) {
    notFound();
  }
  return (
    <SignInPage>
      <div className="flex w-full max-w-sm flex-col items-center gap-4">
        <PasswordReset hasSocialSignIn={enabledOAuthProviders().length > 0} />
        <p className="text-center text-sm text-muted-foreground">
          <Link href={SIGN_IN_PATH} className="underline">
            로그인으로 돌아가기
          </Link>
        </p>
      </div>
    </SignInPage>
  );
}
