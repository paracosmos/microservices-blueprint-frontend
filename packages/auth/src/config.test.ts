import { describe, expect, it } from 'vitest';

import { loadAuthConfig } from './config';
import { accessCookieName, sessionCookies } from './cookies';

describe('loadAuthConfig', () => {
  const tokenEnv = {
    AUTH_ISSUER: 'blueprint-auth',
    AUTH_AUDIENCE: 'blueprint',
  };

  it('derives the JWKS URL and backend defaults from API_BASE_URL', () => {
    const config = loadAuthConfig({
      ...tokenEnv,
      API_BASE_URL: 'http://localhost:8080//',
    });
    expect(config.apiBaseUrl).toBe('http://localhost:8080');
    expect(config.jwksUrl).toBe('http://localhost:8080/.well-known/jwks.json');
    expect(config.signInPath).toBe('/api/v1/auth/signin');
    expect(config.signOutPath).toBe('/api/v1/auth/signout');
    expect(config.signUpPath).toBe('/api/v1/users');
    expect(config.termsPath).toBe('/api/v1/terms');
    expect(config.timeoutMs).toBe(10_000);
    expect(config.secureCookies).toBe(false);
  });

  it('takes the sign-up and terms paths from the environment', () => {
    const config = loadAuthConfig({
      ...tokenEnv,
      API_BASE_URL: 'http://edge.test',
      AUTH_SIGNUP_PATH: '/v2/members',
      AUTH_TERMS_PATH: '/v2/terms',
    });
    expect(config.signUpPath).toBe('/v2/members');
    expect(config.termsPath).toBe('/v2/terms');
  });

  it('fails fast without API_BASE_URL', () => {
    expect(() => loadAuthConfig(tokenEnv)).toThrow('API_BASE_URL');
  });

  it.each(['AUTH_ISSUER', 'AUTH_AUDIENCE'])(
    'fails fast without %s instead of guessing it',
    (name) => {
      const env = { ...tokenEnv, API_BASE_URL: 'http://edge.test' };
      expect(() => loadAuthConfig({ ...env, [name]: ' ' })).toThrow(name);
    },
  );

  it('reads AUTH_PUBLIC_ORIGIN as an origin and refuses anything else', () => {
    const env = { ...tokenEnv, API_BASE_URL: 'http://edge.test' };
    expect(loadAuthConfig(env).publicOrigin).toBeUndefined();
    expect(
      loadAuthConfig({
        ...env,
        AUTH_PUBLIC_ORIGIN: 'https://www.example.test/x',
      }).publicOrigin,
    ).toBe('https://www.example.test');
    expect(() =>
      loadAuthConfig({ ...env, AUTH_PUBLIC_ORIGIN: 'javascript:alert(1)' }),
    ).toThrow('AUTH_PUBLIC_ORIGIN');
  });

  it('falls back to the default timeout for an unusable value', () => {
    const env = { ...tokenEnv, API_BASE_URL: 'http://edge.test' };
    expect(
      loadAuthConfig({ ...env, AUTH_BACKEND_TIMEOUT_MS: 'soon' }).timeoutMs,
    ).toBe(10_000);
  });
});

describe('sessionCookies', () => {
  it('uses __Host- prefixed httpOnly cookies in production', () => {
    const config = loadAuthConfig({
      API_BASE_URL: 'https://api.test',
      AUTH_ISSUER: 'blueprint-auth',
      AUTH_AUDIENCE: 'blueprint',
      NODE_ENV: 'production',
    });
    const [access, refresh] = sessionCookies(config, {
      accessToken: 'a.b.c',
      tokenType: 'Bearer',
      expiresIn: 900,
      refreshToken: 'r',
      refreshExpiresIn: 1_209_600,
    });
    expect(access?.name).toBe(accessCookieName(config));
    expect(access?.name.startsWith('__Host-')).toBe(true);
    expect(access?.options).toMatchObject({
      httpOnly: true,
      secure: true,
      path: '/',
      maxAge: 900,
    });
    expect(refresh?.name).toBe('__Host-bp_refresh');
    expect(refresh?.options.maxAge).toBe(1_209_600);
  });
});
