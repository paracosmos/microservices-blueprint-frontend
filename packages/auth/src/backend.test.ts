import { afterEach, describe, expect, it, vi } from 'vitest';

import { BackendError, signIn } from './backend';
import { loadAuthConfig } from './config';

const config = loadAuthConfig({
  API_BASE_URL: 'http://edge.test',
  AUTH_BACKEND_TIMEOUT_MS: '20',
});
const credentials = { email: 'kim@example.com', password: 'password123' };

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
