export interface AuthConfig {
  /** Public edge of the backend, without a trailing slash. */
  apiBaseUrl: string;
  jwksUrl: string;
  issuer: string;
  audience: string;
  signInPath: string;
  refreshPath: string;
  signOutPath: string;
  signUpPath: string;
  termsPath: string;
  /** Upper bound for one backend call, so a stopped backend fails fast. */
  timeoutMs: number;
  /** Secure, __Host- prefixed cookies; off only outside production. */
  secureCookies: boolean;
  /** This site's origin as registered with the OAuth providers; unset means the request's own origin. */
  publicOrigin?: string;
  /** Shared with the edge, which then believes the visitor address sent along; unset sends neither. */
  edgeClientSecret?: string;
  /** Request header with the visitor's address, set by the proxy in front of this server. */
  clientIpHeader: string;
}

type Env = Record<string, string | undefined>;

const DEFAULT_TIMEOUT_MS = 10_000;

const required = (env: Env, name: string): string => {
  const value = env[name]?.trim();
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
};

const withoutTrailingSlashes = (value: string): string =>
  value.endsWith('/') ? withoutTrailingSlashes(value.slice(0, -1)) : value;

/** The origin of `AUTH_PUBLIC_ORIGIN`; a value that is not an http(s) origin is a setup error. */
const origin = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  if (!trimmed) {
    return undefined;
  }
  const url = URL.parse(trimmed);
  if (!url || !['http:', 'https:'].includes(url.protocol)) {
    throw new Error('AUTH_PUBLIC_ORIGIN is not an http(s) origin');
  }
  return url.origin;
};

/** `EDGE_CLIENT_SECRET`: 32 or more random bytes in unpadded base64url; the error never shows the value. */
const edgeSecret = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  if (!trimmed) {
    return undefined;
  }
  if (!/^[\w-]{43,}$/.test(trimmed)) {
    throw new Error(
      'EDGE_CLIENT_SECRET must be 43 or more base64url characters',
    );
  }
  return trimmed;
};

const headerName = (value: string | undefined, fallback: string) => {
  const name = value?.trim() || fallback;
  if (!/^[\w-]+$/.test(name)) {
    throw new Error('CLIENT_IP_HEADER must be one header name');
  }
  return name;
};

const positiveNumber = (value: string | undefined, fallback: number) => {
  const parsed = Number(value ?? fallback);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

/** `PASSWORD_RESET_ENABLED=true` opens the password reset page, its link and its routes. */
export const passwordResetEnabled = (env: Env = process.env): boolean =>
  env.PASSWORD_RESET_ENABLED?.trim() === 'true';

/** Reads the auth settings; throws when a required one is unset, as the token checks have no defaults. */
export const loadAuthConfig = (env: Env = process.env): AuthConfig => {
  const apiBaseUrl = withoutTrailingSlashes(required(env, 'API_BASE_URL'));
  return {
    apiBaseUrl,
    jwksUrl: env.AUTH_JWKS_URL ?? `${apiBaseUrl}/.well-known/jwks.json`,
    issuer: required(env, 'AUTH_ISSUER'),
    audience: required(env, 'AUTH_AUDIENCE'),
    signInPath: env.AUTH_SIGNIN_PATH ?? '/api/v1/auth/signin',
    refreshPath: env.AUTH_REFRESH_PATH ?? '/api/v1/auth/refresh',
    signOutPath: env.AUTH_SIGNOUT_PATH ?? '/api/v1/auth/signout',
    signUpPath: env.AUTH_SIGNUP_PATH ?? '/api/v1/users',
    termsPath: env.AUTH_TERMS_PATH ?? '/api/v1/terms',
    timeoutMs: positiveNumber(env.AUTH_BACKEND_TIMEOUT_MS, DEFAULT_TIMEOUT_MS),
    secureCookies: env.NODE_ENV === 'production',
    publicOrigin: origin(env.AUTH_PUBLIC_ORIGIN),
    edgeClientSecret: edgeSecret(env.EDGE_CLIENT_SECRET),
    clientIpHeader: headerName(env.CLIENT_IP_HEADER, 'x-real-ip'),
  };
};
