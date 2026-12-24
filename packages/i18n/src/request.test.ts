import { expect, it, vi } from 'vitest';

import { createRequestConfig } from './request';

const request = vi.hoisted(() => ({ cookie: '', language: '' }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => ({ value: request.cookie }) }),
  headers: async () => new Headers({ 'accept-language': request.language }),
}));
vi.mock('next-intl/server', () => ({
  getRequestConfig: (create: unknown) => create,
}));

const config = createRequestConfig(async (locale) => ({ app: locale }));
const load = () =>
  (config as unknown as () => Promise<Record<string, unknown>>)();

it('gives the texts of the shared packages and the app in one language', async () => {
  request.language = 'en-US';
  expect(await load()).toMatchObject({
    locale: 'en',
    timeZone: 'UTC',
    messages: { app: 'en', signOut: { action: 'Sign out' } },
  });
  request.cookie = 'ko';
  expect(await load()).toMatchObject({
    locale: 'ko',
    messages: { app: 'ko', signOut: { action: '로그아웃' } },
  });
});
