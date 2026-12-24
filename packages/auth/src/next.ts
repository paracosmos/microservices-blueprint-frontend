import 'server-only';

import { COMMON_MESSAGES } from '@blueprint/i18n/common';
import { LOCALE_COOKIE } from '@blueprint/i18n/locales';
import { resolveLocale } from '@blueprint/i18n/resolve-locale';
import {
  isOneTimeCode,
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
  signInSchema,
  signUpRequestSchema,
  type SessionClaims,
} from '@blueprint/schema';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextResponse, type NextRequest } from 'next/server';

import {
  adminTotpRequired,
  BackendError,
  confirmPasswordReset,
  isStillRunning,
  linkTokenOf,
  mfaPendingOf,
  oauthLink,
  oauthSignIn,
  refreshTokens,
  requestPasswordReset,
  signIn,
  signOut,
  signUp,
  verifyMfa,
  type MfaPending,
} from './backend';
import { safeNextPath } from './client';
import {
  loadAuthConfig,
  passwordResetEnabled,
  type AuthConfig,
} from './config';
import { edgeHeaders } from './client-ip';
import {
  accessCookieName,
  clearedSessionCookies,
  cookie,
  linkCookieName,
  mfaCookieName,
  oauthCookieName,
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
  PROVIDER_PHOTO_ORIGINS,
  securityHeaders,
} from './headers';
import {
  authorizationUrl,
  isOAuthProvider,
  type OAuthProvider,
  oauthCallbackPath,
  oauthClientId,
  parseFlow,
  parsePendingLink,
  pkceChallenge,
  randomToken,
  sameToken,
  serializeFlow,
} from './oauth';
import { verifyAccessToken } from './verify';

/** The screen language of a request that no page renders. */
const requestLocale = (request: NextRequest) =>
  resolveLocale(
    request.cookies.get(LOCALE_COOKIE)?.value,
    request.headers.get('accept-language'),
  );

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

/** A refusal of the backend or its edge, with the wait it asks for. */
const refusal = (error: string, status: number, cause: unknown) => {
  const wait = cause instanceof BackendError ? cause.retryAfter : undefined;
  return NextResponse.json(
    { error },
    { status, headers: wait ? { 'retry-after': wait } : {} },
  );
};

/** Claims of the signed-in member, for server components and route handlers. */
export async function getSession(): Promise<SessionClaims | null> {
  const store = await cookies();
  const config = loadAuthConfig();
  const token = store.get(accessCookieName(config))?.value;
  return token ? verifyAccessToken(token, config) : null;
}

/** GETs a backend path without the session, so the answer holds only what everyone may see. */
export const readAsVisitor = async (
  segments: string[],
  timeoutMs: number,
): Promise<Response> => {
  const config = loadAuthConfig();
  return fetch(upstreamUrl(config.apiBaseUrl, segments), {
    headers: {
      accept: 'application/json',
      ...edgeHeaders(config, await headers()),
    },
    // A followed redirect would carry the edge secret to another host.
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
  });
};

/** This site's configured origin (AUTH_PUBLIC_ORIGIN), if any. */
export const publicOrigin = () => loadAuthConfig().publicOrigin;

/** Whether the signed-in account is an admin whose role waits for two-step sign-in (TOTP). */
export async function needsAdminTotp(): Promise<boolean> {
  const store = await cookies();
  const config = loadAuthConfig();
  const token = store.get(accessCookieName(config))?.value;
  if (!token) {
    return false;
  }
  try {
    return await adminTotpRequired(config, token);
  } catch (error) {
    console.error('reading the sign-in methods failed', error);
    return false;
  }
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
  // A provider sign-in that found this account left its identity here to link.
  const pending = parsePendingLink(
    request.cookies.get(linkCookieName(config))?.value,
  );
  try {
    const tokens = await signIn(
      config,
      request.headers,
      credentials.data,
      pending?.token,
    );
    const linked = tokens.linkedProvider;
    // Spent whether it linked or not: it belongs to one sign-in attempt that succeeded.
    const spent = pending
      ? [cookie(config, linkCookieName(config), '', 0)]
      : [];
    return setCookies(
      linked
        ? NextResponse.json({ linkedProvider: linked })
        : new NextResponse(null, { status: 204 }),
      [...sessionCookies(config, tokens), ...spent],
    );
  } catch (error) {
    if (error instanceof BackendError && error.status === 401) {
      return NextResponse.json(
        { error: 'invalid_credentials' },
        { status: 401 },
      );
    }
    if (error instanceof BackendError && error.status === 429) {
      return refusal('too_many_requests', 429, error);
    }
    const mfa = mfaPendingOf(error);
    if (mfa) {
      // The backend keeps the link token with the pending sign-in and applies it after the code.
      const spent = pending
        ? [cookie(config, linkCookieName(config), '', 0)]
        : [];
      return setCookies(NextResponse.json({ mfaRequired: true }), [
        mfaCookie(config, mfa),
        ...spent,
      ]);
    }
    if (isSuspended(error)) {
      return NextResponse.json({ error: 'account_suspended' }, { status: 403 });
    }
    console.error('sign-in failed', error);
    return NextResponse.json({ error: 'backend_unavailable' }, { status: 502 });
  }
}

/** Backend answers to a sign-up the form can explain. */
const SIGN_UP_ERRORS: Partial<Record<number, string>> = {
  400: 'invalid_request',
  409: 'email_taken',
  429: 'too_many_requests',
};

/** POST /api/auth/signup: creates the account, then signs it in. 201 means it exists but must sign in itself. */
export async function handleSignUp(
  request: NextRequest,
): Promise<NextResponse> {
  if (!isSameOrigin(request)) {
    return forbiddenOrigin();
  }
  const values = signUpRequestSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!values.success) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }
  const config = loadAuthConfig();
  try {
    await signUp(config, request.headers, {
      ...values.data,
      locale: values.data.locale ?? requestLocale(request),
    });
  } catch (error) {
    const status = error instanceof BackendError ? error.status : 0;
    const code = isStillRunning(error) ? 'in_progress' : SIGN_UP_ERRORS[status];
    if (code) {
      return refusal(code, status, error);
    }
    console.error('sign-up failed', error);
    return NextResponse.json({ error: 'backend_unavailable' }, { status: 502 });
  }
  const { email, password } = values.data;
  try {
    const tokens = await signIn(config, request.headers, {
      email,
      password,
    });
    return setCookies(
      new NextResponse(null, { status: 204 }),
      sessionCookies(config, tokens),
    );
  } catch (error) {
    // An MFA answer carries a token, so only the message is logged.
    console.error(
      'sign-in after sign-up failed',
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json({ signedIn: false }, { status: 201 });
  }
}

/** One step of a password reset: its body, the backend call and the answers the form can explain. */
interface PasswordResetStep<T> {
  schema: {
    safeParse: (
      body: unknown,
    ) => { success: true; data: T } | { success: false };
  };
  call: (config: AuthConfig, incoming: Headers, values: T) => Promise<void>;
  success: number;
  errors: Partial<Record<number, string>>;
}

const passwordResetHandler =
  <T>({ schema, call, success, errors }: PasswordResetStep<T>) =>
  async (request: NextRequest): Promise<NextResponse> => {
    if (!isSameOrigin(request)) {
      return forbiddenOrigin();
    }
    if (!passwordResetEnabled()) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }
    const values = schema.safeParse(await request.json().catch(() => null));
    if (!values.success) {
      return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
    }
    try {
      await call(loadAuthConfig(), request.headers, values.data);
      return new NextResponse(null, { status: success });
    } catch (error) {
      const status = error instanceof BackendError ? error.status : 0;
      const code = errors[status];
      if (code) {
        return refusal(code, status, error);
      }
      console.error('password reset failed', error);
      return NextResponse.json(
        { error: 'backend_unavailable' },
        { status: 502 },
      );
    }
  };

/** POST /api/auth/password-reset/request: has a code mailed, if the address has an account. */
export const handlePasswordResetRequest = passwordResetHandler({
  schema: passwordResetRequestSchema,
  call: requestPasswordReset,
  success: 202,
  errors: { 400: 'invalid_request', 429: 'too_many_requests' },
});

/** POST /api/auth/password-reset/confirm: sets the new password; the member then signs in with it. */
export const handlePasswordResetConfirm = passwordResetHandler({
  schema: passwordResetConfirmSchema,
  call: confirmPasswordReset,
  success: 204,
  // The password passed the same policy above, so a 400 is about the code.
  errors: { 400: 'invalid_code', 409: 'conflict', 429: 'too_many_requests' },
});

const mfaCookie = (config: AuthConfig, { mfaToken, expiresIn }: MfaPending) =>
  cookie(config, mfaCookieName(config), mfaToken, expiresIn);

const detailOf = ({ body }: BackendError) =>
  (body as { detail?: unknown } | undefined)?.detail;

/** Both backends answer a wrong or reused code with 401 and this detail; other 401s end the pending sign-in. */
const WRONG_CODE_DETAIL = 'the one-time code is wrong or was already used';

const isWrongCode = (error: unknown) =>
  error instanceof BackendError &&
  error.status === 401 &&
  detailOf(error) === WRONG_CODE_DETAIL;

/** Both backends refuse a suspended member with 403 and this detail. */
const SUSPENDED_DETAIL = 'the account is suspended';

const isSuspended = (error: unknown) =>
  error instanceof BackendError &&
  error.status === 403 &&
  detailOf(error) === SUSPENDED_DETAIL;

/** POST /api/auth/mfa: trades the pending sign-in in its cookie and an app or recovery code for session cookies. */
export async function handleMfaVerify(
  request: NextRequest,
): Promise<NextResponse> {
  if (!isSameOrigin(request)) {
    return forbiddenOrigin();
  }
  const body = (await request.json().catch(() => null)) as {
    code?: unknown;
  } | null;
  const code = typeof body?.code === 'string' ? body.code.trim() : '';
  if (!isOneTimeCode(code)) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }
  const config = loadAuthConfig();
  const mfaToken = request.cookies.get(mfaCookieName(config))?.value;
  const spent = cookie(config, mfaCookieName(config), '', 0);
  if (!mfaToken) {
    return NextResponse.json({ error: 'mfa_expired' }, { status: 401 });
  }
  try {
    const tokens = await verifyMfa(config, request.headers, mfaToken, code);
    const linked = tokens.linkedProvider;
    return setCookies(
      linked
        ? NextResponse.json({ linkedProvider: linked })
        : new NextResponse(null, { status: 204 }),
      [...sessionCookies(config, tokens), spent],
    );
  } catch (error) {
    if (isWrongCode(error)) {
      // The pending sign-in stays for another try.
      return NextResponse.json({ error: 'invalid_code' }, { status: 401 });
    }
    if (error instanceof BackendError && error.status === 429) {
      return refusal('too_many_attempts', 429, error);
    }
    if (error instanceof BackendError && error.status === 401) {
      return setCookies(
        NextResponse.json({ error: 'mfa_expired' }, { status: 401 }),
        [spent],
      );
    }
    console.error('one-time code check failed', error);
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
    await signOut(config, request.headers, refreshToken).catch(
      (error: unknown) => console.error('sign-out revocation failed', error),
    );
  }
  return setCookies(
    new NextResponse(null, { status: 204 }),
    clearedSessionCookies(config),
  );
}

type OAuthContext = { params: Promise<{ provider: string }> };

/** How long a social sign-in may take between its start and the provider's redirect back. */
const OAUTH_FLOW_SECONDS = 600;

const SIGN_IN_PATH = '/signin';

/** Where linking starts and ends. */
const ME_PATH = '/me';

/** The redirect URI of `provider` on `site`: the same at the start and the callback. */
const callbackUri = (provider: string, site: string) =>
  new URL(oauthCallbackPath(provider as OAuthProvider), site).href;

/** GET /api/auth/oauth/[provider]/start: sends the browser to the provider with a state and a PKCE challenge. */
export async function handleOAuthStart(
  request: NextRequest,
  { params }: OAuthContext,
): Promise<NextResponse> {
  const { provider } = await params;
  const clientId = isOAuthProvider(provider)
    ? oauthClientId(provider)
    : undefined;
  if (!isOAuthProvider(provider) || !clientId) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  const config = loadAuthConfig();
  const query = request.nextUrl.searchParams;
  const mode = query.get('mode') === 'link' ? 'link' : 'signin';
  const flow = {
    provider,
    state: randomToken(),
    verifier: randomToken(),
    next: safeNextPath(query.get('next'), mode === 'link' ? ME_PATH : '/'),
    mode,
  } as const;
  const url = authorizationUrl(provider, {
    clientId,
    redirectUri: callbackUri(
      provider,
      config.publicOrigin ?? request.nextUrl.origin,
    ),
    state: flow.state,
    codeChallenge: await pkceChallenge(flow.verifier),
  });
  return setCookies(NextResponse.redirect(url), [
    cookie(
      config,
      oauthCookieName(config),
      serializeFlow(flow),
      OAUTH_FLOW_SECONDS,
    ),
  ]);
}

/** GET /api/auth/oauth/[provider]/callback: checks the state, then trades the code for session cookies. */
export async function handleOAuthCallback(
  request: NextRequest,
  { params }: OAuthContext,
): Promise<NextResponse> {
  const { provider } = await params;
  const config = loadAuthConfig();
  const query = request.nextUrl.searchParams;
  const flow = parseFlow(request.cookies.get(oauthCookieName(config))?.value);
  // The flow is single use, whatever happens next.
  const used = cookie(config, oauthCookieName(config), '', 0);
  const site = config.publicOrigin ?? request.nextUrl.origin;
  const back = (error: string) => {
    const url = new URL(SIGN_IN_PATH, site);
    url.searchParams.set('error', error);
    return setCookies(NextResponse.redirect(url), [used]);
  };
  const code = query.get('code');
  const state = query.get('state');
  if (
    flow?.provider !== provider ||
    !code ||
    !state ||
    !sameToken(state, flow.state)
  ) {
    return back('oauth');
  }
  // The cookie is ours, but the target is checked again: only a page of this site.
  const target = new URL(safeNextPath(flow.next), site);
  const next = target.origin === site ? target : new URL('/', site);
  if (flow.mode === 'link') {
    return linkCallback(request, config, flow.provider, code, flow.verifier, {
      site,
      next,
      used,
    });
  }
  try {
    const tokens = await oauthSignIn(
      config,
      request.headers,
      provider,
      code,
      flow.verifier,
      callbackUri(provider, site),
      requestLocale(request),
    );
    return setCookies(NextResponse.redirect(next), [
      used,
      ...sessionCookies(config, tokens),
    ]);
  } catch (error) {
    if (error instanceof BackendError && error.status === 401) {
      return back('oauth');
    }
    const mfa = mfaPendingOf(error);
    if (mfa) {
      // The member has TOTP on: the sign-in page asks for the code, then follows `next`.
      const url = new URL(SIGN_IN_PATH, site);
      url.searchParams.set('mfa', '1');
      url.searchParams.set('next', `${next.pathname}${next.search}`);
      return setCookies(NextResponse.redirect(url), [
        used,
        mfaCookie(config, mfa),
      ]);
    }
    const linkToken = linkTokenOf(error);
    if (linkToken) {
      // An account whose email was never verified holds it: its owner signs in once to link.
      const url = new URL(SIGN_IN_PATH, site);
      url.searchParams.set('link', provider);
      url.searchParams.set('next', `${next.pathname}${next.search}`);
      return setCookies(NextResponse.redirect(url), [
        used,
        cookie(
          config,
          linkCookieName(config),
          JSON.stringify({ provider, token: linkToken }),
          OAUTH_FLOW_SECONDS,
        ),
      ]);
    }
    if (isSuspended(error)) {
      return back('suspended');
    }
    if (error instanceof BackendError && error.status === 409) {
      return back('account_exists');
    }
    console.error('social sign-in failed', error);
    return back('unavailable');
  }
}

interface LinkReturn {
  site: string;
  next: URL;
  used: SessionCookie;
}

/** Callback of a link started from the account page: links the provider to the signed-in member. */
const linkCallback = async (
  request: NextRequest,
  config: AuthConfig,
  provider: string,
  code: string,
  verifier: string,
  { site, next, used }: LinkReturn,
): Promise<NextResponse> => {
  const result = (key: 'linked' | 'link_error', value: string) => {
    const url = new URL(next);
    url.searchParams.set(key, value);
    return setCookies(NextResponse.redirect(url), [used]);
  };
  const accessToken = request.cookies.get(accessCookieName(config))?.value;
  if (!accessToken || !(await verifyAccessToken(accessToken, config))) {
    const url = new URL(SIGN_IN_PATH, site);
    url.searchParams.set('next', ME_PATH);
    return setCookies(NextResponse.redirect(url), [used]);
  }
  try {
    await oauthLink(
      config,
      request.headers,
      provider,
      code,
      verifier,
      callbackUri(provider, site),
      accessToken,
    );
    return result('linked', provider);
  } catch (error) {
    if (error instanceof BackendError && error.status === 409) {
      return result('link_error', 'taken');
    }
    if (error instanceof BackendError && error.status === 401) {
      return result('link_error', 'oauth');
    }
    if (error instanceof BackendError && error.status === 423) {
      return result('link_error', 'held');
    }
    console.error('linking a provider failed', error);
    return result('link_error', 'unavailable');
  }
};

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
      return await forwardToBackend(config, request, url, token);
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
  /** Whether pages show members' photos: from the providers and from AVATAR_ORIGINS. */
  showsPhotos?: boolean;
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
  incoming: Headers,
  refreshToken: string,
): Promise<RefreshOutcome> => {
  try {
    const tokens = await refreshTokens(config, incoming, refreshToken);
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
  incoming: Headers,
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
  const started = refresh(config, incoming, refreshToken).finally(() =>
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
  const outcome = await refreshSessionOnce(
    config,
    request.headers,
    refreshToken,
  );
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
      : new NextResponse(
          COMMON_MESSAGES[requestLocale(request)].serviceUnavailable,
          { status: 503 },
        );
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
      imageOrigins: options.showsPhotos
        ? [
            ...PROVIDER_PHOTO_ORIGINS,
            ...parseOrigins(process.env.AVATAR_ORIGINS),
          ]
        : [],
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
