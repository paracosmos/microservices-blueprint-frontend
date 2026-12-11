import { describe, expect, it } from 'vitest';

import {
  enabledOAuthProviders,
  oauthLinkPath,
  parseFlow,
  parsePendingLink,
  pkceChallenge,
  randomToken,
  sameToken,
} from './oauth';

describe('oauth helpers', () => {
  it('computes the RFC 7636 appendix B challenge', async () => {
    expect(
      await pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'),
    ).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });

  it('makes random base64url tokens that are valid PKCE verifiers', () => {
    const a = randomToken();
    expect(a).toMatch(/^[\w-]{43}$/);
    expect(randomToken()).not.toBe(a);
  });

  it('turns on only the providers with a client ID', () => {
    expect(enabledOAuthProviders({})).toEqual([]);
    expect(
      enabledOAuthProviders({
        AUTH_GITHUB_CLIENT_ID: 'x',
        AUTH_GOOGLE_CLIENT_ID: ' ',
      }),
    ).toEqual(['github']);
  });

  it('reads back only a complete flow for a known provider', () => {
    const flow = { provider: 'github', state: 's', verifier: 'v', next: '/' };
    // A flow without a mode, as earlier versions wrote it, is a sign-in.
    expect(parseFlow(JSON.stringify(flow))).toEqual({
      ...flow,
      mode: 'signin',
    });
    expect(parseFlow(JSON.stringify({ ...flow, mode: 'link' }))).toEqual({
      ...flow,
      mode: 'link',
    });
    expect(
      parseFlow(JSON.stringify({ ...flow, provider: 'apple' })),
    ).toBeNull();
    expect(parseFlow(JSON.stringify({ ...flow, state: 1 }))).toBeNull();
    expect(parseFlow(undefined)).toBeNull();
  });

  it('reads back a pending link only with a known provider and a token', () => {
    expect(
      parsePendingLink(JSON.stringify({ provider: 'google', token: 't' })),
    ).toEqual({ provider: 'google', token: 't' });
    for (const bad of [
      JSON.stringify({ provider: 'apple', token: 't' }),
      JSON.stringify({ provider: 'google', token: '' }),
      'not json',
      undefined,
    ]) {
      expect(parsePendingLink(bad)).toBeNull();
    }
    expect(oauthLinkPath('github')).toBe(
      '/api/auth/oauth/github/start?mode=link&next=%2Fme',
    );
  });

  it('compares tokens by content', () => {
    expect(sameToken('abc', 'abc')).toBe(true);
    expect(sameToken('abc', 'abd')).toBe(false);
    expect(sameToken('abc', 'ab')).toBe(false);
  });
});
