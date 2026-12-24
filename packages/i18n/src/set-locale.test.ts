import { afterEach, expect, it, vi } from 'vitest';

import { setLocale } from './set-locale';

afterEach(() => vi.unstubAllGlobals());

const written = (protocol: string) => {
  const set = vi.fn<(cookie: string) => void>();
  vi.stubGlobal('location', { protocol });
  vi.stubGlobal('document', {
    set cookie(value: string) {
      set(value);
    },
  });
  setLocale('en');
  return set.mock.calls[0]?.[0];
};

it('keeps the language for a year on the whole site', () => {
  expect(written('http:')).toBe(
    'NEXT_LOCALE=en; path=/; max-age=31536000; samesite=lax',
  );
  expect(written('https:')).toMatch(/; secure$/);
});
