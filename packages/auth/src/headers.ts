export const CSP_HEADER = 'content-security-policy';
export const NONCE_HEADER = 'x-nonce';

const HSTS_MAX_AGE_SECS = 63_072_000;

/** A fresh per-request nonce for script and style tags. */
export const createNonce = (): string => btoa(crypto.randomUUID());

export interface PolicyOptions {
  /** Development server: React needs eval and hot reload injects styles without the nonce. */
  isDevelopment: boolean;
  /** Upgrades subresource requests to https; only meaningful on a secure origin. */
  isSecure: boolean;
  /** Origins of the file store: the browser uploads to them and shows images from them. */
  storageOrigins?: string[];
  /** Origins the browser only shows images from. */
  imageOrigins?: string[];
}

/** Where the sign-in providers keep the photos of their members. */
export const PROVIDER_PHOTO_ORIGINS = [
  'https://lh3.googleusercontent.com',
  'https://lh4.googleusercontent.com',
  'https://lh5.googleusercontent.com',
  'https://lh6.googleusercontent.com',
  'https://avatars.githubusercontent.com',
];

/** Origins in a comma-separated list such as STORAGE_ORIGINS; anything that is not a URL is dropped. */
export const parseOrigins = (list: string | undefined): string[] =>
  (list ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => URL.canParse(entry))
    .map((entry) => new URL(entry))
    .filter(({ protocol }) => protocol === 'https:' || protocol === 'http:')
    .map(({ origin }) => origin);

/** Nonce-based CSP; style attributes stay inline-allowed for component CSS variables. */
export const contentSecurityPolicy = (
  nonce: string,
  {
    isDevelopment,
    isSecure,
    storageOrigins = [],
    imageOrigins = [],
  }: PolicyOptions,
): string => {
  const nonceSource = `'nonce-${nonce}'`;
  // A nonce disables 'unsafe-inline', so development drops the nonce for styles.
  const styleSource = isDevelopment ? "'unsafe-inline'" : nonceSource;
  const evalSource = isDevelopment ? " 'unsafe-eval'" : '';
  const listed = (origins: string[]) =>
    origins.map((origin) => ` ${origin}`).join('');
  const storage = listed(storageOrigins);
  return [
    "default-src 'self'",
    `script-src 'self' ${nonceSource} 'strict-dynamic'${evalSource}`,
    `style-src 'self' ${styleSource}`,
    "style-src-attr 'unsafe-inline'",
    `img-src 'self' blob: data:${storage}${listed(imageOrigins)}`,
    `connect-src 'self'${storage}`,
    "font-src 'self'",
    // Service worker (Web Push); 'strict-dynamic' in script-src ignores 'self'.
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isSecure ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
};

/** Response headers every page and BFF answer carries, besides the CSP. */
export const securityHeaders = (isSecure: boolean): Record<string, string> => ({
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  ...(isSecure
    ? {
        'strict-transport-security': `max-age=${HSTS_MAX_AGE_SECS}; includeSubDomains`,
      }
    : {}),
});
