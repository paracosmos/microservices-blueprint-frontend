import { IdentityError, MFA_CODE_HEADER, PROBLEM } from './identities';

const MFA = '/api/backend/api/v1/auth/mfa';
const TOTP = `${MFA}/totp`;

/** A new TOTP secret that waits for its first code. */
export interface TotpSetup {
  /** Base32, for typing into the app by hand. */
  secret: string;
  /** otpauth:// URI, shown as a QR code. */
  otpauthUri: string;
  /** Seconds left to confirm it. */
  expiresIn: number;
}

const send = async (path: string, init: RequestInit): Promise<Response> => {
  const response = await fetch(path, init);
  if (!response.ok) {
    throw new IdentityError(response.status);
  }
  return response;
};

export const startTotpSetup = async (): Promise<TotpSetup> =>
  (await (await send(`${TOTP}/setup`, { method: 'POST' })).json()) as TotpSetup;

/** Single-use codes that stand in for the app; the backend shows them only once. */
interface RecoveryCodes {
  recoveryCodes: string[];
}

const recoveryCodesOf = async (response: Response): Promise<string[]> =>
  ((await response.json()) as RecoveryCodes).recoveryCodes;

/** Turns TOTP on with the first code from the app, and returns the recovery codes. */
export const activateTotp = async (code: string): Promise<string[]> =>
  recoveryCodesOf(
    await send(`${TOTP}/activate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code }),
    }),
  );

/** Replaces the recovery codes with new ones; the backend asks for a fresh code first. */
export const regenerateRecoveryCodes = async (
  code: string,
): Promise<string[]> =>
  recoveryCodesOf(
    await send(`${MFA}/recovery-codes`, {
      method: 'POST',
      headers: { [MFA_CODE_HEADER]: code },
    }),
  );

/** Turns TOTP off; the backend asks for a fresh code first. */
export const disableTotp = async (code: string): Promise<void> => {
  await send(TOTP, { method: 'DELETE', headers: { [MFA_CODE_HEADER]: code } });
};

/** Why the backends refuse a new way to sign in (423) for a while after a password reset. */
export const HELD_MESSAGE =
  '비밀번호를 재설정한 직후에는 로그인 수단을 추가할 수 없습니다. 20분 뒤에 다시 시도해 주세요.';

const isHeld = (error: unknown) =>
  error instanceof IdentityError && error.status === 423;

/** The message for a TOTP setup that did not start. */
export const setupErrorMessage = (error: unknown): string =>
  isHeld(error)
    ? HELD_MESSAGE
    : '설정을 시작하지 못했습니다. 다시 시도해 주세요.';

/** The message for a failed code check, by the backend's status. */
export const codeErrorMessage = (error: unknown): string => {
  const status = error instanceof IdentityError ? error.status : 0;
  if (status === 403 || status === 401) {
    return '코드가 틀렸거나 이미 사용되었습니다. 다음 코드를 입력해 주세요.';
  }
  if (isHeld(error)) {
    return HELD_MESSAGE;
  }
  if (status === 429) {
    return '잘못된 코드를 너무 많이 입력했습니다. 잠시 후 다시 시도해 주세요.';
  }
  if (status === 409) {
    return '설정 시간이 만료되었거나 상태가 바뀌었습니다. 처음부터 다시 해 주세요.';
  }
  return '문제가 발생했습니다. 다시 시도해 주세요.';
};

/** Asks for the one-time code a sensitive change needs. */
export const CODE_NEEDED_MESSAGE =
  '인증 앱의 6자리 코드나 복구 코드를 입력해 주세요.';

/** The message for a step-up the backend refused (403): no code, or a wrong one. */
export const stepUpErrorMessage = (error: IdentityError): string =>
  error.type === PROBLEM.codeRequired
    ? CODE_NEEDED_MESSAGE
    : codeErrorMessage(error);
