import type { TokenResponse } from '@blueprint/schema';

import type { AuthConfig } from './config';

export interface SessionCookie {
  name: string;
  value: string;
  options: {
    httpOnly: true;
    secure: boolean;
    sameSite: 'lax';
    path: '/';
    maxAge: number;
  };
}

export function accessCookieName(config: Pick<AuthConfig, 'secureCookies'>) {
  return config.secureCookies ? '__Host-bp_access' : 'bp_access';
}

export function refreshCookieName(config: Pick<AuthConfig, 'secureCookies'>) {
  return config.secureCookies ? '__Host-bp_refresh' : 'bp_refresh';
}

function cookie(
  config: AuthConfig,
  name: string,
  value: string,
  maxAge: number,
): SessionCookie {
  return {
    name,
    value,
    options: {
      httpOnly: true,
      secure: config.secureCookies,
      sameSite: 'lax',
      path: '/',
      maxAge,
    },
  };
}

/** Cookies that hold a fresh token pair; a missing refresh token leaves the old one alone. */
export function sessionCookies(
  config: AuthConfig,
  tokens: TokenResponse,
): SessionCookie[] {
  const cookies = [
    cookie(
      config,
      accessCookieName(config),
      tokens.accessToken,
      tokens.expiresIn,
    ),
  ];
  if (tokens.refreshToken) {
    cookies.push(
      cookie(
        config,
        refreshCookieName(config),
        tokens.refreshToken,
        tokens.refreshExpiresIn ?? 60 * 60 * 24 * 14,
      ),
    );
  }
  return cookies;
}

export function clearedSessionCookies(config: AuthConfig): SessionCookie[] {
  return [
    cookie(config, accessCookieName(config), '', 0),
    cookie(config, refreshCookieName(config), '', 0),
  ];
}
