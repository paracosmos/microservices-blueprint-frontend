import { IdentityError, MFA_CODE_HEADER } from './identities';

const TOTP = '/api/backend/api/v1/auth/mfa/totp';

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

/** Turns TOTP on with the first code from the app. */
export const activateTotp = async (code: string): Promise<void> => {
  await send(`${TOTP}/activate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code }),
  });
};

/** Turns TOTP off; the backend asks for a fresh code first. */
export const disableTotp = async (code: string): Promise<void> => {
  await send(TOTP, { method: 'DELETE', headers: { [MFA_CODE_HEADER]: code } });
};

/** The message for a failed code check, by the backend's status. */
export const codeErrorMessage = (error: unknown): string => {
  const status = error instanceof IdentityError ? error.status : 0;
  if (status === 403 || status === 401) {
    return 'That code is wrong or was already used. Wait for the next one.';
  }
  if (status === 429) {
    return 'Too many wrong codes. Try again later.';
  }
  if (status === 409) {
    return 'The setup expired or changed. Start again.';
  }
  return 'Something went wrong. Try again.';
};
