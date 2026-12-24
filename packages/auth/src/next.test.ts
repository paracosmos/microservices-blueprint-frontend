import { NextRequest, type NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const verified = vi.hoisted(() => {
  const state: {
    claims: Record<string, unknown> | null;
    fresh: Record<string, unknown> | null;
    cookie: string | undefined;
  } = { claims: null, fresh: null, cookie: undefined };
  return state;
});
vi.mock('./verify', () => ({
  verifyAccessToken: async (token: string) =>
    token === 'fresh' ? verified.fresh : verified.claims,
}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: () => (verified.cookie ? { value: verified.cookie } : undefined),
  }),
  headers: async () => new Headers({ 'x-real-ip': '203.0.113.7' }),
}));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));

const {
  createAuthProxy,
  createBackendProxy,
  handleOAuthCallback,
  handleMfaVerify,
  handleOAuthStart,
  handlePasswordResetConfirm,
  handlePasswordResetRequest,
  handleSignIn,
  handleSignOut,
  handleSignUp,
  isPublicPath,
  needsAdminTotp,
  publicOrigin,
  readAsVisitor,
  refreshSessionOnce,
  requireSession,
} = await import('./next');
const { loadAuthConfig } = await import('./config');
const { pkceChallenge } = await import('./oauth');

const env = {
  API_BASE_URL: 'http://edge.test',
  AUTH_ISSUER: 'blueprint-auth',
  AUTH_AUDIENCE: 'blueprint',
};

beforeEach(() => {
  Object.entries(env).forEach(([name, value]) => vi.stubEnv(name, value));
  verified.claims = null;
  verified.fresh = null;
  verified.cookie = undefined;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const refreshToken = 'r'.repeat(43);
const tokenResponse = () =>
  new Response(
    JSON.stringify({
      accessToken: 'fresh',
      tokenType: 'Bearer',
      expiresIn: 900,
      refreshToken: 'n'.repeat(43),
      refreshExpiresIn: 1_209_600,
    }),
    { headers: { 'content-type': 'application/json' } },
  );

const member = { sub: 'u-kim', iss: 'i', aud: 'a', exp: 1, iat: 1 };
const admin = { ...member, role: 'admin' };

describe('isPublicPath', () => {
  const publicPaths = ['/', '/signin', '/api/auth/*'];

  it('matches exact paths and wildcard prefixes', () => {
    expect(isPublicPath('/', publicPaths)).toBe(true);
    expect(isPublicPath('/signin', publicPaths)).toBe(true);
    expect(isPublicPath('/api/auth/signin', publicPaths)).toBe(true);
  });

  it('does not treat "/" or a shared prefix as a wildcard', () => {
    expect(isPublicPath('/me', publicPaths)).toBe(false);
    expect(isPublicPath('/signin-help', publicPaths)).toBe(false);
    expect(isPublicPath('/api/authz', publicPaths)).toBe(false);
  });
});

describe('needsAdminTotp', () => {
  it('is false without a session and asks nothing', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    await expect(needsAdminTotp()).resolves.toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('follows the backend for a signed-in member', async () => {
    verified.cookie = 'token';
    vi.stubGlobal('fetch', async () =>
      Response.json({ adminTotpRequired: true }),
    );
    await expect(needsAdminTotp()).resolves.toBe(true);
  });

  it('is false when the backend cannot answer', async () => {
    verified.cookie = 'token';
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', async () => {
      throw new Error('down');
    });
    await expect(needsAdminTotp()).resolves.toBe(false);
  });
});

describe('refreshSessionOnce', () => {
  it('shares one rotation between concurrent callers', async () => {
    const config = loadAuthConfig(env);
    const refresh = vi.fn(
      () =>
        new Promise<'rejected'>((resolve) => {
          setTimeout(() => resolve('rejected'), 5);
        }),
    );
    const other = 's'.repeat(43);
    await Promise.all([
      refreshSessionOnce(config, new Headers(), refreshToken, refresh),
      refreshSessionOnce(config, new Headers(), refreshToken, refresh),
      refreshSessionOnce(config, new Headers(), other, refresh),
    ]);
    expect(refresh).toHaveBeenCalledTimes(2);

    await refreshSessionOnce(config, new Headers(), refreshToken, refresh);
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it('refuses a cookie that is not a refresh token without calling the backend', async () => {
    const refresh = vi.fn();
    expect(
      await refreshSessionOnce(
        loadAuthConfig(env),
        new Headers(),
        'junk',
        refresh,
      ),
    ).toBe('rejected');
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe('createAuthProxy', () => {
  const proxy = createAuthProxy({
    publicPaths: ['/signin'],
    signInPath: '/signin',
    requiredRole: 'admin',
    forbiddenPath: '/forbidden',
  });

  it('puts the CSP and security headers on public pages', async () => {
    const response = await proxy(new NextRequest('http://app.test/signin'));
    const policy = response.headers.get('content-security-policy') ?? '';
    expect(policy).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('sends a visitor without a session to sign in', async () => {
    const response = await proxy(new NextRequest('http://app.test/members'));
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(
      'http://app.test/signin?next=%2Fmembers',
    );
  });

  it('refuses an API call from a member without the role', async () => {
    verified.claims = member;
    const response = await proxy(
      new NextRequest('http://app.test/api/backend/x', {
        headers: { cookie: 'bp_access=t' },
      }),
    );
    expect(response.status).toBe(403);
    expect(response.headers.get('content-security-policy')).not.toBeNull();
  });

  const withRefresh = (path: string) =>
    new NextRequest(`http://app.test${path}`, {
      headers: { cookie: `bp_refresh=${refreshToken}` },
    });

  it('refreshes, then passes the new token and the nonce to the page', async () => {
    vi.stubGlobal('fetch', async () => tokenResponse());
    verified.fresh = admin;

    const response = await proxy(withRefresh('/members'));

    expect(response.headers.get('x-middleware-request-cookie')).toContain(
      'bp_access=fresh',
    );
    expect(response.headers.get('x-middleware-request-x-nonce')).toBeTruthy();
    expect(response.cookies.get('bp_refresh')?.value).toBe('n'.repeat(43));
  });

  it('keeps the rotated cookies on the forbidden page', async () => {
    vi.stubGlobal('fetch', async () => tokenResponse());
    verified.fresh = member;

    const response = await proxy(withRefresh('/members'));

    expect(response.status).toBe(403);
    expect(response.headers.get('x-middleware-rewrite')).toContain(
      '/forbidden',
    );
    expect(response.cookies.get('bp_refresh')?.value).toBe('n'.repeat(43));
  });

  it('answers 503 and keeps the cookies when the backend is down', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', async () => new Response(null, { status: 502 }));

    const page = await proxy(withRefresh('/members'));
    const api = await proxy(withRefresh('/api/backend/x'));

    expect(page.status).toBe(503);
    expect(api.status).toBe(503);
    expect(page.cookies.get('bp_refresh')).toBeUndefined();
    expect(await page.text()).toContain('서비스를 잠시 사용할 수 없습니다.');
  });

  it('answers 503 in the language of the visitor', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', async () => new Response(null, { status: 502 }));
    const request = withRefresh('/members');
    request.headers.set('accept-language', 'en-US,en;q=0.9');

    const page = await proxy(request);

    expect(await page.text()).toContain('The service is unavailable');
  });

  it('signs out a visitor whose refresh token the backend refuses', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 401 }));

    const response = await proxy(withRefresh('/members'));

    expect(response.status).toBe(307);
    expect(response.cookies.get('bp_refresh')?.value).toBe('');
  });
});

describe('createAuthProxy with public reads', () => {
  const proxy = createAuthProxy({
    publicPaths: ['/signin'],
    publicReadPaths: ['/posts', '/posts/*'],
    signInPath: '/signin',
  });

  it('lets a visitor read without a session', async () => {
    const response = await proxy(new NextRequest('http://app.test/posts/p1'));
    expect(response.status).toBe(200);
    expect(response.headers.get('location')).toBeNull();
  });

  it('still asks for a session to write', async () => {
    const response = await proxy(
      new NextRequest('http://app.test/posts', { method: 'POST' }),
    );
    expect(response.status).toBe(307);
  });

  it('refreshes a member who reads with an expired access token', async () => {
    vi.stubGlobal('fetch', async () => tokenResponse());
    verified.fresh = member;

    const response = await proxy(
      new NextRequest('http://app.test/posts', {
        headers: { cookie: `bp_refresh=${refreshToken}` },
      }),
    );

    expect(response.status).toBe(200);
    expect(response.cookies.get('bp_refresh')?.value).toBe('n'.repeat(43));
  });

  it('drops cookies the backend refuses, without blocking the read', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 401 }));

    const response = await proxy(
      new NextRequest('http://app.test/posts', {
        headers: { cookie: `bp_refresh=${refreshToken}` },
      }),
    );

    expect(response.status).toBe(200);
    expect(response.cookies.get('bp_refresh')?.value).toBe('');
  });
});

describe('requireSession', () => {
  const admins = {
    signInPath: '/signin',
    role: 'admin',
    forbiddenPath: '/forbidden',
  };

  it('returns the session of a member with the role', async () => {
    verified.cookie = 't';
    verified.claims = admin;
    await expect(requireSession(admins)).resolves.toMatchObject({
      sub: 'u-kim',
    });
  });

  it('sends a visitor to sign in and a member without the role away', async () => {
    await expect(requireSession(admins)).rejects.toThrow('redirect:/signin');
    verified.cookie = 't';
    verified.claims = member;
    await expect(requireSession(admins)).rejects.toThrow('redirect:/forbidden');
  });
});

describe('createBackendProxy', () => {
  const proxy = createBackendProxy({ requiredRole: 'admin' });
  const call = () =>
    proxy(
      new NextRequest('http://app.test/api/backend/api/v1/users/me', {
        headers: { cookie: 'bp_access=t' },
      }),
      { params: Promise.resolve({ path: ['api', 'v1', 'users', 'me'] }) },
    );

  it('checks the role itself instead of trusting the proxy', async () => {
    const fetch = vi.fn(async () => new Response('{}'));
    vi.stubGlobal('fetch', fetch);

    verified.claims = null;
    expect((await call()).status).toBe(401);
    verified.claims = member;
    expect((await call()).status).toBe(403);
    expect(fetch).not.toHaveBeenCalled();

    verified.claims = admin;
    expect((await call()).status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('handleSignUp', () => {
  const values = {
    email: 'lee@example.com',
    password: 'correct-horse-battery',
    nickname: 'lee',
    agreedTermsIds: ['t-1'],
  };
  const signUpRequest = (
    body: unknown,
    origin = 'http://app.test',
    headers: Record<string, string> = {},
  ) =>
    new NextRequest('http://app.test/api/auth/signup', {
      method: 'POST',
      headers: { origin, ...headers },
      body: JSON.stringify(body),
    });
  const created = () => new Response(null, { status: 201 });

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('creates the account, signs it in and sets the session cookies', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(created())
      .mockResolvedValueOnce(tokenResponse());
    vi.stubGlobal('fetch', fetch);

    const response = await handleSignUp(signUpRequest(values));

    expect(response.status).toBe(204);
    expect(response.cookies.get('bp_access')?.value).toBe('fresh');
    expect(response.cookies.get('bp_refresh')?.value).toBe('n'.repeat(43));
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      'http://edge.test/api/v1/users',
      expect.objectContaining({
        body: JSON.stringify({ ...values, locale: 'ko' }),
      }),
    );
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      'http://edge.test/api/v1/auth/signin',
      expect.objectContaining({
        body: JSON.stringify({
          email: values.email,
          password: values.password,
        }),
      }),
    );
  });

  it.each([
    ['the form', 'ko', 'ko'],
    ['this device when the form names none', undefined, 'en'],
    ['this device when the form names an unknown one', 'fr', 'en'],
  ])('sends the language of %s', async (_from, locale, sent) => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(created())
      .mockResolvedValueOnce(tokenResponse());
    vi.stubGlobal('fetch', fetch);
    const response = await handleSignUp(
      signUpRequest({ ...values, locale }, undefined, {
        cookie: 'NEXT_LOCALE=en',
      }),
    );
    expect(response.status).toBe(204);
    expect(JSON.parse(fetch.mock.calls[0]?.[1].body)).toEqual({
      ...values,
      locale: sent,
    });
  });

  it('names the visitor to the edge in both calls', async () => {
    vi.stubEnv('EDGE_CLIENT_SECRET', 's'.repeat(43));
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(created())
      .mockResolvedValueOnce(tokenResponse());
    vi.stubGlobal('fetch', fetch);
    const request = signUpRequest(values);
    request.headers.set('x-real-ip', '203.0.113.9');

    await handleSignUp(request);

    expect(fetch).toHaveBeenCalledTimes(2);
    for (const [, init] of fetch.mock.calls) {
      const sent = new Headers(init.headers);
      expect(sent.get('x-edge-client-ip')).toBe('203.0.113.9');
      expect(sent.get('x-edge-client-secret')).toBe('s'.repeat(43));
    }
  });

  it('refuses another origin and an invalid body without calling the backend', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    const foreign = await handleSignUp(
      signUpRequest(values, 'http://evil.test'),
    );
    expect(foreign.status).toBe(403);
    expect(await foreign.json()).toEqual({ error: 'forbidden_origin' });

    const invalid = await handleSignUp(
      signUpRequest({ ...values, password: 'short' }),
    );
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toEqual({ error: 'invalid_request' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    [400, 400, 'invalid_request'],
    [409, 409, 'email_taken'],
    [429, 429, 'too_many_requests'],
    [500, 502, 'backend_unavailable'],
  ])('maps a backend %i to %i %s', async (status, expected, error) => {
    const fetch = vi.fn(async () =>
      Response.json({ detail: 'internal wording' }, { status }),
    );
    vi.stubGlobal('fetch', fetch);

    const response = await handleSignUp(signUpRequest(values));

    expect(response.status).toBe(expected);
    expect(await response.json()).toEqual({ error });
    expect(response.cookies.getAll()).toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('says a resent sign-up is still running', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json(
        { detail: 'A request is outstanding for this Idempotency-Key' },
        { status: 409 },
      ),
    );
    const response = await handleSignUp(signUpRequest(values));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: 'in_progress' });
  });

  it('answers 502 when the backend cannot be reached', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('fetch failed');
    });
    expect((await handleSignUp(signUpRequest(values))).status).toBe(502);
  });

  it('keeps a one-time code token out of the log', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(created())
        .mockResolvedValueOnce(
          Response.json({ mfaToken: 'mfa-token-1' }, { status: 403 }),
        ),
    );

    await handleSignUp(signUpRequest(values));

    const logged = vi.mocked(console.error).mock.calls;
    expect(logged).toHaveLength(1);
    expect(JSON.stringify(logged)).not.toContain('mfa-token-1');
  });

  it.each<[string, () => Promise<Response>]>([
    ['a refusal', async () => new Response(null, { status: 401 })],
    [
      'a one-time code request',
      async () => Response.json({ mfaToken: 'm' }, { status: 403 }),
    ],
    ['the edge limit', async () => new Response(null, { status: 429 })],
    ['a server error', async () => new Response(null, { status: 503 })],
    ['an unknown shape', async () => Response.json({})],
    ['a lost connection', () => Promise.reject(new TypeError('fetch failed'))],
  ])(
    'keeps the new account when its sign-in meets %s',
    async (_case, answer) => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValueOnce(created()).mockImplementationOnce(answer),
      );

      const response = await handleSignUp(signUpRequest(values));

      expect(response.status).toBe(201);
      expect(await response.json()).toEqual({ signedIn: false });
      expect(response.cookies.getAll()).toEqual([]);
    },
  );
});

describe('password reset', () => {
  const steps = {
    request: {
      handle: handlePasswordResetRequest,
      body: { email: 'kim@example.com' },
    },
    confirm: {
      handle: handlePasswordResetConfirm,
      body: {
        email: 'kim@example.com',
        code: 'AB12CD34',
        newPassword: 'correct-horse-battery',
      },
    },
  };
  type Step = keyof typeof steps;
  const send = (step: Step, body: unknown, origin = 'http://app.test') =>
    steps[step].handle(
      new NextRequest(`http://app.test/api/auth/password-reset/${step}`, {
        method: 'POST',
        headers: { origin },
        body: JSON.stringify(body),
      }),
    );
  const backend = (status: number) => {
    const fetch = vi.fn(
      async (_url: string, _init?: RequestInit) =>
        new Response(null, { status }),
    );
    vi.stubGlobal('fetch', fetch);
    return fetch;
  };

  beforeEach(() => vi.stubEnv('PASSWORD_RESET_ENABLED', 'true'));

  it.each<[Step, number]>([
    ['request', 202],
    ['confirm', 204],
  ])('passes %s on and sets no cookie', async (step, status) => {
    const fetch = backend(status);
    const response = await send(step, steps[step].body);

    expect(response.status).toBe(status);
    expect(response.cookies.getAll()).toEqual([]);
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe(`http://edge.test/api/v1/users/password-reset/${step}`);
    expect(JSON.parse(String(init?.body))).toEqual(steps[step].body);
  });

  it('sends the code the way the backends store it', async () => {
    const fetch = backend(204);
    await send('confirm', { ...steps.confirm.body, code: 'ab12-cd34 ' });
    expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))).toMatchObject({
      code: 'AB12CD34',
    });
  });

  it.each<[Step, number, number, string]>([
    ['request', 400, 400, 'invalid_request'],
    ['request', 429, 429, 'too_many_requests'],
    ['request', 409, 502, 'backend_unavailable'],
    ['request', 503, 502, 'backend_unavailable'],
    ['confirm', 400, 400, 'invalid_code'],
    ['confirm', 409, 409, 'conflict'],
    ['confirm', 429, 429, 'too_many_requests'],
    ['confirm', 503, 502, 'backend_unavailable'],
  ])(
    'turns a %s answer of %i into %i %s',
    async (step, upstream, status, error) => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      backend(upstream);
      const response = await send(step, steps[step].body);
      expect(response.status).toBe(status);
      expect(await response.json()).toEqual({ error });
    },
  );

  it('keeps the body of a backend error out of the log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', async () =>
      Response.json({ code: 'AB12CD34' }, { status: 500 }),
    );
    await send('confirm', steps.confirm.body);
    expect(log.mock.calls[0]?.[1]).toMatchObject({
      status: 500,
      body: undefined,
    });
  });

  it.each<Step>(['request', 'confirm'])(
    'refuses another origin, a bad body and a closed %s without calling the backend',
    async (step) => {
      const fetch = backend(204);

      const foreign = await send(step, steps[step].body, 'http://evil.test');
      expect(foreign.status).toBe(403);
      const invalid = await send(step, { email: 'kim' });
      expect(invalid.status).toBe(400);
      expect(await invalid.json()).toEqual({ error: 'invalid_request' });
      vi.stubEnv('PASSWORD_RESET_ENABLED', '');
      const closed = await send(step, steps[step].body);
      expect(closed.status).toBe(404);
      expect(await closed.json()).toEqual({ error: 'not_found' });

      expect(fetch).not.toHaveBeenCalled();
    },
  );
});

describe('handleSignOut', () => {
  const signOutRequest = (cookie: string) =>
    new NextRequest('http://app.test/api/auth/signout', {
      method: 'POST',
      headers: { origin: 'http://app.test', cookie },
    });

  it('revokes the refresh token and clears both cookies', async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);

    const response = await handleSignOut(signOutRequest('bp_refresh=r-1'));

    expect(response.status).toBe(204);
    expect(fetch).toHaveBeenCalledWith(
      'http://edge.test/api/v1/auth/signout',
      expect.objectContaining({
        body: JSON.stringify({ refreshToken: 'r-1' }),
      }),
    );
    expect(response.cookies.get('bp_refresh')?.value).toBe('');
    expect(response.cookies.get('bp_access')?.value).toBe('');
  });

  it('still clears the cookies when the backend is down', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('fetch failed');
    });

    const response = await handleSignOut(signOutRequest('bp_refresh=r-1'));

    expect(response.status).toBe(204);
    expect(response.cookies.get('bp_refresh')?.value).toBe('');
  });
});

describe('social sign-in', () => {
  const context = (provider: string) => ({
    params: Promise.resolve({ provider }),
  });

  const start = async (next = '/posts/1') => {
    vi.stubEnv('AUTH_GITHUB_CLIENT_ID', 'gh-client');
    const response = await handleOAuthStart(
      new NextRequest(
        `http://app.test/api/auth/oauth/github/start?next=${encodeURIComponent(next)}`,
      ),
      context('github'),
    );
    const flow = response.cookies.get('bp_oauth')?.value ?? '';
    return {
      response,
      flow,
      location: new URL(response.headers.get('location') ?? ''),
    };
  };

  const callback = (query: string, flow?: string, provider = 'github') =>
    handleOAuthCallback(
      new NextRequest(
        `http://app.test/api/auth/oauth/${provider}/callback?${query}`,
        flow
          ? {
              headers: {
                cookie: `bp_oauth=${encodeURIComponent(flow)}; NEXT_LOCALE=en`,
              },
            }
          : {},
      ),
      context(provider),
    );

  it('sends the browser to the provider with a state and an S256 challenge', async () => {
    const { response, flow, location } = await start();

    expect(response.status).toBe(307);
    expect(location.origin + location.pathname).toBe(
      'https://github.com/login/oauth/authorize',
    );
    const query = location.searchParams;
    expect(query.get('client_id')).toBe('gh-client');
    expect(query.get('redirect_uri')).toBe(
      'http://app.test/api/auth/oauth/github/callback',
    );
    expect(query.get('scope')).toBe('user:email');
    expect(query.get('code_challenge_method')).toBe('S256');
    const kept = JSON.parse(flow) as {
      state: string;
      verifier: string;
      next: string;
    };
    expect(query.get('state')).toBe(kept.state);
    expect(query.get('code_challenge')).toBe(
      await pkceChallenge(kept.verifier),
    );
    expect(kept.verifier).toMatch(/^[\w-]{43}$/);
    expect(kept.next).toBe('/posts/1');
    expect(response.cookies.get('bp_oauth')?.httpOnly).toBe(true);
  });

  it('keeps a redirect off this site out of the flow', async () => {
    const { flow } = await start('https://evil.test');
    expect(JSON.parse(flow)).toMatchObject({ next: '/' });
  });

  it('answers 404 for an unknown provider or one without a client ID', async () => {
    const unknown = await handleOAuthStart(
      new NextRequest('http://app.test/api/auth/oauth/apple/start'),
      context('apple'),
    );
    const off = await handleOAuthStart(
      new NextRequest('http://app.test/api/auth/oauth/google/start'),
      context('google'),
    );
    expect(unknown.status).toBe(404);
    expect(off.status).toBe(404);
  });

  it('trades the code and verifier for session cookies, then returns to next', async () => {
    const { flow } = await start();
    const { state, verifier } = JSON.parse(flow) as {
      state: string;
      verifier: string;
    };
    const fetch = vi.fn(async () => tokenResponse());
    vi.stubGlobal('fetch', fetch);

    const response = await callback(`code=c-1&state=${state}`, flow);

    expect(fetch).toHaveBeenCalledWith(
      'http://edge.test/api/v1/auth/oauth/github',
      expect.objectContaining({
        // The redirect URI of the authorization request, so a backend that
        // allows several sites exchanges the code for the right one.
        body: JSON.stringify({
          code: 'c-1',
          codeVerifier: verifier,
          redirectUri: 'http://app.test/api/auth/oauth/github/callback',
          locale: 'en',
        }),
      }),
    );
    expect(response.headers.get('location')).toBe('http://app.test/posts/1');
    expect(response.cookies.get('bp_access')?.value).toBe('fresh');
    expect(response.cookies.get('bp_oauth')?.value).toBe('');
  });

  it('refuses a wrong or missing state, another provider and a missing flow', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const { flow } = await start();
    const { state } = JSON.parse(flow) as { state: string };

    for (const response of [
      await callback('code=c-1&state=forged', flow),
      await callback('code=c-1', flow),
      await callback(`state=${state}`, flow),
      await callback(`code=c-1&state=${state}`, flow, 'google'),
      await callback(`code=c-1&state=${state}`),
      await callback(`code=c-1&state=${state}`, 'not json'),
    ]) {
      expect(response.headers.get('location')).toBe(
        'http://app.test/signin?error=oauth',
      );
      expect(response.cookies.get('bp_oauth')?.value).toBe('');
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it('sends Google the OpenID scopes and a production flow cookie', async () => {
    vi.stubEnv('AUTH_GOOGLE_CLIENT_ID', 'g-client');
    vi.stubEnv('NODE_ENV', 'production');
    const response = await handleOAuthStart(
      new NextRequest('https://app.test/api/auth/oauth/google/start'),
      context('google'),
    );

    const location = new URL(response.headers.get('location') ?? '');
    expect(location.origin + location.pathname).toBe(
      'https://accounts.google.com/o/oauth2/v2/auth',
    );
    expect(location.searchParams.get('scope')).toBe('openid email profile');
    expect(location.searchParams.get('response_type')).toBe('code');
    const kept = response.cookies.get('__Host-bp_oauth');
    expect(kept).toMatchObject({ secure: true, path: '/', maxAge: 600 });
  });

  it('uses AUTH_PUBLIC_ORIGIN for the callback and the way back', async () => {
    vi.stubEnv('AUTH_PUBLIC_ORIGIN', 'https://www.example.test/');
    const { flow, location } = await start();
    expect(location.searchParams.get('redirect_uri')).toBe(
      'https://www.example.test/api/auth/oauth/github/callback',
    );
    const { state } = JSON.parse(flow) as { state: string };
    vi.stubGlobal('fetch', async () => tokenResponse());

    const response = await callback(`code=c-1&state=${state}`, flow);

    expect(response.headers.get('location')).toBe(
      'https://www.example.test/posts/1',
    );
  });

  it('returns only to a page of this site, even from a tampered flow', async () => {
    const { flow } = await start();
    const { state } = JSON.parse(flow) as { state: string };
    vi.stubGlobal('fetch', async () => tokenResponse());
    const tampered = JSON.stringify({
      ...JSON.parse(flow),
      next: '/\t/evil.test',
    });

    const response = await callback(`code=c-1&state=${state}`, tampered);

    expect(response.headers.get('location')).toBe('http://app.test/');
  });

  it('sends a provider refusal back to sign-in without calling the backend', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const { flow } = await start();
    const { state } = JSON.parse(flow) as { state: string };

    const response = await callback(`error=access_denied&state=${state}`, flow);

    expect(response.headers.get('location')).toBe(
      'http://app.test/signin?error=oauth',
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('tells the member when another account holds the email', async () => {
    const { flow } = await start();
    const { state } = JSON.parse(flow) as { state: string };
    vi.stubGlobal('fetch', async () => new Response(null, { status: 409 }));

    expect(
      (await callback(`code=c-1&state=${state}`, flow)).headers.get('location'),
    ).toBe('http://app.test/signin?error=account_exists');
  });

  it('tells a suspended member so', async () => {
    const { flow } = await start();
    const { state } = JSON.parse(flow) as { state: string };
    vi.stubGlobal('fetch', async () =>
      Response.json({ detail: 'the account is suspended' }, { status: 403 }),
    );

    expect(
      (await callback(`code=c-1&state=${state}`, flow)).headers.get('location'),
    ).toBe('http://app.test/signin?error=suspended');
  });

  it('keeps the link token of an unverified account and asks for its password', async () => {
    const { flow } = await start();
    const { state } = JSON.parse(flow) as { state: string };
    vi.stubGlobal(
      'fetch',
      async () =>
        new Response(
          JSON.stringify({
            status: 409,
            provider: 'github',
            linkToken: 'lt-1',
          }),
          {
            status: 409,
            headers: { 'content-type': 'application/problem+json' },
          },
        ),
    );

    const response = await callback(`code=c-1&state=${state}`, flow);

    expect(response.headers.get('location')).toBe(
      'http://app.test/signin?link=github&next=%2Fposts%2F1',
    );
    const kept = response.cookies.get('bp_link');
    expect(JSON.parse(kept?.value ?? '')).toEqual({
      provider: 'github',
      token: 'lt-1',
    });
    expect(kept).toMatchObject({ httpOnly: true, maxAge: 600 });
    expect(response.cookies.get('bp_access')).toBeUndefined();
  });

  const signIn = (cookie?: string) =>
    handleSignIn(
      new NextRequest('http://app.test/api/auth/signin', {
        method: 'POST',
        headers: {
          origin: 'http://app.test',
          'content-type': 'application/json',
          ...(cookie ? { cookie } : {}),
        },
        body: JSON.stringify({ email: 'kim@example.com', password: 'pw' }),
      }),
    );

  it('sends the pending link token with the password and spends the cookie', async () => {
    const fetch = vi.fn(async () =>
      Response.json({
        accessToken: 'fresh',
        tokenType: 'Bearer',
        expiresIn: 900,
        refreshToken: 'n'.repeat(43),
        refreshExpiresIn: 1_209_600,
        linkedProvider: 'github',
      }),
    );
    vi.stubGlobal('fetch', fetch);
    const pending = encodeURIComponent(
      JSON.stringify({ provider: 'github', token: 'lt-1' }),
    );

    const response = await signIn(`bp_link=${pending}`);

    expect(fetch).toHaveBeenCalledWith(
      'http://edge.test/api/v1/auth/signin',
      expect.objectContaining({
        body: JSON.stringify({
          email: 'kim@example.com',
          password: 'pw',
          linkToken: 'lt-1',
        }),
      }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ linkedProvider: 'github' });
    expect(response.cookies.get('bp_link')?.value).toBe('');
    expect(response.cookies.get('bp_access')?.value).toBe('fresh');
  });

  it('keeps the pending link after a wrong password', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 401 }));
    const pending = encodeURIComponent(
      JSON.stringify({ provider: 'github', token: 'lt-1' }),
    );
    const response = await signIn(`bp_link=${pending}`);
    expect(response.status).toBe(401);
    expect(response.cookies.get('bp_link')).toBeUndefined();
  });

  const linkStart = async () => {
    vi.stubEnv('AUTH_GITHUB_CLIENT_ID', 'gh-client');
    const response = await handleOAuthStart(
      new NextRequest('http://app.test/api/auth/oauth/github/start?mode=link'),
      context('github'),
    );
    const flow = response.cookies.get('bp_oauth')?.value ?? '';
    return { flow, state: (JSON.parse(flow) as { state: string }).state };
  };

  const linkCallback = (query: string, flow: string, access?: string) =>
    handleOAuthCallback(
      new NextRequest(
        `http://app.test/api/auth/oauth/github/callback?${query}`,
        {
          headers: {
            cookie: [
              `bp_oauth=${encodeURIComponent(flow)}`,
              ...(access ? [`bp_access=${access}`] : []),
            ].join('; '),
          },
        },
      ),
      context('github'),
    );

  it('links a provider for the signed-in member and returns to the account page', async () => {
    const { flow, state } = await linkStart();
    expect(JSON.parse(flow)).toMatchObject({ mode: 'link', next: '/me' });
    verified.claims = member;
    const fetch = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetch);

    const response = await linkCallback(`code=c-1&state=${state}`, flow, 'at');

    expect(fetch).toHaveBeenCalledWith(
      'http://edge.test/api/v1/auth/oauth/github/link',
      expect.objectContaining({
        headers: expect.objectContaining({ authorization: 'Bearer at' }),
      }),
    );
    expect(response.headers.get('location')).toBe(
      'http://app.test/me?linked=github',
    );
    expect(response.cookies.get('bp_access')).toBeUndefined();
  });

  it('reports a refused link by its reason, and needs a session', async () => {
    const { flow, state } = await linkStart();
    verified.claims = member;
    vi.stubGlobal('fetch', async () => new Response(null, { status: 409 }));
    expect(
      (await linkCallback(`code=c-1&state=${state}`, flow, 'at')).headers.get(
        'location',
      ),
    ).toBe('http://app.test/me?link_error=taken');

    vi.stubGlobal('fetch', async () => new Response(null, { status: 423 }));
    expect(
      (await linkCallback(`code=c-1&state=${state}`, flow, 'at')).headers.get(
        'location',
      ),
    ).toBe('http://app.test/me?link_error=held');

    verified.claims = null;
    expect(
      (await linkCallback(`code=c-1&state=${state}`, flow)).headers.get(
        'location',
      ),
    ).toBe('http://app.test/signin?next=%2Fme');
  });

  it('tells a refused code apart from a backend that is down', async () => {
    const { flow } = await start();
    const { state } = JSON.parse(flow) as { state: string };
    vi.stubGlobal('fetch', async () => new Response(null, { status: 401 }));
    expect(
      (await callback(`code=c-1&state=${state}`, flow)).headers.get('location'),
    ).toBe('http://app.test/signin?error=oauth');

    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', async () => new Response(null, { status: 502 }));
    expect(
      (await callback(`code=c-1&state=${state}`, flow)).headers.get('location'),
    ).toBe('http://app.test/signin?error=unavailable');
  });
});

describe('two-step sign-in', () => {
  const tokens = {
    accessToken: 'fresh',
    tokenType: 'Bearer',
    expiresIn: 900,
    refreshToken: 'n'.repeat(43),
    refreshExpiresIn: 1_209_600,
  };

  const problem = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify({ status, ...body }), {
      status,
      headers: { 'content-type': 'application/problem+json' },
    });

  const mfaRequired = () => problem(403, { mfaToken: 'mfa-1', expiresIn: 300 });

  const post = (path: string, body: unknown, cookie?: string) =>
    new NextRequest(`http://app.test${path}`, {
      method: 'POST',
      headers: {
        origin: 'http://app.test',
        'content-type': 'application/json',
        ...(cookie ? { cookie } : {}),
      },
      body: JSON.stringify(body),
    });

  it('keeps the pending sign-in in a cookie instead of a session', async () => {
    vi.stubGlobal('fetch', async () => mfaRequired());
    const pending = encodeURIComponent(
      JSON.stringify({ provider: 'github', token: 'lt-1' }),
    );
    const response = await handleSignIn(
      post(
        '/api/auth/signin',
        { email: 'kim@example.com', password: 'pw' },
        `bp_link=${pending}`,
      ),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ mfaRequired: true });
    expect(response.cookies.get('bp_mfa')).toMatchObject({
      value: 'mfa-1',
      httpOnly: true,
      maxAge: 300,
    });
    expect(response.cookies.get('bp_link')?.value).toBe('');
    expect(response.cookies.get('bp_access')).toBeUndefined();
  });

  it.each([
    ['the account is suspended', 403, 'account_suspended'],
    ['something else', 502, 'backend_unavailable'],
  ])(
    'tells a suspended member apart from another refusal: %s',
    async (detail, status, error) => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.stubGlobal('fetch', async () => problem(403, { detail }));
      const response = await handleSignIn(
        post('/api/auth/signin', { email: 'kim@example.com', password: 'pw' }),
      );
      expect(response.status).toBe(status);
      expect(await response.json()).toEqual({ error });
    },
  );

  it('sends a provider sign-in to the code step', async () => {
    vi.stubEnv('AUTH_GITHUB_CLIENT_ID', 'gh-client');
    const context = { params: Promise.resolve({ provider: 'github' }) };
    const started = await handleOAuthStart(
      new NextRequest(
        'http://app.test/api/auth/oauth/github/start?next=%2Fposts',
      ),
      context,
    );
    const flow = started.cookies.get('bp_oauth')?.value ?? '';
    const { state } = JSON.parse(flow) as { state: string };
    vi.stubGlobal('fetch', async () => mfaRequired());

    const response = await handleOAuthCallback(
      new NextRequest(
        `http://app.test/api/auth/oauth/github/callback?code=c-1&state=${state}`,
        { headers: { cookie: `bp_oauth=${encodeURIComponent(flow)}` } },
      ),
      context,
    );

    expect(response.headers.get('location')).toBe(
      'http://app.test/signin?mfa=1&next=%2Fposts',
    );
    expect(response.cookies.get('bp_mfa')?.value).toBe('mfa-1');
    expect(response.cookies.get('bp_access')).toBeUndefined();
  });

  it('trades the cookie and a code for a session', async () => {
    const fetch = vi.fn(async () => Response.json(tokens));
    vi.stubGlobal('fetch', fetch);

    const response = await handleMfaVerify(
      post('/api/auth/mfa', { code: '123456' }, 'bp_mfa=mfa-1'),
    );

    expect(fetch).toHaveBeenCalledWith(
      'http://edge.test/api/v1/auth/mfa/verify',
      expect.objectContaining({
        body: JSON.stringify({ mfaToken: 'mfa-1', code: '123456' }),
      }),
    );
    expect(response.status).toBe(204);
    expect(response.cookies.get('bp_access')?.value).toBe('fresh');
    expect(response.cookies.get('bp_mfa')?.value).toBe('');
  });

  it('passes a recovery code on as typed', async () => {
    const fetch = vi.fn(async () => Response.json(tokens));
    vi.stubGlobal('fetch', fetch);

    const response = await handleMfaVerify(
      post(
        '/api/auth/mfa',
        { code: '0000-1111-2222-3333-4444-5555' },
        'bp_mfa=mfa-1',
      ),
    );

    expect(fetch).toHaveBeenCalledWith(
      'http://edge.test/api/v1/auth/mfa/verify',
      expect.objectContaining({
        body: JSON.stringify({
          mfaToken: 'mfa-1',
          code: '0000-1111-2222-3333-4444-5555',
        }),
      }),
    );
    expect(response.status).toBe(204);
  });

  it('keeps the pending sign-in after a wrong code and ends it when expired', async () => {
    vi.stubGlobal('fetch', async () =>
      problem(401, {
        detail: 'the one-time code is wrong or was already used',
      }),
    );
    const wrong = await handleMfaVerify(
      post('/api/auth/mfa', { code: '000000' }, 'bp_mfa=mfa-1'),
    );
    expect(wrong.status).toBe(401);
    expect(await wrong.json()).toEqual({ error: 'invalid_code' });
    expect(wrong.cookies.get('bp_mfa')).toBeUndefined();

    vi.stubGlobal('fetch', async () => problem(401, {}));
    const expired = await handleMfaVerify(
      post('/api/auth/mfa', { code: '000000' }, 'bp_mfa=mfa-1'),
    );
    expect(await expired.json()).toEqual({ error: 'mfa_expired' });
    expect(expired.cookies.get('bp_mfa')?.value).toBe('');

    vi.stubGlobal('fetch', async () => problem(429, {}));
    const locked = await handleMfaVerify(
      post('/api/auth/mfa', { code: '000000' }, 'bp_mfa=mfa-1'),
    );
    expect(locked.status).toBe(429);
  });

  it('refuses a malformed code, a missing cookie and another origin without calling the backend', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect(
      (
        await handleMfaVerify(
          post('/api/auth/mfa', { code: '12a' }, 'bp_mfa=m'),
        )
      ).status,
    ).toBe(400);
    expect(
      (await handleMfaVerify(post('/api/auth/mfa', { code: '123456' }))).status,
    ).toBe(401);
    expect(
      (
        await handleMfaVerify(
          new NextRequest('http://app.test/api/auth/mfa', {
            method: 'POST',
            headers: { origin: 'http://evil.test' },
            body: '{}',
          }),
        )
      ).status,
    ).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('the visitor address for the edge', () => {
  const path = (provider: string) => ({
    params: Promise.resolve({ provider }),
  });

  const request = (url: string, cookie: string, body?: unknown) =>
    new NextRequest(`http://app.test${url}`, {
      ...(body
        ? { method: 'POST', body: JSON.stringify(body) }
        : { method: 'GET' }),
      headers: {
        origin: 'http://app.test',
        'content-type': 'application/json',
        'x-real-ip': '203.0.113.9',
        cookie,
      },
    });

  const oauthReturn = async (mode: string) => {
    vi.stubEnv('AUTH_GITHUB_CLIENT_ID', 'gh-client');
    const started = await handleOAuthStart(
      request(`/api/auth/oauth/github/start?mode=${mode}`, ''),
      path('github'),
    );
    const flow = started.cookies.get('bp_oauth')?.value ?? '';
    const { state } = JSON.parse(flow) as { state: string };
    return handleOAuthCallback(
      request(
        `/api/auth/oauth/github/callback?code=c-1&state=${state}`,
        `bp_oauth=${encodeURIComponent(flow)}; bp_access=at`,
      ),
      path('github'),
    );
  };

  it.each<[string, string, () => Promise<unknown>]>([
    [
      'sign-in',
      '/api/v1/auth/signin',
      () =>
        handleSignIn(
          request('/api/auth/signin', '', {
            email: 'kim@example.com',
            password: 'pw',
          }),
        ),
    ],
    [
      'the code step',
      '/api/v1/auth/mfa/verify',
      () =>
        handleMfaVerify(
          request('/api/auth/mfa', 'bp_mfa=mfa-1', { code: '123456' }),
        ),
    ],
    [
      'sign-out',
      '/api/v1/auth/signout',
      () => handleSignOut(request('/api/auth/signout', 'bp_refresh=r-1', {})),
    ],
    [
      'a password reset request',
      '/api/v1/users/password-reset/request',
      () =>
        handlePasswordResetRequest(
          request('/api/auth/password-reset/request', '', {
            email: 'kim@example.com',
          }),
        ),
    ],
    [
      'a password reset',
      '/api/v1/users/password-reset/confirm',
      () =>
        handlePasswordResetConfirm(
          request('/api/auth/password-reset/confirm', '', {
            email: 'kim@example.com',
            code: 'AB12CD34',
            newPassword: 'correct-horse-battery',
          }),
        ),
    ],
    ['a provider sign-in', '/api/v1/auth/oauth/github', () => oauthReturn('')],
    [
      'a provider link',
      '/api/v1/auth/oauth/github/link',
      () => oauthReturn('link'),
    ],
    [
      'a refresh',
      '/api/v1/auth/refresh',
      () =>
        createAuthProxy({ publicPaths: [], signInPath: '/signin' })(
          request('/me', `bp_refresh=${refreshToken}`),
        ),
    ],
    [
      'a forwarded call',
      '/api/v1/terms',
      () =>
        createBackendProxy()(
          request('/api/backend/api/v1/terms', 'bp_access=at'),
          {
            params: Promise.resolve({ path: ['api', 'v1', 'terms'] }),
          },
        ),
    ],
  ])('goes along with %s', async (name, backendPath, call) => {
    vi.stubEnv('EDGE_CLIENT_SECRET', 's'.repeat(43));
    vi.stubEnv('PASSWORD_RESET_ENABLED', 'true');
    verified.claims = name === 'a refresh' ? null : member;
    verified.fresh = member;
    const fetch = vi.fn(async (_url: string | URL, _init?: RequestInit) =>
      tokenResponse(),
    );
    vi.stubGlobal('fetch', fetch);

    await call();

    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(String(url)).toBe(`http://edge.test${backendPath}`);
    expect(new Headers(init?.headers).get('x-edge-client-ip')).toBe(
      '203.0.113.9',
    );
  });
});

describe('a rate-limited backend', () => {
  const post = (path: string, body: unknown) =>
    new NextRequest(`http://app.test${path}`, {
      method: 'POST',
      headers: { origin: 'http://app.test', cookie: 'bp_mfa=mfa-1' },
      body: JSON.stringify(body),
    });
  const email = 'kim@example.com';
  const password = 'correct-horse-battery';
  const calls: [string, string, () => Promise<NextResponse>][] = [
    [
      'sign-in',
      'too_many_requests',
      () => handleSignIn(post('/api/auth/signin', { email, password })),
    ],
    [
      'the code step',
      'too_many_attempts',
      () => handleMfaVerify(post('/api/auth/mfa', { code: '123456' })),
    ],
    [
      'sign-up',
      'too_many_requests',
      () =>
        handleSignUp(
          post('/api/auth/signup', {
            email,
            password,
            nickname: 'kim',
            agreedTermsIds: [],
          }),
        ),
    ],
    [
      'a reset request',
      'too_many_requests',
      () =>
        handlePasswordResetRequest(
          post('/api/auth/password-reset/request', { email }),
        ),
    ],
    [
      'a reset',
      'too_many_requests',
      () =>
        handlePasswordResetConfirm(
          post('/api/auth/password-reset/confirm', {
            email,
            code: 'AB12CD34',
            newPassword: password,
          }),
        ),
    ],
  ];

  beforeEach(() => vi.stubEnv('PASSWORD_RESET_ENABLED', 'true'));

  it.each(calls)(
    'answers %s with 429 and the wait of the edge',
    async (_name, error, call) => {
      // The edge answers in plain text, not in problem details.
      vi.stubGlobal(
        'fetch',
        async () =>
          new Response('local_rate_limited', {
            status: 429,
            headers: { 'retry-after': '7' },
          }),
      );
      const response = await call();
      expect(response.status).toBe(429);
      expect(response.headers.get('retry-after')).toBe('7');
      expect(await response.json()).toEqual({ error });
      expect(response.cookies.getAll()).toEqual([]);
    },
  );

  it('names no wait when the backend gives none', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 429 }));
    const response = await handleSignIn(
      post('/api/auth/signin', { email, password }),
    );
    expect(response.status).toBe(429);
    expect(response.headers.has('retry-after')).toBe(false);
  });
});

describe('readAsVisitor', () => {
  const segments = ['api', 'v1', 'posts', 'p1'];

  it('leaves the session out and names the visitor to the edge', async () => {
    const secret = 's'.repeat(43);
    vi.stubEnv('EDGE_CLIENT_SECRET', secret);
    verified.cookie = 'fresh';
    const sent = vi.fn(async () => Response.json({}, { status: 404 }));
    vi.stubGlobal('fetch', sent);
    const response = await readAsVisitor(segments, 1000);
    expect(response.status).toBe(404);
    expect(sent).toHaveBeenCalledWith(
      new URL('http://edge.test/api/v1/posts/p1'),
      expect.objectContaining({
        redirect: 'manual',
        cache: 'no-store',
        headers: {
          accept: 'application/json',
          'x-edge-client-secret': secret,
          'x-edge-client-ip': '203.0.113.7',
        },
      }),
    );
  });

  it('refuses a path that climbs out of the backend', async () => {
    const sent = vi.fn();
    vi.stubGlobal('fetch', sent);
    await expect(readAsVisitor(['api', '..'], 1000)).rejects.toThrow(
      RangeError,
    );
    expect(sent).not.toHaveBeenCalled();
  });
});

describe('publicOrigin', () => {
  it('is the configured origin, if any', () => {
    expect(publicOrigin()).toBeUndefined();
    vi.stubEnv('AUTH_PUBLIC_ORIGIN', 'https://www.example.com/');
    expect(publicOrigin()).toBe('https://www.example.com');
  });
});
