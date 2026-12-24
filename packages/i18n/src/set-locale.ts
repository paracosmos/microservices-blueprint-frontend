import { LOCALE_COOKIE, type Locale } from './locales';

const ONE_YEAR_SECONDS = 31_536_000;

/** Keeps the language on this device. Browser only. */
export const setLocale = (locale: Locale) => {
  const secure = globalThis.location.protocol === 'https:' ? '; secure' : '';
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax${secure}`;
};
