import Negotiator from 'negotiator';

import { DEFAULT_LOCALE, isLocale, type Locale } from './locales';

/** The language picked on this device, else the browser's first one that is offered, else the default. */
export const resolveLocale = (
  cookie: string | null | undefined,
  acceptLanguage: string | null | undefined,
): Locale => {
  if (isLocale(cookie)) {
    return cookie;
  }
  if (!acceptLanguage) {
    return DEFAULT_LOCALE;
  }
  const headers = { 'accept-language': acceptLanguage };
  // Matching by the base language keeps the browser's order when it lists `en-US` far from `en`.
  const wanted = new Negotiator({ headers })
    .languages()
    .map((tag) => tag.split('-')[0]?.toLowerCase());
  return wanted.find(isLocale) ?? DEFAULT_LOCALE;
};
