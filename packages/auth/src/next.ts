import 'server-only';

import { signInSchema, type SessionClaims } from '@blueprint/schema';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextResponse, type NextRequest } from 'next/server';

import { BackendError, refreshTokens, signIn, signOut } from './backend';
import { loadAuthConfig, type AuthConfig } from './config';
import {
  accessCookieName,
  clearedSessionCookies,
  refreshCookieName,
  sessionCookies,
  type SessionCookie,
} from './cookies';
import { forwardToBackend, isSameOrigin, upstreamUrl } from './forward';
import {
  contentSecurityPolicy,
  createNonce,
  CSP_HEADER,
  NONCE_HEADER,
  parseOrigins,
  securityHeaders,
} from './headers';
import { verifyAccessToken } from './verify';

function setCookies(response: NextResponse, list: SessionCookie[]) {
  for (const { name, value, options } of list) {
    response.cookies.set(name, value, options);
  }
  return response;
}

function forbiddenOrigin() {
  return NextResponse.json({ error: 'forbidden_origin' }, { status: 403 });
}

const forbidden = () =>
  NextResponse.json({ error: 'forbidden' }, { status: 403 });

const unauthenticated = () =>
  NextResponse.json({ error: 'unauthenticated' }, { status: 401 });

/** Claims of the signed-in member, for server components and route handlers. */
export async function getSession(): Promise<SessionClaims | null> {
  const store = await cookies();
  const config = loadAuthConfig();
  const token = store.get(accessCookieName(config))?.value;
  return token ? verifyAccessToken(token, config) : null;
}

export interface SessionRequirement {
  signInPath: string;
  /** Role claim the caller must hold. */
  role?: string;
  /** Where a signed-in member without the role is sent. */
  forbiddenPath?: string;
}

/** Verified session for a server component, redirecting when it is missing or lacks the role. */
export const requireSession = async (
  requirement: SessionRequirement,
): Promise<SessionClaims> => {
  const session = await getSession();
  if (!session) {
    redirect(requirement.signInPath);
  }
  if (requirement.role && session.role !== requirement.role) {
    redirect(requirement.forbiddenPath ?? requirement.signInPath);
  }
  return session;
};

/** POST /api/auth/signin: exchanges credentials for session cookies. */
export async function handleSignIn(
  request: NextRequest,
): Promise<NextResponse> {
  if (!isSameOrigin(request)) {
    return forbiddenOrigin();
  }
  const credentials = signInSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!credentials.success) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }
  const config = loadAuthConfig();
  try {
    const tokens = await signIn(config, credentials.data);
    return setCookies(
      new NextResponse(null, { status: 204 }),
      sessionCookies(config, tokens),
    );
  } catch (error) {
    if (error instanceof BackendError && error.status === 401) {
      return NextResponse.json(
        { error: 'invalid_credentials' },
        { status: 401 },
      );
    }
    console.error('sign-in failed', error);
    return NextResponse.json({ error: 'backend_unavailable' }, { status: 502 });
  }
}

/** POST /api/auth/signout: revokes the refresh token on the backend and drops the cookies. */
export async function handleSignOut(
  request: NextRequest,
): Promise<NextResponse> {
  if (!isSameOrigin(request)) {
    return forbiddenOrigin();
  }
  const config = loadAuthConfig();
  const refreshToken = request.cookies.get(refreshCookieName(config))?.value;
  if (refreshToken) {
    // The cookies go either way; an unrevoked token still expires on its own.
    await signOut(config, refreshToken).catch((error: unknown) =>
      console.error('sign-out revocation failed', error),
    );
  }
  return setCookies(
    new NextResponse(null, { status: 204 }),
    clearedSessionCookies(config),
  );
}

type ProxyContext = { params: Promise<{ path: string[] }> };

export interface BackendProxyOptions {
  /** Role claim the session must carry before anything reaches the backend. */
  requiredRole?: string;
}

/** Route handler for /api/backend/[...path] that calls the backend with the session token. */
export const createBackendProxy =
  ({ requiredRole }: BackendProxyOptions = {}) =>
  async (request: NextRequest, { params }: ProxyContext): Promise<Response> => {
    if (!isSameOrigin(request)) {
      return forbiddenOrigin();
    }
    const config = loadAuthConfig();
    let url: URL;
    try {
      url = upstreamUrl(
        config.apiBaseUrl,
        (await params).path,
        request.nextUrl.search,
      );
    } catch {
      return NextResponse.json({ error: 'invalid_path' }, { status: 400 });
    }
    const token = request.cookies.get(accessCookieName(config))?.value;
    if (requiredRole) {
      const claims = token ? await verifyAccessToken(token, config) : null;
      if (!claims) {
        return unauthenticated();
      }
      if (claims.role !== requiredRole) {
        return forbidden();
      }
    }
    try {
      return await forwardToBackend(request, url, token, config.timeoutMs);
    } catch (error) {
      console.error('backend call failed', error);
      return NextResponse.json(
        { error: 'backend_unavailable' },
        { status: 504 },
      );
    }
  };

/** Backend proxy without a role requirement; the backend still checks the token. */
export const handleBackendProxy = createBackendProxy();

export interface AuthProxyOptions {
  /** Exact paths, or prefixes of the form "/api/auth/*", that need no session. */
  publicPaths: string[];
  /** Paths, in the same form, open to GET and HEAD without a session; other methods still need one. */
  publicReadPaths?: string[];
  signInPath: string;
  /** Role claim every protected page and API call requires. */
  requiredRole?: string;
  /** Page rendered with status 403 when the role does not match. */
  forbiddenPath?: string;
}

export function isPublicPath(pathname: string, publicPaths: string[]): boolean {
  return publicPaths.some((pattern) =>
    pattern.endsWith('/*')
      ? pathname === pattern.slice(0, -2) ||
        pathname.startsWith(pattern.slice(0, -1))
      : pathname === pattern,
  );
}

interface RefreshedSession {
  claims: SessionClaims;
  cookies: SessionCookie[];
}

/** Refresh outcome: a new session, a token the backend refused, or a backend that could not answer. */
export type RefreshOutcome = RefreshedSession | 'rejected' | 'unavailable';

/** Shape of the backends' refresh tokens: 32 random bytes in unpadded base64url. */
const REFRESH_TOKEN_PATTERN = /^[\w-]{43}$/;

const refreshSession = async (
  config: AuthConfig,
  refreshToken: string,
): Promise<RefreshOutcome> => {
  try {
    const tokens = await refreshTokens(config, refreshToken);
    const claims = await verifyAccessToken(tokens.accessToken, config);
    return claims
      ? { claims, cookies: sessionCookies(config, tokens) }
      : 'rejected';
  } catch (error) {
    if (error instanceof BackendError && error.status === 401) {
      return 'rejected';
    }
    console.error('token refresh failed', error);
    return 'unavailable';
  }
};

const pendingRefreshes = new Map<string, Promise<RefreshOutcome>>();

/** Shares one rotation among concurrent requests holding the same refresh token in this process. */
export const refreshSessionOnce = (
  config: AuthConfig,
  refreshToken: string,
  refresh: typeof refreshSession = refreshSession,
): Promise<RefreshOutcome> => {
  if (!REFRESH_TOKEN_PATTERN.test(refreshToken)) {
    return Promise.resolve('rejected');
  }
  const pending = pendingRefreshes.get(refreshToken);
  if (pending) {
    return pending;
  }
  const started = refresh(config, refreshToken).finally(() =>
    pendingRefreshes.delete(refreshToken),
  );
  pendingRefreshes.set(refreshToken, started);
  return started;
};

interface CookieSession {
  claims: SessionClaims | null;
  /** Cookies to send back when the access token was refreshed. */
  refreshed: SessionCookie[];
  unavailable: boolean;
  /** The backend refused the refresh token, so the cookies are dead. */
  rejected: boolean;
}

/** Session from the request cookies, refreshing it when only the refresh token is still good. */
const sessionFromCookies = async (
  request: NextRequest,
  config: AuthConfig,
): Promise<CookieSession> => {
  const accessToken = request.cookies.get(accessCookieName(config))?.value;
  const claims = accessToken
    ? await verifyAccessToken(accessToken, config)
    : null;
  const refreshToken = request.cookies.get(refreshCookieName(config))?.value;
  if (claims || !refreshToken) {
    return { claims, refreshed: [], unavailable: false, rejected: false };
  }
  const outcome = await refreshSessionOnce(config, refreshToken);
  if (typeof outcome === 'string') {
    return {
      claims: null,
      refreshed: [],
      unavailable: outcome === 'unavailable',
      rejected: outcome === 'rejected',
    };
  }
  // Later handlers in this request read the new tokens from the request cookies.
  outcome.cookies.forEach(({ name, value }) =>
    request.cookies.set(name, value),
  );
  return {
    claims: outcome.claims,
    refreshed: outcome.cookies,
    unavailable: false,
    rejected: false,
  };
};

type PassThrough = () => Headers;

const READ_METHODS = new Set(['GET', 'HEAD']);

const guard = async (
  request: NextRequest,
  options: AuthProxyOptions,
  config: AuthConfig,
  forwardHeaders: PassThrough,
): Promise<NextResponse> => {
  const { pathname, search } = request.nextUrl;
  if (isPublicPath(pathname, options.publicPaths)) {
    return NextResponse.next({ request: { headers: forwardHeaders() } });
  }
  const { claims, refreshed, unavailable, rejected } = await sessionFromCookies(
    request,
    config,
  );
  if (
    READ_METHODS.has(request.method) &&
    isPublicPath(pathname, options.publicReadPaths ?? [])
  ) {
    // Open to everyone, even when the backend is down; dead cookies are dropped so they are not retried.
    return setCookies(
      NextResponse.next({ request: { headers: forwardHeaders() } }),
      rejected ? clearedSessionCookies(config) : refreshed,
    );
  }
  const isApi = pathname.startsWith('/api/');

  if (unavailable) {
    // Keeps the cookies: a backend outage must not sign everyone out.
    return isApi
      ? NextResponse.json({ error: 'backend_unavailable' }, { status: 503 })
      : new NextResponse('Service unavailable. Try again shortly.', {
          status: 503,
        });
  }
  if (!claims) {
    if (isApi) {
      return unauthenticated();
    }
    const signInUrl = new URL(options.signInPath, request.url);
    signInUrl.searchParams.set('next', `${pathname}${search}`);
    return setCookies(
      NextResponse.redirect(signInUrl),
      clearedSessionCookies(config),
    );
  }

  if (options.requiredRole && claims.role !== options.requiredRole) {
    const refused =
      isApi || !options.forbiddenPath
        ? forbidden()
        : NextResponse.rewrite(new URL(options.forbiddenPath, request.url), {
            status: 403,
            request: { headers: forwardHeaders() },
          });
    return setCookies(refused, refreshed);
  }

  return setCookies(
    NextResponse.next({ request: { headers: forwardHeaders() } }),
    refreshed,
  );
};

/** Next.js proxy (formerly middleware): security headers on every route, and a session on every non-public one. */
export function createAuthProxy(options: AuthProxyOptions) {
  return async function proxy(request: NextRequest): Promise<NextResponse> {
    const config = loadAuthConfig();
    const nonce = createNonce();
    const policy = contentSecurityPolicy(nonce, {
      isDevelopment: process.env.NODE_ENV === 'development',
      isSecure: config.secureCookies,
      storageOrigins: parseOrigins(process.env.STORAGE_ORIGINS),
    });
    const response = await guard(request, options, config, () => {
      const headers = new Headers(request.headers);
      headers.set(NONCE_HEADER, nonce);
      headers.set(CSP_HEADER, policy);
      return headers;
    });
    response.headers.set(CSP_HEADER, policy);
    Object.entries(securityHeaders(config.secureCookies)).forEach(
      ([name, value]) => response.headers.set(name, value),
    );
    return response;
  };
}
