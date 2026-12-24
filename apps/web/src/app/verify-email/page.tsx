import { SignInPage } from '@blueprint/app/sign-in-page';
import { getSession } from '@blueprint/auth/next';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';

import { VerifyEmail } from '@/components/verify-email';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('pages');
  return { title: `${t('verifyEmail')} | Blueprint` };
}

export default async function Page() {
  return (
    <SignInPage>
      <VerifyEmail signedIn={(await getSession()) !== null} />
    </SignInPage>
  );
}
