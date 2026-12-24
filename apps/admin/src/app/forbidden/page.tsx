import { needsAdminTotp } from '@blueprint/auth/next';
import { getTranslations } from 'next-intl/server';

import { LocaleSelect } from '@blueprint/app/locale-select';
import { SignOutButton } from '@blueprint/app/sign-out-button';

/** Where members set up two-step sign-in; unset leaves the instruction as text. */
const totpSetupUrl = process.env.MEMBER_TOTP_SETUP_URL;

export default async function ForbiddenPage() {
  const t = await getTranslations('forbidden');
  if (await needsAdminTotp()) {
    return (
      <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="font-heading text-2xl font-semibold">
          {t('totpTitle')}
        </h1>
        <p className="max-w-sm text-muted-foreground">{t('totpDescription')}</p>
        {totpSetupUrl ? (
          <a
            href={totpSetupUrl}
            className="text-sm underline underline-offset-3"
            rel="noreferrer"
          >
            {t('totpSetup')}
          </a>
        ) : null}
        <SignOutButton />
        <LocaleSelect />
      </main>
    );
  }
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="font-heading text-2xl font-semibold">{t('title')}</h1>
      <p className="max-w-sm text-muted-foreground">{t('description')}</p>
      <SignOutButton />
      <LocaleSelect />
    </main>
  );
}
