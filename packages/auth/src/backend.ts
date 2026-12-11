import {
  tokenResponseSchema,
  type SignIn,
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
