import {
  termsListSchema,
  tokenResponseSchema,
  type SignIn,
  type SignUp,
  type Terms,
  type TokenResponse,
} from '@blueprint/schema';

import type { AuthConfig } from './config';

export class BackendError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** The parsed error body (RFC 9457 problem details), when there was one. */
    readonly body?: unknown,
  ) {
    super(message);
    this.name = 'BackendError';
  }
}

/** The JSON body of a failed response, or undefined. */
const errorBody = (response: Response): Promise<unknown> =>
  response.json().catch(() => undefined);

const post = (config: AuthConfig, path: string, body: unknown) =>
  fetch(`${config.apiBaseUrl}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(config.timeoutMs),
  });

const requestTokens = async (
  config: AuthConfig,
  path: string,
  body: unknown,
): Promise<TokenResponse> => {
  const response = await post(config, path, body);
  if (!response.ok) {
    throw new BackendError(
      response.status,
      `POST ${path} returned ${response.status}`,
      await errorBody(response),
    );
  }
  return tokenResponseSchema.parse(await response.json());
};

/** Password sign-in; a `linkToken` from a provider sign-in links that provider once the password is right. */
export function signIn(
  config: AuthConfig,
  credentials: SignIn,
  linkToken?: string,
) {
  return requestTokens(config, config.signInPath, {
    ...credentials,
    ...(linkToken ? { linkToken } : {}),
  });
}

/** Creates a local account. The 201 body is ignored, so an odd one cannot fail an account that exists. */
export const signUp = async (
  config: AuthConfig,
  values: SignUp,
): Promise<void> => {
  const response = await post(config, config.signUpPath, values);
  if (!response.ok) {
    throw new BackendError(
      response.status,
      `POST ${config.signUpPath} returned ${response.status}`,
      await errorBody(response),
    );
  }
};

/** The terms a new member is asked to agree to. */
export const fetchTermsInEffect = async (
  config: AuthConfig,
): Promise<Terms[]> => {
  const response = await fetch(`${config.apiBaseUrl}${config.termsPath}`, {
    headers: { accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(config.timeoutMs),
  });
  if (!response.ok) {
    throw new BackendError(
      response.status,
      `GET ${config.termsPath} returned ${response.status}`,
    );
  }
  return termsListSchema.parse(await response.json());
};

/** Links the provider account behind the code to the member of `accessToken`. */
export const oauthLink = async (
  config: AuthConfig,
  provider: string,
  code: string,
  codeVerifier: string,
  accessToken: string,
): Promise<void> => {
  const path = `/api/v1/auth/oauth/${provider}/link`;
  const response = await fetch(`${config.apiBaseUrl}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ code, codeVerifier }),
    cache: 'no-store',
    signal: AbortSignal.timeout(config.timeoutMs),
  });
  if (!response.ok) {
    throw new BackendError(
      response.status,
      `POST ${path} returned ${response.status}`,
      await errorBody(response),
    );
  }
};

/** The link token of a 409 answer to a provider sign-in, if it carries one. */
export const linkTokenOf = (error: unknown): string | undefined => {
  if (!(error instanceof BackendError) || error.status !== 409) {
    return undefined;
  }
  const token = (error.body as { linkToken?: unknown } | undefined)?.linkToken;
  return typeof token === 'string' && token.length > 0 ? token : undefined;
};

/** A sign-in that waits for a one-time code: the token to send with it, and its lifetime in seconds. */
export interface MfaPending {
  mfaToken: string;
  expiresIn: number;
}

/** The pending second step of a 403 answer to a sign-in, if it carries one. */
export const mfaPendingOf = (error: unknown): MfaPending | undefined => {
  if (!(error instanceof BackendError) || error.status !== 403) {
    return undefined;
  }
  const body = error.body as
    { mfaToken?: unknown; expiresIn?: unknown } | undefined;
  const token = body?.mfaToken;
  const expiresIn = body?.expiresIn;
  return typeof token === 'string' && token.length > 0
    ? {
        mfaToken: token,
        expiresIn:
          typeof expiresIn === 'number' && expiresIn > 0 ? expiresIn : 300,
      }
    : undefined;
};

/** Trades the token of a pending sign-in and a one-time code for a session. */
export function verifyMfa(config: AuthConfig, mfaToken: string, code: string) {
  return requestTokens(config, '/api/v1/auth/mfa/verify', { mfaToken, code });
}

/** Exchanges a provider's authorization code, with its PKCE verifier, for a session. */
export function oauthSignIn(
  config: AuthConfig,
  provider: string,
  code: string,
  codeVerifier: string,
) {
  return requestTokens(config, `/api/v1/auth/oauth/${provider}`, {
    code,
    codeVerifier,
  });
}

export function refreshTokens(config: AuthConfig, refreshToken: string) {
  return requestTokens(config, config.refreshPath, { refreshToken });
}

/** Revokes the session behind a refresh token. */
export const signOut = async (
  config: AuthConfig,
  refreshToken: string,
): Promise<void> => {
  const response = await post(config, config.signOutPath, { refreshToken });
  if (!response.ok) {
    throw new BackendError(
      response.status,
      `POST ${config.signOutPath} returned ${response.status}`,
    );
  }
};
