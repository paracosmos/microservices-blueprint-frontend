const IDENTITIES = '/api/backend/api/v1/auth/identities';

/** Query key of the sign-in methods, shared by the cards that change them. */
export const METHODS_KEY = ['auth', 'identities'] as const;

/** How the member signs in, as the backend reports it. */
export interface SignInMethods {
  password: boolean;
  /** Missing from a backend that does not verify emails. */
  emailVerified?: boolean;
  /** Linked providers in lower case. */
  providers: string[];
  /** The backend offers two-step sign-in (TOTP). */
  totpAvailable?: boolean;
  /** This member has it on, so sensitive changes need a one-time code. */
  totpEnabled?: boolean;
  /** Unused recovery codes, when two-step sign-in is on. */
  recoveryCodesLeft?: number;
  /** The account is an admin whose tokens carry the role only once two-step sign-in is on. */
  adminTotpRequired?: boolean;
}

export class IdentityError extends Error {
  constructor(
    readonly status: number,
    /** The problem `type` of the answer (RFC 9457), when it names one. */
    readonly type?: string,
  ) {
    super(`identities request returned ${status}`);
    this.name = 'IdentityError';
  }
}

/** The error of a failed answer, with its problem `type`. */
export const identityErrorOf = async (
  response: Response,
): Promise<IdentityError> => {
  const body = (await response.json().catch(() => null)) as {
    type?: unknown;
  } | null;
  const type = typeof body?.type === 'string' ? body.type : undefined;
  return new IdentityError(response.status, type);
};

export async function fetchSignInMethods(): Promise<SignInMethods> {
  const response = await fetch(IDENTITIES, { cache: 'no-store' });
  if (!response.ok) {
    throw new IdentityError(response.status);
  }
  return (await response.json()) as SignInMethods;
}

/** Header that carries a fresh one-time code for a sensitive change. */
export const MFA_CODE_HEADER = 'X-MFA-Code';

export interface UnlinkRequest {
  provider: string;
  /** Needed when the member has two-step sign-in on. */
  code?: string;
}

/** Unlinks a provider; the backend refuses the last way to sign in with 409. */
export async function unlinkProvider({
  provider,
  code,
}: UnlinkRequest): Promise<void> {
  const response = await fetch(
    `${IDENTITIES}/${provider}`,
    code
      ? { method: 'DELETE', headers: { [MFA_CODE_HEADER]: code } }
      : { method: 'DELETE' },
  );
  if (!response.ok) {
    throw new IdentityError(response.status);
  }
}

const LOCAL = `${IDENTITIES}/local`;

/** Mails a code to the account address, to add an email and password sign-in. */
export async function sendLocalCode(): Promise<void> {
  const response = await fetch(`${LOCAL}/code`, { method: 'POST' });
  if (!response.ok) {
    throw await identityErrorOf(response);
  }
}

export interface LocalLinkRequest {
  /** From the mail. */
  code: string;
  password: string;
  /** Needed when the member has two-step sign-in on. */
  mfaCode?: string;
}

/** Adds an email and password sign-in with the mailed code. */
export async function linkLocal({
  code,
  password,
  mfaCode,
}: LocalLinkRequest): Promise<void> {
  const response = await fetch(LOCAL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(mfaCode ? { [MFA_CODE_HEADER]: mfaCode } : {}),
    },
    body: JSON.stringify({ code, password }),
  });
  if (!response.ok) {
    throw await identityErrorOf(response);
  }
}

export interface PasswordChangeRequest {
  currentPassword: string;
  newPassword: string;
  /** Needed when the member has two-step sign-in on. */
  mfaCode?: string;
}

/** Changes the password; the backend ends every other session. */
export async function changePassword({
  currentPassword,
  newPassword,
  mfaCode,
}: PasswordChangeRequest): Promise<void> {
  const response = await fetch('/api/backend/api/v1/auth/password', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(mfaCode ? { [MFA_CODE_HEADER]: mfaCode } : {}),
    },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (!response.ok) {
    throw await identityErrorOf(response);
  }
}

/** Problem types the backends give a refused step-up or a wrong current password. */
export const PROBLEM = {
  codeRequired: 'urn:blueprint:problem:mfa-code-required',
  codeWrong: 'urn:blueprint:problem:mfa-code-wrong',
  wrongPassword: 'urn:blueprint:problem:wrong-password',
} as const;
