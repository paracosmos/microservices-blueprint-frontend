import { afterEach, describe, expect, it, vi } from 'vitest';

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
  it('passes only allowlisted headers and the bearer token', async () => {
    let sent = new Headers();
    vi.stubGlobal('fetch', async (_url: URL, init: RequestInit) => {
      sent = new Headers(init.headers);
      return new Response('{}', {
        headers: { 'set-cookie': 'x=1', 'content-type': 'application/json' },
      });
    });
    const request = new Request('http://app.test/api/backend/x', {
      headers: {
        accept: 'application/json',
        cookie: 'bp_access=t',
        'x-forwarded-for': '203.0.113.9',
        'x-user-id': 'someone-else',
        traceparent: '00-abc-def-01',
      },
    });

    const response = await forwardToBackend(
      request,
      new URL('http://edge.test/x'),
      'token',
      1_000,
    );

    expect([...sent.keys()].sort()).toEqual(['accept', 'authorization']);
    expect(sent.get('authorization')).toBe('Bearer token');
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('content-type')).toBe('application/json');
  });
});
