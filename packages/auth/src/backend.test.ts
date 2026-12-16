import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  BackendError,
  oauthLink,
  oauthSignIn,
  refreshTokens,
  signIn,
  signOut,
  verifyMfa,
} from './backend';
import { loadAuthConfig } from './config';

const config = loadAuthConfig({
  API_BASE_URL: 'http://edge.test',
  AUTH_ISSUER: 'blueprint-auth',
  AUTH_AUDIENCE: 'blueprint',
  AUTH_BACKEND_TIMEOUT_MS: '20',
});
const incoming = new Headers({ 'x-real-ip': '203.0.113.9' });
const credentials = {
  email: 'kim@example.com',
  password: 'correct-horse-battery',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('signIn', () => {
  it('gives up when the backend does not answer in time', async () => {
    vi.stubGlobal(
      'fetch',
      (_url: string, init: RequestInit) =>
        new Promise((_, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(init.signal?.reason),
          );
        }),
    );
    await expect(signIn(config, incoming, credentials)).rejects.toMatchObject({
      name: 'TimeoutError',
    });
  });

  it('reports a rejected sign-in with its status', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 401 }));
    await expect(signIn(config, incoming, credentials)).rejects.toEqual(
      expect.objectContaining({ status: 401 }),
    );
    await expect(signIn(config, incoming, credentials)).rejects.toBeInstanceOf(
      BackendError,
    );
  });
});

describe('signOut', () => {
  it('sends the refresh token to the revocation endpoint', async () => {
    const calls: [string, RequestInit][] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      return new Response(null, { status: 204 });
    });
    await signOut(config, incoming, 'r-1');
    expect(calls[0]?.[0]).toBe('http://edge.test/api/v1/auth/signout');
    expect(calls[0]?.[1].body).toBe(JSON.stringify({ refreshToken: 'r-1' }));
  });

  it('reports a failed revocation', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 503 }));
    await expect(signOut(config, incoming, 'r-1')).rejects.toBeInstanceOf(
      BackendError,
    );
  });
});

describe('every backend call', () => {
  const secret = 's'.repeat(43);
  const calls: [string, (c: typeof config) => Promise<unknown>][] = [
    ['signIn', (c) => signIn(c, incoming, credentials)],
    ['verifyMfa', (c) => verifyMfa(c, incoming, 'm', '123456')],
    ['oauthSignIn', (c) => oauthSignIn(c, incoming, 'google', 'c', 'v', 'r')],
    ['oauthLink', (c) => oauthLink(c, incoming, 'google', 'c', 'v', 'r', 'a')],
    ['refreshTokens', (c) => refreshTokens(c, incoming, 'r-1')],
    ['signOut', (c) => signOut(c, incoming, 'r-1')],
  ];

  /** Runs a call against a backend that redirects, and returns the request it made. */
  const requestOf = async (
    call: (c: typeof config) => Promise<unknown>,
    c: typeof config,
  ) => {
    const fetched = vi.fn(
      async (_url: string, _init: RequestInit) =>
        new Response(null, {
          status: 307,
          headers: { location: 'http://other.test/' },
        }),
    );
    vi.stubGlobal('fetch', fetched);
    await expect(call(c)).rejects.toMatchObject({ status: 307 });
    expect(fetched).toHaveBeenCalledTimes(1);
    const init = fetched.mock.calls[0]?.[1];
    return { redirect: init?.redirect, headers: new Headers(init?.headers) };
  };

  it.each(calls)('%s names the visitor to the edge', async (_name, call) => {
    const sent = await requestOf(call, { ...config, edgeClientSecret: secret });
    expect(sent.headers.get('x-edge-client-secret')).toBe(secret);
    expect(sent.headers.get('x-edge-client-ip')).toBe('203.0.113.9');
    expect(sent.redirect).toBe('manual');
  });

  it.each(calls)(
    '%s sends neither header without a secret',
    async (_, call) => {
      const { headers } = await requestOf(call, config);
      expect(headers.has('x-edge-client-secret')).toBe(false);
      expect(headers.has('x-edge-client-ip')).toBe(false);
    },
  );
});
