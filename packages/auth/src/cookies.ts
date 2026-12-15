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

/** Holds a social sign-in between its start and the provider's redirect back. */
export function oauthCookieName(config: Pick<AuthConfig, 'secureCookies'>) {
  return config.secureCookies ? '__Host-bp_oauth' : 'bp_oauth';
}

/** Holds a provider identity that waits for a password sign-in to link it. */
export function linkCookieName(config: Pick<AuthConfig, 'secureCookies'>) {
  return config.secureCookies ? '__Host-bp_link' : 'bp_link';
}

/** Holds the token of a sign-in that waits for its one-time code. */
export function mfaCookieName(config: Pick<AuthConfig, 'secureCookies'>) {
  return config.secureCookies ? '__Host-bp_mfa' : 'bp_mfa';
}

export function refreshCookieName(config: Pick<AuthConfig, 'secureCookies'>) {
  return config.secureCookies ? '__Host-bp_refresh' : 'bp_refresh';
}

export function cookie(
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

/** Cookies that hold a fresh token pair, each living as long as its token. */
export function sessionCookies(
  config: AuthConfig,
  tokens: TokenResponse,
): SessionCookie[] {
  return [
    cookie(
      config,
      accessCookieName(config),
      tokens.accessToken,
      tokens.expiresIn,
    ),
    cookie(
      config,
      refreshCookieName(config),
      tokens.refreshToken,
      tokens.refreshExpiresIn,
    ),
  ];
}

export function clearedSessionCookies(config: AuthConfig): SessionCookie[] {
  return [
    cookie(config, accessCookieName(config), '', 0),
    cookie(config, refreshCookieName(config), '', 0),
  ];
}
