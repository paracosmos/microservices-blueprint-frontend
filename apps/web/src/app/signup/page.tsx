import {
  enabledOAuthProviders,
  fetchTermsInEffect,
  loadAuthConfig,
} from '@blueprint/auth';
import { safeNextPath } from '@blueprint/auth/client';
import { getSession } from '@blueprint/auth/next';
import { DEFAULT_LOCALE, type Locale } from '@blueprint/i18n/locales';
import { SignInPage } from '@blueprint/app/sign-in-page';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';

import { SignUp } from '@/components/sign-up';
import { PRIVACY_PATH, TERMS_PATH } from '@/lib/legal';
import { ACCOUNT_PATH, signInHref } from '@/lib/routes';
import { firstParam, type SearchParams } from '@/lib/search-params';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('pages');
  return { title: `${t('signUp')} | Blueprint` };
}

/** The terms in `locale`, and the originals to show under a translation. */
const termsIn = async (locale: Locale) => {
  const config = loadAuthConfig();
  const [shown, originals] = await Promise.all([
    fetchTermsInEffect(config, locale),
    locale === DEFAULT_LOCALE ? [] : fetchTermsInEffect(config, DEFAULT_LOCALE),
  ]);
  return { shown, originals };
};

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
  const t = await getTranslations('signUpPage');
  const locale = await getLocale();
  const terms = await termsIn(locale).catch((error) => {
    console.error('terms lookup failed', error);
    return null;
  });

  return (
    <SignInPage>
      <div className="flex w-full max-w-sm flex-col items-center gap-4">
        {terms ? (
          <SignUp
            locale={locale}
            terms={terms.shown}
            originals={terms.originals}
          />
        ) : (
          <p role="alert" className="text-sm text-destructive">
            {t('unavailable')}
          </p>
        )}
        {terms?.shown.length === 0 ? (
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
        ) : null}
        <p className="text-center text-sm text-muted-foreground">
          {t.rich(
            enabledOAuthProviders().length > 0 ? 'signInOrSocial' : 'signIn',
            {
              link: (text) => (
                <Link href={signInHref(next)} className="underline">
                  {text}
                </Link>
              ),
            },
          )}
        </p>
      </div>
    </SignInPage>
  );
}
