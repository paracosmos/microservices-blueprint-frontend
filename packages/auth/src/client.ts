import type { SignIn } from '@blueprint/schema';

export class SignInError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'SignInError';
  }
}

/** Browser side of the BFF: the tokens never reach this code, only the cookies do. */
export async function postSignIn(values: SignIn): Promise<void> {
  const response = await fetch('/api/auth/signin', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(values),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new SignInError(body.error ?? 'unknown');
  }
}

export async function postSignOut(): Promise<void> {
  await fetch('/api/auth/signout', { method: 'POST' });
}

export function signInErrorMessage(error: unknown): string {
  if (error instanceof SignInError && error.code === 'invalid_credentials') {
    return 'Wrong email or password.';
  }
  return 'Sign-in is unavailable right now. Try again later.';
}

/** Keeps a post-sign-in redirect on this site. */
export function safeNextPath(
  next: string | null | undefined,
  fallback = '/',
): string {
  // URL parsing drops tabs and newlines and reads `\` as `/`, so `/\t/evil.test` would become `//evil.test`.
  return next &&
    next.startsWith('/') &&
    !next.startsWith('//') &&
    ![...next].some(
      (char) => char === '\\' || char <= '\u001f' || char === '\u007f',
    )
    ? next
    : fallback;
}
