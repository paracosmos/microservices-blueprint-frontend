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

async function requestTokens(
  config: AuthConfig,
  path: string,
  body: unknown,
): Promise<TokenResponse> {
  const response = await fetch(`${config.apiBaseUrl}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(config.timeoutMs),
  });
  if (!response.ok) {
    throw new BackendError(
      response.status,
      `POST ${path} returned ${response.status}`,
    );
  }
  return tokenResponseSchema.parse(await response.json());
}

export function signIn(config: AuthConfig, credentials: SignIn) {
  return requestTokens(config, config.signInPath, credentials);
}

export function refreshTokens(config: AuthConfig, refreshToken: string) {
  return requestTokens(config, config.refreshPath, { refreshToken });
}
