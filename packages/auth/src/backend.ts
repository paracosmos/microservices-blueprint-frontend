import type { Locale } from '@blueprint/i18n/locales';
import {
  termsListSchema,
  tokenResponseSchema,
  type PasswordResetConfirm,
  type PasswordResetRequest,
  type SignIn,
  type SignUpRequest,
  type Terms,
  type TokenResponse,
} from '@blueprint/schema';

import { edgeHeaders } from './client-ip';
import type { AuthConfig } from './config';
import { IDEMPOTENCY_KEY_HEADER } from './idempotency';

export class BackendError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** The parsed error body (RFC 9457 problem details), when there was one. */
    readonly body?: unknown,
    /** The `Retry-After` of the answer, when there was one. */
    readonly retryAfter?: string,
  ) {
    super(message);
    this.name = 'BackendError';
  }
}

/** The JSON body of a failed response, or undefined. */
const errorBody = (response: Response): Promise<unknown> =>
  response.json().catch(() => undefined);

/** Callers log the error, so `body` is passed only where it is read. */
const failure = (request: string, response: Response, body?: unknown) =>
  new BackendError(
    response.status,
    `${request} returned ${response.status}`,
    body,
    response.headers.get('retry-after') ?? undefined,
  );

/** `incoming` are the visitor's request headers, read only for the address the edge counts by. */
const post = (
  config: AuthConfig,
  incoming: Headers,
  path: string,
  body: unknown,
  accessToken?: string,
  extraHeaders: Record<string, string> = {},
) =>
  fetch(`${config.apiBaseUrl}${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      ...extraHeaders,
      ...edgeHeaders(config, incoming),
    },
    body: JSON.stringify(body),
    // A followed redirect would carry the edge secret to another host.
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(config.timeoutMs),
  });

const requestTokens = async (
  config: AuthConfig,
  incoming: Headers,
  path: string,
  body: unknown,
): Promise<TokenResponse> => {
  const response = await post(config, incoming, path, body);
  if (!response.ok) {
    throw failure(`POST ${path}`, response, await errorBody(response));
  }
  return tokenResponseSchema.parse(await response.json());
};

/** Password sign-in; a `linkToken` from a provider sign-in links that provider once the password is right. */
export function signIn(
  config: AuthConfig,
  incoming: Headers,
  credentials: SignIn,
  linkToken?: string,
) {
  return requestTokens(config, incoming, config.signInPath, {
    ...credentials,
    ...(linkToken ? { linkToken } : {}),
  });
}

/** The backend's 409 detail while a request with the same Idempotency-Key still runs. */
const IN_FLIGHT_DETAIL = 'A request is outstanding for this Idempotency-Key';

/** Whether a failure is the backend still running the same submission, not a refusal of it. */
export const isStillRunning = (error: unknown) =>
  error instanceof BackendError &&
  error.status === 409 &&
  (error.body as { detail?: unknown } | undefined)?.detail === IN_FLIGHT_DETAIL;

/**
 * Creates a local account. The 201 body is ignored, so an odd one cannot fail an account that
 * exists. The visitor's Idempotency-Key goes along, so a resent sign-up creates one account.
 */
export const signUp = async (
  config: AuthConfig,
  incoming: Headers,
  values: SignUpRequest,
): Promise<void> => {
  const key = incoming.get(IDEMPOTENCY_KEY_HEADER);
  const response = await post(
    config,
    incoming,
    config.signUpPath,
    values,
    undefined,
    key ? { [IDEMPOTENCY_KEY_HEADER]: key } : {},
  );
  if (!response.ok) {
    throw failure(
      `POST ${config.signUpPath}`,
      response,
      response.status === 409 ? await errorBody(response) : undefined,
    );
  }
};

const postPasswordReset = async (
  config: AuthConfig,
  incoming: Headers,
  step: 'request' | 'confirm',
  body: unknown,
): Promise<void> => {
  const path = `/api/v1/users/password-reset/${step}`;
  const response = await post(config, incoming, path, body);
  if (!response.ok) {
    throw failure(`POST ${path}`, response);
  }
};

/** Asks for a reset code by mail; the backend answers the same whether the account exists or not. */
export const requestPasswordReset = (
  config: AuthConfig,
  incoming: Headers,
  values: PasswordResetRequest,
) => postPasswordReset(config, incoming, 'request', values);

/** Sets a new password with the mailed code; the backend ends every session of the member. */
export const confirmPasswordReset = (
  config: AuthConfig,
  incoming: Headers,
  values: PasswordResetConfirm,
) => postPasswordReset(config, incoming, 'confirm', values);

/** The terms a new member is asked to agree to; one without a translation comes in the original. */
export const fetchTermsInEffect = async (
  config: AuthConfig,
  locale: Locale,
): Promise<Terms[]> => {
  const response = await fetch(
    `${config.apiBaseUrl}${config.termsPath}?locale=${locale}`,
    {
      headers: { accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(config.timeoutMs),
    },
  );
  if (!response.ok) {
    throw failure(`GET ${config.termsPath}`, response);
  }
  return termsListSchema.parse(await response.json());
};

/** Links the provider account behind the code to the member of `accessToken`. */
export const oauthLink = async (
  config: AuthConfig,
  incoming: Headers,
  provider: string,
  code: string,
  codeVerifier: string,
  redirectUri: string,
  accessToken: string,
): Promise<void> => {
  const path = `/api/v1/auth/oauth/${provider}/link`;
  const response = await post(
    config,
    incoming,
    path,
    { code, codeVerifier, redirectUri },
    accessToken,
  );
  if (!response.ok) {
    throw failure(`POST ${path}`, response);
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
export function verifyMfa(
  config: AuthConfig,
  incoming: Headers,
  mfaToken: string,
  code: string,
) {
  return requestTokens(config, incoming, '/api/v1/auth/mfa/verify', {
    mfaToken,
    code,
  });
}

/** Exchanges a provider's authorization code, with its PKCE verifier, for a session; a new member gets mail in `locale`. */
export function oauthSignIn(
  config: AuthConfig,
  incoming: Headers,
  provider: string,
  code: string,
  codeVerifier: string,
  redirectUri: string,
  locale: Locale,
) {
  // The backend may allow several redirect URIs (one per site): name the one
  // the authorization request used, which the token exchange must repeat
  // (RFC 6749 section 4.1.3).
  return requestTokens(config, incoming, `/api/v1/auth/oauth/${provider}`, {
    code,
    codeVerifier,
    redirectUri,
    locale,
  });
}

export function refreshTokens(
  config: AuthConfig,
  incoming: Headers,
  refreshToken: string,
) {
  return requestTokens(config, incoming, config.refreshPath, { refreshToken });
}

/** Revokes the session behind a refresh token. */
export const signOut = async (
  config: AuthConfig,
  incoming: Headers,
  refreshToken: string,
): Promise<void> => {
  const response = await post(config, incoming, config.signOutPath, {
    refreshToken,
  });
  if (!response.ok) {
    throw failure(`POST ${config.signOutPath}`, response);
  }
};

/**
 * Whether the account of `accessToken` holds the admin role but its tokens leave it out until
 * two-step sign-in (TOTP) is on. False when the backend does not say so or cannot answer.
 */
export const adminTotpRequired = async (
  config: AuthConfig,
  accessToken: string,
): Promise<boolean> => {
  const response = await fetch(`${config.apiBaseUrl}/api/v1/auth/identities`, {
    headers: {
      accept: 'application/json',
      authorization: `Bearer ${accessToken}`,
    },
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(config.timeoutMs),
  });
  if (!response.ok) {
    return false;
  }
  const body = (await response.json().catch(() => null)) as {
    adminTotpRequired?: unknown;
  } | null;
  return body?.adminTotpRequired === true;
};
