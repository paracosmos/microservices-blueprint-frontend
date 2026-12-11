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
  ) {
    super(message);
    this.name = 'BackendError';
  }
}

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
    );
  }
  return tokenResponseSchema.parse(await response.json());
};

export function signIn(config: AuthConfig, credentials: SignIn) {
  return requestTokens(config, config.signInPath, credentials);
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
