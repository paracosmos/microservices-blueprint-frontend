import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';

import { COMMON_MESSAGES } from './common';
import { LOCALE_COOKIE, type Locale } from './locales';
import { resolveLocale } from './resolve-locale';

/** The next-intl request config of an app: its own texts next to those of the shared packages. */
export const createRequestConfig = (
  loadMessages: (locale: Locale) => Promise<Record<string, unknown>>,
) =>
  getRequestConfig(async () => {
    const [jar, sent] = await Promise.all([cookies(), headers()]);
    const locale = resolveLocale(
      jar.get(LOCALE_COOKIE)?.value,
      sent.get('accept-language'),
    );
    const messages = {
      ...COMMON_MESSAGES[locale],
      ...(await loadMessages(locale)),
    };
    // One time zone, so the server and the browser render the same dates.
    return { locale, messages, timeZone: 'UTC' };
  });
