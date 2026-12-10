export const POSTS_PATH = '/posts';
export const NEW_POST_PATH = '/posts/new';

/** Sign-in page that returns to the given path afterwards. */
export const signInHref = (next: string) =>
  `/signin?next=${encodeURIComponent(next)}`;
