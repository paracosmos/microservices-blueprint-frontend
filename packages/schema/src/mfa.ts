/** A six-digit code from an authenticator app (RFC 6238). */
const TOTP_CODE = /^\d{6}$/;

/** A recovery code: 24 Crockford Base32 symbols; I, L and O are read as 1, 1 and 0 by the backends. */
const RECOVERY_CODE = /^[0-9A-TV-Z]{24}$/;

/** Longest input the code fields accept: a grouped recovery code with some spare room. */
export const ONE_TIME_CODE_MAX_LENGTH = 40;

/** Keeps what a typed code may hold (digits, letters, '-' and spaces), in upper case. */
export const cleanCodeInput = (value: string): string =>
  value
    .replace(/[^0-9A-Za-z\- ]/g, '')
    .toUpperCase()
    .slice(0, ONE_TIME_CODE_MAX_LENGTH);

/** True for an authenticator code or a recovery code, as the backends take them. */
export const isOneTimeCode = (value: string): boolean => {
  const trimmed = value.trim();
  return (
    TOTP_CODE.test(trimmed) ||
    RECOVERY_CODE.test(trimmed.replace(/[-\s]/g, '').toUpperCase())
  );
};
