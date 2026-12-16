import { SignInPage } from '@blueprint/app/sign-in-page';
import { getSession } from '@blueprint/auth/next';
import type { Metadata } from 'next';

import { VerifyEmail } from '@/components/verify-email';

export const metadata: Metadata = { title: '이메일 인증 | Blueprint' };

export default async function Page() {
  return (
    <SignInPage>
      <VerifyEmail signedIn={(await getSession()) !== null} />
    </SignInPage>
  );
}
