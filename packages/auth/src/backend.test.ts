import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  adminTotpRequired,
  BackendError,
  fetchTermsInEffect,
  isStillRunning,
  oauthLink,
  oauthSignIn,
  refreshTokens,
  signIn,
  signOut,
  signUp,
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

describe('signUp', () => {
  const values = { ...credentials, nickname: 'kim', agreedTermsIds: ['t-1'] };

  it('posts the account and does not read the answer', async () => {
    const fetch = vi.fn(async () => new Response('not json', { status: 201 }));
    vi.stubGlobal('fetch', fetch);
    await expect(signUp(config, incoming, values)).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith(
      'http://edge.test/api/v1/users',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(values),
      }),
    );
  });

  it("passes the visitor's Idempotency-Key on", async () => {
    const fetch = vi.fn(
      async (_url: string, _init: RequestInit) =>
        new Response(null, { status: 201 }),
    );
    vi.stubGlobal('fetch', fetch);
    const withKey = new Headers(incoming);
    withKey.set('idempotency-key', '"k1"');
    await signUp(config, withKey, values);
    await signUp(config, incoming, values);
    expect(fetch.mock.calls[0]?.[1].headers).toMatchObject({
      'idempotency-key': '"k1"',
    });
    expect(fetch.mock.calls[1]?.[1].headers).not.toHaveProperty(
      'idempotency-key',
    );
  });

  it('tells a submission still running from a refusal', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json(
        { detail: 'A request is outstanding for this Idempotency-Key' },
        { status: 409 },
      ),
    );
    const running = await signUp(config, incoming, values).catch(
      (e: unknown) => e,
    );
    expect(isStillRunning(running)).toBe(true);
    vi.stubGlobal('fetch', async () => new Response(null, { status: 409 }));
    const taken = await signUp(config, incoming, values).catch(
      (e: unknown) => e,
    );
    expect(isStillRunning(taken)).toBe(false);
  });

  it.each([400, 409, 429])('reports a %i with its status', async (status) => {
    vi.stubGlobal('fetch', async () => new Response(null, { status }));
    await expect(signUp(config, incoming, values)).rejects.toMatchObject({
      name: 'BackendError',
      status,
    });
  });
});

describe('fetchTermsInEffect', () => {
  const terms = {
    id: 't-1',
    kind: 'TOS',
    version: '2026-12',
    title: '이용약관',
    content: '본문',
    contentUrl: null,
    required: true,
    effectiveAt: '2026-12-01T00:00:00Z',
  };

  it('returns the versions in effect, which may be none', async () => {
    const fetch = vi.fn(async () => Response.json([terms]));
    vi.stubGlobal('fetch', fetch);
    await expect(fetchTermsInEffect(config, 'en')).resolves.toEqual([terms]);
    expect(fetch).toHaveBeenCalledWith(
      'http://edge.test/api/v1/terms?locale=en',
      expect.anything(),
    );
    vi.stubGlobal('fetch', async () => Response.json([]));
    await expect(fetchTermsInEffect(config, 'en')).resolves.toEqual([]);
  });

  it('fails on an error and on an unknown shape', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 503 }));
    await expect(fetchTermsInEffect(config, 'en')).rejects.toBeInstanceOf(
      BackendError,
    );
    vi.stubGlobal('fetch', async () => Response.json([{ id: 't-1' }]));
    await expect(fetchTermsInEffect(config, 'en')).rejects.toThrow();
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
    [
      'signUp',
      (c) =>
        signUp(c, incoming, {
          ...credentials,
          nickname: 'kim',
          agreedTermsIds: [],
        }),
    ],
    ['verifyMfa', (c) => verifyMfa(c, incoming, 'm', '123456')],
    [
      'oauthSignIn',
      (c) => oauthSignIn(c, incoming, 'google', 'c', 'v', 'r', 'ko'),
    ],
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

describe('adminTotpRequired', () => {
  it('reads the flag of the signed-in account', async () => {
    const fetch = vi.fn(async () =>
      Response.json({ password: true, adminTotpRequired: true }),
    );
    vi.stubGlobal('fetch', fetch);
    await expect(adminTotpRequired(config, 'token')).resolves.toBe(true);
    expect(fetch).toHaveBeenCalledWith(
      'http://edge.test/api/v1/auth/identities',
      expect.objectContaining({
        headers: expect.objectContaining({ authorization: 'Bearer token' }),
      }),
    );
  });

  it('is false for a backend without the flag or a refused call', async () => {
    vi.stubGlobal('fetch', async () => Response.json({ password: true }));
    await expect(adminTotpRequired(config, 'token')).resolves.toBe(false);
    vi.stubGlobal('fetch', async () => new Response(null, { status: 401 }));
    await expect(adminTotpRequired(config, 'token')).resolves.toBe(false);
  });
});
