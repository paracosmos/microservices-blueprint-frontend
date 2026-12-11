const IDENTITIES = '/api/backend/api/v1/auth/identities';

/** How the member signs in, as the backend reports it. */
export interface SignInMethods {
  password: boolean;
  /** Linked providers in lower case. */
  providers: string[];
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

/** Unlinks a provider; the backend refuses the last way to sign in with 409. */
export async function unlinkProvider(provider: string): Promise<void> {
  const response = await fetch(`${IDENTITIES}/${provider}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new IdentityError(response.status);
  }
}
