import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  BackendError,
  fetchTermsInEffect,
  signIn,
  signOut,
  signUp,
} from './backend';
import { loadAuthConfig } from './config';

const config = loadAuthConfig({
  API_BASE_URL: 'http://edge.test',
  AUTH_ISSUER: 'blueprint-auth',
  AUTH_AUDIENCE: 'blueprint',
  AUTH_BACKEND_TIMEOUT_MS: '20',
});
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
    await expect(signIn(config, credentials)).rejects.toMatchObject({
      name: 'TimeoutError',
    });
  });

  it('reports a rejected sign-in with its status', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 401 }));
    await expect(signIn(config, credentials)).rejects.toEqual(
      expect.objectContaining({ status: 401 }),
    );
    await expect(signIn(config, credentials)).rejects.toBeInstanceOf(
      BackendError,
    );
  });
});

describe('signUp', () => {
  const values = { ...credentials, nickname: 'kim', agreedTermsIds: ['t-1'] };

  it('posts the account and does not read the answer', async () => {
    const fetch = vi.fn(async () => new Response('not json', { status: 201 }));
    vi.stubGlobal('fetch', fetch);
    await expect(signUp(config, values)).resolves.toBeUndefined();
    expect(fetch).toHaveBeenCalledWith(
      'http://edge.test/api/v1/users',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(values),
      }),
    );
  });

  it.each([400, 409, 429])('reports a %i with its status', async (status) => {
    vi.stubGlobal('fetch', async () => new Response(null, { status }));
    await expect(signUp(config, values)).rejects.toMatchObject({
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
    await expect(fetchTermsInEffect(config)).resolves.toEqual([terms]);
    expect(fetch).toHaveBeenCalledWith(
      'http://edge.test/api/v1/terms',
      expect.anything(),
    );
    vi.stubGlobal('fetch', async () => Response.json([]));
    await expect(fetchTermsInEffect(config)).resolves.toEqual([]);
  });

  it('fails on an error and on an unknown shape', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 503 }));
    await expect(fetchTermsInEffect(config)).rejects.toBeInstanceOf(
      BackendError,
    );
    vi.stubGlobal('fetch', async () => Response.json([{ id: 't-1' }]));
    await expect(fetchTermsInEffect(config)).rejects.toThrow();
  });
});

describe('signOut', () => {
  it('sends the refresh token to the revocation endpoint', async () => {
    const calls: [string, RequestInit][] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      return new Response(null, { status: 204 });
    });
    await signOut(config, 'r-1');
    expect(calls[0]?.[0]).toBe('http://edge.test/api/v1/auth/signout');
    expect(calls[0]?.[1].body).toBe(JSON.stringify({ refreshToken: 'r-1' }));
  });

  it('reports a failed revocation', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 503 }));
    await expect(signOut(config, 'r-1')).rejects.toBeInstanceOf(BackendError);
  });
});
