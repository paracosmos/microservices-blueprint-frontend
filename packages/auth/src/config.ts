export interface AuthConfig {
  /** Public edge of the backend, without a trailing slash. */
  apiBaseUrl: string;
  jwksUrl: string;
  issuer: string;
  audience: string;
  signInPath: string;
  refreshPath: string;
  /** Upper bound for one backend call, so a stopped backend fails fast. */
  timeoutMs: number;
  /** Secure, __Host- prefixed cookies; off only outside production. */
  secureCookies: boolean;
}

type Env = Record<string, string | undefined>;

/** Reads the auth settings; the defaults match both backends. */
export function loadAuthConfig(env: Env = process.env): AuthConfig {
  const apiBaseUrl = env.API_BASE_URL?.trim().replace(/\/+$/, '');
  if (!apiBaseUrl) {
    throw new Error('API_BASE_URL is not set');
  }
  return {
    apiBaseUrl,
    jwksUrl: env.AUTH_JWKS_URL ?? `${apiBaseUrl}/.well-known/jwks.json`,
    issuer: env.AUTH_ISSUER ?? 'blueprint-auth',
    audience: env.AUTH_AUDIENCE ?? 'blueprint',
    signInPath: env.AUTH_SIGNIN_PATH ?? '/api/v1/auth/signin',
    refreshPath: env.AUTH_REFRESH_PATH ?? '/api/v1/auth/refresh',
    timeoutMs: Number(env.AUTH_BACKEND_TIMEOUT_MS ?? 10_000),
    secureCookies: env.NODE_ENV === 'production',
  };
}
