import { describe, expect, it } from 'vitest';

import { loadAuthConfig } from './config';
import { accessCookieName, sessionCookies } from './cookies';

describe('loadAuthConfig', () => {
  it('derives the JWKS URL and backend defaults from API_BASE_URL', () => {
    const config = loadAuthConfig({ API_BASE_URL: 'http://localhost:8080/' });
    expect(config.apiBaseUrl).toBe('http://localhost:8080');
    expect(config.jwksUrl).toBe('http://localhost:8080/.well-known/jwks.json');
    expect(config.signInPath).toBe('/api/v1/auth/signin');
    expect(config.secureCookies).toBe(false);
  });

  it('fails fast without API_BASE_URL', () => {
    expect(() => loadAuthConfig({})).toThrow('API_BASE_URL');
  });
});

describe('sessionCookies', () => {
  it('uses __Host- prefixed httpOnly cookies in production', () => {
    const config = loadAuthConfig({
      API_BASE_URL: 'https://api.test',
      NODE_ENV: 'production',
    });
    const [access, ...rest] = sessionCookies(config, {
      accessToken: 'a.b.c',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
    expect(access?.name).toBe(accessCookieName(config));
    expect(access?.name.startsWith('__Host-')).toBe(true);
    expect(access?.options).toMatchObject({
      httpOnly: true,
      secure: true,
      path: '/',
      maxAge: 900,
    });
    expect(rest).toHaveLength(0);
  });
});
