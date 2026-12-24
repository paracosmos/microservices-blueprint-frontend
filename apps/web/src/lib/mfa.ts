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
export const HELD_KEY = 'mfaErrors.held';

const isHeld = (error: unknown) =>
  error instanceof IdentityError && error.status === 423;

/** The message key for a TOTP setup that did not start. */
export const setupErrorKey = (error: unknown) =>
  isHeld(error) ? HELD_KEY : 'mfaErrors.setupFailed';

/** The message key for a failed code check, by the backend's status. */
export const codeErrorKey = (error: unknown) => {
  const status = error instanceof IdentityError ? error.status : 0;
  if (status === 403 || status === 401) {
    return 'mfaErrors.wrongCode';
  }
  if (isHeld(error)) {
    return HELD_KEY;
  }
  if (status === 429) {
    return 'mfaErrors.tooManyCodes';
  }
  if (status === 409) {
    return 'mfaErrors.expired';
  }
  return 'mfaErrors.unknown';
};

/** The message key for a step-up the backend refused (403): no code, or a wrong one. */
export const stepUpErrorKey = (error: IdentityError) =>
  error.type === PROBLEM.codeRequired
    ? 'mfaErrors.codeNeeded'
    : codeErrorKey(error);
