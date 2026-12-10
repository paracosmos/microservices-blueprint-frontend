import { loadAuthConfig } from '@blueprint/auth';

/** Fails the server start when the auth settings are incomplete. */
export const register = () => {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    loadAuthConfig();
  }
};
