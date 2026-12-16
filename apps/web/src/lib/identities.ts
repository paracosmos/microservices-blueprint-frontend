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
}

export class IdentityError extends Error {
  constructor(readonly status: number) {
    super(`identities request returned ${status}`);
    this.name = 'IdentityError';
  }
}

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
