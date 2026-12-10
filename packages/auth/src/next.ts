import 'server-only';

import { signInSchema, type SessionClaims } from '@blueprint/schema';
import { cookies } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';

import { BackendError, refreshTokens, signIn } from './backend';
import { loadAuthConfig, type AuthConfig } from './config';
import {
  accessCookieName,
  clearedSessionCookies,
  refreshCookieName,
  sessionCookies,
  type SessionCookie,
} from './cookies';
import { forwardToBackend, isSameOrigin, upstreamUrl } from './forward';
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

/** Claims of the signed-in member, for server components and route handlers. */
export async function getSession(): Promise<SessionClaims | null> {
  const store = await cookies();
  const config = loadAuthConfig();
  const token = store.get(accessCookieName(config))?.value;
  return token ? verifyAccessToken(token, config) : null;
}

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

/** POST /api/auth/signout: drops the session cookies. */
export async function handleSignOut(
  request: NextRequest,
): Promise<NextResponse> {
  if (!isSameOrigin(request)) {
    return forbiddenOrigin();
  }
  return setCookies(
    new NextResponse(null, { status: 204 }),
    clearedSessionCookies(loadAuthConfig()),
  );
}

type ProxyContext = { params: Promise<{ path: string[] }> };

/** /api/backend/[...path]: calls the backend with the session token. */
export async function handleBackendProxy(
  request: NextRequest,
  { params }: ProxyContext,
): Promise<Response> {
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
  try {
    return await forwardToBackend(request, url, token, config.timeoutMs);
  } catch (error) {
    console.error('backend call failed', error);
    return NextResponse.json({ error: 'backend_unavailable' }, { status: 504 });
  }
}

export interface AuthProxyOptions {
  /** Exact paths, or prefixes of the form "/api/auth/*", that need no session. */
  publicPaths: string[];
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

async function refreshSession(
  config: AuthConfig,
  refreshToken: string,
): Promise<{ claims: SessionClaims; cookies: SessionCookie[] } | null> {
  try {
    const tokens = await refreshTokens(config, refreshToken);
    const claims = await verifyAccessToken(tokens.accessToken, config);
    return claims ? { claims, cookies: sessionCookies(config, tokens) } : null;
  } catch (error) {
    if (!(
      error instanceof BackendError &&
      (error.status === 401 || error.status === 404)
    )) {
      console.error('token refresh failed', error);
    }
    return null;
  }
}

/** Next.js proxy (formerly middleware) that guards every non-public route. */
export function createAuthProxy(options: AuthProxyOptions) {
  return async function proxy(request: NextRequest): Promise<NextResponse> {
    const { pathname, search } = request.nextUrl;
    if (isPublicPath(pathname, options.publicPaths)) {
      return NextResponse.next();
    }
    const config = loadAuthConfig();
    const accessToken = request.cookies.get(accessCookieName(config))?.value;
    let claims = accessToken
      ? await verifyAccessToken(accessToken, config)
      : null;
    let refreshed: SessionCookie[] = [];

    const refreshToken = request.cookies.get(refreshCookieName(config))?.value;
    if (!claims && refreshToken) {
      const session = await refreshSession(config, refreshToken);
      if (session) {
        claims = session.claims;
        refreshed = session.cookies;
        for (const { name, value } of refreshed) {
          request.cookies.set(name, value);
        }
      }
    }

    const isApi = pathname.startsWith('/api/');
    if (!claims) {
      if (isApi) {
        return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
      }
      const signIn = new URL(options.signInPath, request.url);
      signIn.searchParams.set('next', `${pathname}${search}`);
      return setCookies(
        NextResponse.redirect(signIn),
        clearedSessionCookies(config),
      );
    }

    if (options.requiredRole && claims.role !== options.requiredRole) {
      if (isApi || !options.forbiddenPath) {
        return NextResponse.json({ error: 'forbidden' }, { status: 403 });
      }
      return NextResponse.rewrite(new URL(options.forbiddenPath, request.url), {
        status: 403,
      });
    }

    const response = NextResponse.next({
      request: { headers: request.headers },
    });
    return setCookies(response, refreshed);
  };
}
