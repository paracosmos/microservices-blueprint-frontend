export const CSP_HEADER = 'content-security-policy';
export const NONCE_HEADER = 'x-nonce';

const HSTS_MAX_AGE_SECS = 63_072_000;

/** A fresh per-request nonce for script and style tags. */
export const createNonce = (): string => btoa(crypto.randomUUID());

export interface PolicyOptions {
  /** React needs eval for its development error overlay. */
  development: boolean;
  /** Upgrades subresource requests to https; only meaningful on a secure origin. */
  secure: boolean;
}

/** Nonce-based CSP after the Next.js guide; style attributes stay inline-allowed for component CSS variables. */
export const contentSecurityPolicy = (
  nonce: string,
  { development, secure }: PolicyOptions,
): string =>
  [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(secure ? ['upgrade-insecure-requests'] : []),
  ].join('; ');

/** Response headers every page and BFF answer carries, besides the CSP. */
export const securityHeaders = (secure: boolean): Record<string, string> => ({
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  ...(secure
    ? {
        'strict-transport-security': `max-age=${HSTS_MAX_AGE_SECS}; includeSubDomains`,
      }
    : {}),
});
