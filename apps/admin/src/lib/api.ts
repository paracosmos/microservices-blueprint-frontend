import { userSchema } from '@blueprint/schema';

/** Calls the backend through this app's BFF route, which adds the session token. */
export async function fetchMe() {
  const response = await fetch('/api/backend/api/v1/users/me');
  if (!response.ok) {
    throw new Error(`GET /api/v1/users/me returned ${response.status}`);
  }
  return userSchema.parse(await response.json());
}
