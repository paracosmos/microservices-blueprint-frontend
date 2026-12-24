import { enabledOAuthProviders, passwordResetEnabled } from '@blueprint/auth';
import { SignInPage } from '@blueprint/app/sign-in-page';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';

import { PasswordReset } from '@/components/password-reset';
import { SIGN_IN_PATH } from '@/lib/routes';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('pages');
  return { title: `${t('passwordReset')} | Blueprint` };
}

export default async function Page() {
  if (!passwordResetEnabled()) {
    notFound();
  }
  const t = await getTranslations('passwordReset');
  return (
    <SignInPage>
      <div className="flex w-full max-w-sm flex-col items-center gap-4">
        <PasswordReset hasSocialSignIn={enabledOAuthProviders().length > 0} />
        <p className="text-center text-sm text-muted-foreground">
          <Link href={SIGN_IN_PATH} className="underline">
            {t('back')}
          </Link>
        </p>
      </div>
    </SignInPage>
  );
}
