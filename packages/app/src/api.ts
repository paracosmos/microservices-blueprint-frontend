import type { Locale } from '@blueprint/i18n/locales';
import { avatarSchema, userSchema } from '@blueprint/schema';

import { call, json, request } from './api-error';

const ME = '/api/backend/api/v1/users/me';

export const ME_KEY = ['users', 'me'] as const;

const AVATAR = `${ME}/avatar`;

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

/** Stores a square WebP or JPEG as the member's photo. */
export const changePhoto = (photo: Blob) =>
  call('PUT /api/v1/users/me/avatar', AVATAR, avatarSchema, {
    method: 'PUT',
    headers: { 'content-type': photo.type },
    body: photo,
  });

/** Deletes the photo the member uploaded. */
export const deletePhoto = () =>
  request('DELETE /api/v1/users/me/avatar', AVATAR, { method: 'DELETE' });
