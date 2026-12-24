export const POSTS_PATH = '/posts';
export const NEW_POST_PATH = '/posts/new';
export const NOTIFICATIONS_PATH = '/notifications';
/** Where a member lands without a `next`. */
export const ACCOUNT_PATH = '/me';
/** The page mailed verification links open. */
export const VERIFY_EMAIL_PATH = '/verify-email';

export const SIGN_IN_PATH = '/signin';
export const PASSWORD_RESET_PATH = '/password-reset';
/** Sign-in page that confirms a password reset. */
export const PASSWORD_CHANGED_PATH = `${SIGN_IN_PATH}?reset=1`;

/** Sign-in page that returns to the given path afterwards. */
export const signInHref = (next: string) =>
  `/signin?next=${encodeURIComponent(next)}`;

/** Sign-up page that returns to the given path afterwards. */
export const signUpHref = (next: string) =>
  `/signup?next=${encodeURIComponent(next)}`;
