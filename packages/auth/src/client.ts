import type {
  PasswordResetConfirm,
  PasswordResetRequest,
  SignIn,
  SignUp,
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
  values: SignUp,
  idempotencyKey?: string,
): Promise<SignUpResult> {
  const response = await postJson(
    '/api/auth/signup',
    values,
    idempotencyKey ? idempotencyHeader(idempotencyKey) : {},
  );
  return { signedIn: response.status === 204 };
}

const SIGN_UP_ERRORS: Record<string, string> = {
  email_taken:
    '이미 가입된 이메일입니다. 로그인하거나 다른 이메일을 입력해 주세요. 탈퇴한 계정의 이메일은 30일 동안 다시 쓸 수 없습니다.',
  invalid_request:
    '입력한 내용을 확인해 주세요. 약관이 바뀌었을 수 있으니 문제가 계속되면 새로고침해 주세요.',
  too_many_requests: '가입 요청이 많습니다. 잠시 후 다시 시도해 주세요.',
  in_progress: '가입을 처리하고 있습니다. 잠시 후 다시 시도해 주세요.',
};

export function signUpErrorMessage(error: unknown): string {
  return (
    (error instanceof SignInError ? SIGN_UP_ERRORS[error.code] : undefined) ??
    '지금은 가입할 수 없습니다. 잠시 후 다시 시도해 주세요.'
  );
}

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

const PASSWORD_RESET_ERRORS: Record<string, string> = {
  invalid_code:
    '코드가 올바르지 않거나 만료되었습니다. 여러 번 틀렸다면 10분 뒤에 새 코드를 받을 수 있습니다.',
  conflict:
    '다른 요청을 처리하고 있습니다. 잠시 후 코드를 다시 받아 시도해 주세요.',
  too_many_requests: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.',
  invalid_request: '입력한 내용을 확인해 주세요.',
};

export function passwordResetErrorMessage(error: unknown): string {
  return (
    (error instanceof SignInError
      ? PASSWORD_RESET_ERRORS[error.code]
      : undefined) ?? '지금은 처리할 수 없습니다. 잠시 후 다시 시도해 주세요.'
  );
}

export async function postSignOut(): Promise<void> {
  await fetch('/api/auth/signout', { method: 'POST' });
}

const MFA_ERRORS: Record<string, string> = {
  invalid_code:
    '코드가 틀렸거나 이미 사용되었습니다. 다음 코드를 입력해 주세요.',
  invalid_request: '인증 앱에 표시된 6자리 코드나 복구 코드를 입력해 주세요.',
  too_many_attempts: '시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.',
  mfa_expired: '로그인 시간이 만료되었습니다. 다시 로그인해 주세요.',
};

export function mfaErrorMessage(error: unknown): string {
  return (
    (error instanceof SignInError ? MFA_ERRORS[error.code] : undefined) ??
    '지금은 로그인할 수 없습니다. 잠시 후 다시 시도해 주세요.'
  );
}

/** The pending sign-in is gone: the member starts over with the password or provider. */
export const isMfaExpired = (error: unknown) =>
  error instanceof SignInError && error.code === 'mfa_expired';

const SIGN_IN_ERRORS: Record<string, string> = {
  invalid_credentials: '이메일 또는 비밀번호가 올바르지 않습니다.',
  account_suspended: '정지된 계정입니다. 관리자에게 문의하세요.',
  too_many_requests: '로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.',
};

export function signInErrorMessage(error: unknown): string {
  return (
    (error instanceof SignInError ? SIGN_IN_ERRORS[error.code] : undefined) ??
    '지금은 로그인할 수 없습니다. 잠시 후 다시 시도해 주세요.'
  );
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
