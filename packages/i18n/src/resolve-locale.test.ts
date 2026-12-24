import { expect, it } from 'vitest';

import { resolveLocale } from './resolve-locale';

it.each([
  ['en', 'ko', 'en'],
  ['ko', 'en-US,en;q=0.9', 'ko'],
  ['fr', 'en', 'en'],
  [undefined, 'en-US', 'en'],
  [undefined, 'ko-KR,ko;q=0.9,en;q=0.8', 'ko'],
  [undefined, 'fr, en;q=0.5', 'en'],
  [undefined, 'en-US,ko-KR;q=0.9,ko;q=0.8,en;q=0.7', 'en'],
  [undefined, 'ko-KR,en-US;q=0.9,en;q=0.8,ko;q=0.7', 'ko'],
  [undefined, 'EN-us', 'en'],
  [undefined, '*', 'ko'],
  [undefined, 'fr', 'ko'],
  [undefined, 'en;q=0', 'ko'],
  [undefined, null, 'ko'],
  [undefined, '', 'ko'],
  [undefined, ';;q=,,', 'ko'],
])('cookie %s and header %s give %s', (cookie, header, locale) => {
  expect(resolveLocale(cookie, header)).toBe(locale);
});
