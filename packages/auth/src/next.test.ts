import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const verified = vi.hoisted(() => {
  const state: { claims: Record<string, unknown> | null } = { claims: null };
  return state;
});
vi.mock('./verify', () => ({
  verifyAccessToken: async () => verified.claims,
}));

const {
  createAuthProxy,
  createBackendProxy,
  handleSignOut,
  isPublicPath,
  refreshSessionOnce,
} = await import('./next');
const { loadAuthConfig } = await import('./config');

const env = {
  API_BASE_URL: 'http://edge.test',
  AUTH_ISSUER: 'blueprint-auth',
  AUTH_AUDIENCE: 'blueprint',
};

beforeEach(() => {
  Object.entries(env).forEach(([name, value]) => vi.stubEnv(name, value));
  verified.claims = null;
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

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

describe('refreshSessionOnce', () => {
  it('shares one rotation between concurrent callers', async () => {
    const config = loadAuthConfig(env);
    const refresh = vi.fn(
      () =>
        new Promise<null>((resolve) => {
          setTimeout(() => resolve(null), 5);
        }),
    );
    await Promise.all([
      refreshSessionOnce(config, 'r-1', refresh),
      refreshSessionOnce(config, 'r-1', refresh),
      refreshSessionOnce(config, 'r-2', refresh),
    ]);
    expect(refresh).toHaveBeenCalledTimes(2);

    await refreshSessionOnce(config, 'r-1', refresh);
    expect(refresh).toHaveBeenCalledTimes(3);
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
