import type {
  PasswordResetConfirm,
  PasswordResetRequest,
  SignIn,
  SignUpRequest,
} from '@blueprint/schema';

import { idempotencyHeader } from './idempotency';
export { VIEWER_HEADER, viewerInit } from './viewer';

export {
  createSubmissionKey,
  idempotencyHeader,
  type SubmissionKey,
} from './idempotency';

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

const postJson = async (
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
): Promise<Response> => {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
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

/** Finishes a sign-in that waits for a one-time code from an authenticator app, or a recovery code. */
export async function postMfaCode(code: string): Promise<void> {
  await postJson('/api/auth/mfa', { code });
}

export interface SignUpResult {
  /** False when the account was created but the member still has to sign in. */
  signedIn: boolean;
}

/**
 * Creates a local account and, as a rule, signs it in. `idempotencyKey` stays the same for every
 * retry of the same values (createSubmissionKey).
 */
export async function postSignUp(
  values: SignUpRequest,
  idempotencyKey?: string,
): Promise<SignUpResult> {
  const response = await postJson(
    '/api/auth/signup',
    values,
    idempotencyKey ? idempotencyHeader(idempotencyKey) : {},
  );
  return { signedIn: response.status === 204 };
}

/** The message key (packages/i18n) that a table gives for a refusal of the BFF. */
const keyOf = <T extends Record<string, string>>(
  error: unknown,
  keys: T,
): T[keyof T] | undefined =>
  error instanceof SignInError && Object.hasOwn(keys, error.code)
    ? keys[error.code as keyof T]
    : undefined;

const SIGN_UP_ERRORS = {
  email_taken: 'authErrors.signUp.emailTaken',
  invalid_request: 'authErrors.signUp.invalidRequest',
  too_many_requests: 'authErrors.signUp.tooManyRequests',
  in_progress: 'authErrors.signUp.inProgress',
} as const;

export const signUpErrorKey = (error: unknown) =>
  keyOf(error, SIGN_UP_ERRORS) ?? 'authErrors.signUp.unavailable';

/** Asks for a password reset code by mail. */
export async function postPasswordResetRequest(
  values: PasswordResetRequest,
): Promise<void> {
  await postJson('/api/auth/password-reset/request', values);
}

/** Sets a new password with the code from the mail. */
export async function postPasswordResetConfirm(
  values: PasswordResetConfirm,
): Promise<void> {
  await postJson('/api/auth/password-reset/confirm', values);
}

const PASSWORD_RESET_ERRORS = {
  invalid_code: 'authErrors.passwordReset.invalidCode',
  conflict: 'authErrors.passwordReset.conflict',
  too_many_requests: 'authErrors.passwordReset.tooManyRequests',
  invalid_request: 'authErrors.passwordReset.invalidRequest',
} as const;

export const passwordResetErrorKey = (error: unknown) =>
  keyOf(error, PASSWORD_RESET_ERRORS) ?? 'authErrors.passwordReset.unavailable';

export async function postSignOut(): Promise<void> {
  await fetch('/api/auth/signout', { method: 'POST' });
}

const MFA_ERRORS = {
  invalid_code: 'authErrors.mfa.invalidCode',
  invalid_request: 'authErrors.mfa.invalidRequest',
  too_many_attempts: 'authErrors.mfa.tooManyAttempts',
  mfa_expired: 'authErrors.mfa.expired',
} as const;

export const mfaErrorKey = (error: unknown) =>
  keyOf(error, MFA_ERRORS) ?? 'authErrors.signIn.unavailable';

/** The pending sign-in is gone: the member starts over with the password or provider. */
export const isMfaExpired = (error: unknown) =>
  error instanceof SignInError && error.code === 'mfa_expired';

const SIGN_IN_ERRORS = {
  invalid_credentials: 'authErrors.signIn.invalidCredentials',
  account_suspended: 'authErrors.signIn.suspended',
  too_many_requests: 'authErrors.signIn.tooManyRequests',
} as const;

export const signInErrorKey = (error: unknown) =>
  keyOf(error, SIGN_IN_ERRORS) ?? 'authErrors.signIn.unavailable';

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
