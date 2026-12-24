import type { Locale } from '@blueprint/i18n/locales';
import { userSchema } from '@blueprint/schema';

import { call, json } from './api-error';

const ME = '/api/backend/api/v1/users/me';

export const ME_KEY = ['users', 'me'] as const;

/** Calls the backend through this app's BFF route, which adds the session token. */
export async function fetchMe() {
  const response = await fetch(ME);
  if (!response.ok) {
    throw new Error(`GET /api/v1/users/me returned ${response.status}`);
  }
  return userSchema.parse(await response.json());
}

/** Changes the language the member gets mail and push in. */
export const changeMailLocale = (locale: Locale) =>
  call('PATCH /api/v1/users/me', ME, userSchema, {
    ...json({ locale }),
    method: 'PATCH',
  });
