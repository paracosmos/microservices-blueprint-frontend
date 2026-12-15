import type { SignIn } from '@blueprint/schema';

export class SignInError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = 'SignInError';
  }
}

export interface SignInResult {
  /** The member has two-step sign-in on: a one-time code finishes it (postMfaCode). */
  mfaRequired: boolean;
}

const postJson = async (path: string, body: unknown): Promise<Response> => {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const error = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new SignInError(error.error ?? 'unknown');
  }
  return response;
};

/** Browser side of the BFF: the tokens never reach this code, only the cookies do. */
export async function postSignIn(values: SignIn): Promise<SignInResult> {
  const response = await postJson('/api/auth/signin', values);
  const body = (await response.json().catch(() => ({}))) as {
    mfaRequired?: unknown;
  };
  return { mfaRequired: body.mfaRequired === true };
}

/** Finishes a sign-in that waits for a one-time code from an authenticator app. */
export async function postMfaCode(code: string): Promise<void> {
  await postJson('/api/auth/mfa', { code });
}

export async function postSignOut(): Promise<void> {
  await fetch('/api/auth/signout', { method: 'POST' });
}

const MFA_ERRORS: Record<string, string> = {
  invalid_code:
    'That code is wrong or was already used. Wait for the next one.',
  invalid_request: 'Enter the 6-digit code from your authenticator app.',
  too_many_attempts: 'Too many wrong codes. Try again later.',
  mfa_expired: 'This sign-in expired. Sign in again.',
};

export function mfaErrorMessage(error: unknown): string {
  return (
    (error instanceof SignInError ? MFA_ERRORS[error.code] : undefined) ??
    'Sign-in is unavailable right now. Try again later.'
  );
}

/** The pending sign-in is gone: the member starts over with the password or provider. */
export const isMfaExpired = (error: unknown) =>
  error instanceof SignInError && error.code === 'mfa_expired';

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
