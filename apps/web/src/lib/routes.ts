export const POSTS_PATH = '/posts';
export const NEW_POST_PATH = '/posts/new';
/** Where a member lands without a `next`. */
export const ACCOUNT_PATH = '/me';
/** The page mailed verification links open. */
export const VERIFY_EMAIL_PATH = '/verify-email';

/** Sign-in page that returns to the given path afterwards. */
export const signInHref = (next: string) =>
  `/signin?next=${encodeURIComponent(next)}`;

/** Sign-up page that returns to the given path afterwards. */
export const signUpHref = (next: string) =>
  `/signup?next=${encodeURIComponent(next)}`;
