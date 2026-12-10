import { afterEach, describe, expect, it, vi } from 'vitest';

import { BackendError, signIn, signOut } from './backend';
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
