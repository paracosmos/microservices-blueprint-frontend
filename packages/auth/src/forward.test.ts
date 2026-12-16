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
});
