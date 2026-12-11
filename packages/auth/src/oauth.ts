/** Social sign-in providers the backends accept, with what the browser is sent to. */
export const OAUTH_PROVIDERS = {
  google: {
    label: 'Google',
    authorizeUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    scope: 'openid email profile',
    clientIdEnv: 'AUTH_GOOGLE_CLIENT_ID',
  },
  github: {
    label: 'GitHub',
    authorizeUrl: 'https://github.com/login/oauth/authorize',
    // The backend reads the primary verified email, which needs this scope.
    scope: 'user:email',
    clientIdEnv: 'AUTH_GITHUB_CLIENT_ID',
  },
} as const;

export type OAuthProvider = keyof typeof OAUTH_PROVIDERS;

type Env = Record<string, string | undefined>;

export const isOAuthProvider = (name: string): name is OAuthProvider =>
  Object.hasOwn(OAUTH_PROVIDERS, name);

/** The provider's client ID; a provider without one is off. */
export const oauthClientId = (
  provider: OAuthProvider,
  env: Env = process.env,
): string | undefined =>
  env[OAUTH_PROVIDERS[provider].clientIdEnv]?.trim() || undefined;

export const enabledOAuthProviders = (env: Env = process.env) =>
  (Object.keys(OAUTH_PROVIDERS) as OAuthProvider[]).filter((provider) =>
    oauthClientId(provider, env),
  );

/** Where the provider sends the browser back; register it with the provider and the backend. */
export const oauthCallbackPath = (provider: OAuthProvider) =>
  `/api/auth/oauth/${provider}/callback`;

export const oauthStartPath = (provider: OAuthProvider, next: string) =>
  `/api/auth/oauth/${provider}/start?next=${encodeURIComponent(next)}`;

/** Starts linking a provider to the signed-in member, coming back to `next`. */
export const oauthLinkPath = (provider: OAuthProvider, next = '/me') =>
  `/api/auth/oauth/${provider}/start?mode=link&next=${encodeURIComponent(next)}`;

const base64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');

/** 32 random bytes in base64url: a `state`, or a PKCE verifier of 43 characters (RFC 7636 4.1). */
export const randomToken = () =>
  base64Url(crypto.getRandomValues(new Uint8Array(32)));

/** The S256 PKCE challenge of a verifier (RFC 7636 4.2). */
export const pkceChallenge = async (verifier: string) =>
  base64Url(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)),
    ),
  );

export interface AuthorizationRequest {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
}

export const authorizationUrl = (
  provider: OAuthProvider,
  request: AuthorizationRequest,
): URL => {
  const url = new URL(OAUTH_PROVIDERS[provider].authorizeUrl);
  url.search = new URLSearchParams({
    client_id: request.clientId,
    redirect_uri: request.redirectUri,
    response_type: 'code',
    scope: OAUTH_PROVIDERS[provider].scope,
    state: request.state,
    code_challenge: request.codeChallenge,
    code_challenge_method: 'S256',
  }).toString();
  return url;
};

/** Sign in (or sign up) with the provider, or link it to the signed-in member. */
export type OAuthMode = 'signin' | 'link';

/** What the start of a sign-in leaves in a cookie for its callback. */
export interface OAuthFlow {
  provider: OAuthProvider;
  state: string;
  verifier: string;
  /** Same-site path to return to afterwards. */
  next: string;
  mode: OAuthMode;
}

export const serializeFlow = (flow: OAuthFlow) => JSON.stringify(flow);

export const parseFlow = (value: string | undefined): OAuthFlow | null => {
  try {
    const flow = JSON.parse(value ?? '') as Partial<OAuthFlow>;
    return typeof flow.provider === 'string' &&
      isOAuthProvider(flow.provider) &&
      typeof flow.state === 'string' &&
      typeof flow.verifier === 'string' &&
      typeof flow.next === 'string'
      ? {
          ...(flow as OAuthFlow),
          mode: flow.mode === 'link' ? 'link' : 'signin',
        }
      : null;
  } catch {
    return null;
  }
};

/** A provider identity waiting for a password sign-in, kept in a cookie. */
export interface PendingLink {
  provider: OAuthProvider;
  token: string;
}

export const parsePendingLink = (
  value: string | undefined,
): PendingLink | null => {
  try {
    const link = JSON.parse(value ?? '') as Partial<PendingLink>;
    return typeof link.provider === 'string' &&
      isOAuthProvider(link.provider) &&
      typeof link.token === 'string' &&
      link.token.length > 0
      ? { provider: link.provider, token: link.token }
      : null;
  } catch {
    return null;
  }
};

/** Compares in time that does not depend on where the strings differ. */
export const sameToken = (a: string, b: string): boolean => {
  if (a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
};
