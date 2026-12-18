import { afterEach, describe, expect, it, vi } from 'vitest';

import { loadAuthConfig } from './config';
import { forwardToBackend, isSameOrigin, upstreamUrl } from './forward';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('upstreamUrl', () => {
  it('joins encoded segments and keeps the query', () => {
    expect(
      upstreamUrl('http://edge:8080', ['api', 'v1', 'a b'], '?page=2').href,
    ).toBe('http://edge:8080/api/v1/a%20b?page=2');
  });

  it('refuses dot segments', () => {
    expect(() =>
      upstreamUrl('http://edge:8080', ['api', '..', 'admin']),
    ).toThrow(RangeError);
  });

  it('keeps an encoded slash inside one segment', () => {
    expect(upstreamUrl('http://edge:8080', ['a/../b']).pathname).toBe(
      '/a%2F..%2Fb',
    );
  });
});

describe('isSameOrigin', () => {
  it('allows safe methods from anywhere', () => {
    expect(isSameOrigin(new Request('http://app.test/api/x'))).toBe(true);
  });

  it('requires a matching Origin for state changes', () => {
    const request = (origin?: string) =>
      new Request('http://app.test/api/x', {
        method: 'POST',
        headers: origin ? { origin } : {},
      });
    expect(isSameOrigin(request('http://app.test'))).toBe(true);
    expect(isSameOrigin(request('http://evil.test'))).toBe(false);
    expect(isSameOrigin(request())).toBe(false);
  });
});

describe('forwardToBackend', () => {
  const config = loadAuthConfig({
    API_BASE_URL: 'http://edge.test',
    AUTH_ISSUER: 'blueprint-auth',
    AUTH_AUDIENCE: 'blueprint',
  });
  const request = () =>
    new Request('http://app.test/api/backend/x', {
      headers: {
        accept: 'application/json',
        cookie: 'bp_access=t',
        'x-forwarded-for': '203.0.113.9',
        'x-real-ip': '203.0.113.9',
        'x-user-id': 'someone-else',
        'x-edge-client-secret': 'guess',
        'x-edge-client-ip': '192.0.2.1',
        traceparent: '00-abc-def-01',
      },
    });
  const forward = async (c: typeof config) => {
    let sent = new Headers();
    vi.stubGlobal('fetch', async (_url: URL, init: RequestInit) => {
      sent = new Headers(init.headers);
      return new Response('{}', {
        headers: { 'set-cookie': 'x=1', 'content-type': 'application/json' },
      });
    });
    const response = await forwardToBackend(
      c,
      request(),
      new URL('http://edge.test/x'),
      'token',
    );
    return { sent, response };
  };

  it('passes only allowlisted headers and the bearer token', async () => {
    const { sent, response } = await forward(config);
    expect([...sent.keys()].sort()).toEqual(['accept', 'authorization']);
    expect(sent.get('authorization')).toBe('Bearer token');
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('content-type')).toBe('application/json');
  });

  it('names the visitor to the edge, whatever the browser claims', async () => {
    const secret = 's'.repeat(43);
    const { sent } = await forward({ ...config, edgeClientSecret: secret });
    expect(sent.get('x-edge-client-secret')).toBe(secret);
    expect(sent.get('x-edge-client-ip')).toBe('203.0.113.9');
  });

  describe('cache headers of a read', () => {
    const PUBLIC = 'public, max-age=30, stale-while-revalidate=30';
    const read = async ({
      cacheControl = PUBLIC,
      status = 200,
      method = 'GET',
      token,
      viewer,
      vary = 'Authorization',
    }: {
      vary?: string;
      cacheControl?: string;
      status?: number;
      method?: string;
      token?: string;
      viewer?: string;
    }) => {
      vi.stubGlobal(
        'fetch',
        async () =>
          new Response(status === 304 ? null : '{}', {
            status,
            headers: {
              'cache-control': cacheControl,
              etag: 'W/"abc"',
              vary,
            },
          }),
      );
      const response = await forwardToBackend(
        config,
        new Request('http://app.test/api/backend/x', {
          method,
          headers: viewer ? { 'x-blueprint-viewer': viewer } : {},
        }),
        new URL('http://edge.test/x'),
        token,
      );
      return response.headers;
    };

    it('lets the CDN keep a public read for a visitor', async () => {
      const headers = await read({});
      expect(headers.get('vercel-cdn-cache-control')).toBe(
        'max-age=30, stale-while-revalidate=30',
      );
      expect(headers.get('cache-control')).toBe(
        'public, max-age=0, must-revalidate',
      );
      expect(headers.get('vary')).toBe('x-blueprint-viewer');
      expect(headers.get('etag')).toBe('W/"abc"');
    });

    it('keeps a read out of the CDN when a token or the viewer header comes with it', async () => {
      for (const headers of [
        await read({ token: 'token' }),
        await read({ viewer: 'member' }),
        await read({ viewer: 'forged' }),
      ]) {
        expect(headers.get('vercel-cdn-cache-control')).toBeNull();
        expect(headers.get('cache-control')).toBe(
          'public, max-age=0, must-revalidate',
        );
        expect(headers.get('vary')).toBe('x-blueprint-viewer');
      }
    });

    it('does not send the viewer header to the backend', async () => {
      let sent = new Headers();
      vi.stubGlobal('fetch', async (_url: URL, init: RequestInit) => {
        sent = new Headers(init.headers);
        return new Response('{}');
      });
      await forwardToBackend(
        config,
        new Request('http://app.test/api/backend/x', {
          headers: { 'x-blueprint-viewer': 'member' },
        }),
        new URL('http://edge.test/x'),
        undefined,
      );
      expect(sent.has('x-blueprint-viewer')).toBe(false);
    });

    it('leaves a private read as the backend sent it', async () => {
      const headers = await read({
        cacheControl: 'private, no-cache',
        token: 'token',
      });
      expect(headers.get('cache-control')).toBe('private, no-cache');
      expect(headers.get('vary')).toBe('Authorization');
      expect(headers.get('vercel-cdn-cache-control')).toBeNull();
    });

    it('rewrites a not-modified answer the same way', async () => {
      const headers = await read({ status: 304 });
      expect(headers.get('vercel-cdn-cache-control')).toBe(
        'max-age=30, stale-while-revalidate=30',
      );
      expect(headers.get('cache-control')).toBe(
        'public, max-age=0, must-revalidate',
      );
    });

    it('gives the CDN only the max-age when no stale window comes', async () => {
      const headers = await read({ cacheControl: 'public, max-age=30' });
      expect(headers.get('vercel-cdn-cache-control')).toBe('max-age=30');
    });

    it('rewrites the browser header of a public read without max-age, but not the CDN', async () => {
      const headers = await read({ cacheControl: 'public' });
      expect(headers.get('cache-control')).toBe(
        'public, max-age=0, must-revalidate',
      );
      expect(headers.get('vercel-cdn-cache-control')).toBeNull();
    });

    it('reads directives in any case, spacing and quoting', async () => {
      const headers = await read({
        cacheControl: ' PUBLIC ,Max-Age="30",  Stale-While-Revalidate=15 ',
      });
      expect(headers.get('vercel-cdn-cache-control')).toBe(
        'max-age=30, stale-while-revalidate=15',
      );
    });

    it('takes no max-age from a malformed directive', async () => {
      const headers = await read({ cacheControl: 'public, max-age = 30' });
      expect(headers.get('vercel-cdn-cache-control')).toBeNull();
    });

    it('leaves a public read that also forbids storing it as sent', async () => {
      for (const cacheControl of [
        'public, no-store',
        'public, private, max-age=30',
        'public, no-cache, max-age=30',
      ]) {
        const headers = await read({ cacheControl });
        expect(headers.get('cache-control')).toBe(cacheControl);
        expect(headers.get('vary')).toBe('Authorization');
        expect(headers.get('vercel-cdn-cache-control')).toBeNull();
      }
    });

    it('keeps the other Vary entries in place of the token', async () => {
      const headers = await read({
        vary: 'Accept-Language, AUTHORIZATION, x-blueprint-viewer',
      });
      expect(headers.get('vary')).toBe('accept-language, x-blueprint-viewer');
    });

    it('leaves other methods and statuses alone', async () => {
      for (const headers of [
        await read({ method: 'POST' }),
        await read({ status: 404 }),
      ]) {
        expect(headers.get('cache-control')).toBe(PUBLIC);
        expect(headers.get('vercel-cdn-cache-control')).toBeNull();
      }
    });
  });
});
