import { describe, expect, it } from 'vitest';

import { isSameOrigin, upstreamUrl } from './forward';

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
