import { edgeHeaders } from './client-ip';
import type { AuthConfig } from './config';
import { VIEWER_HEADER } from './viewer';

/** Request headers that cross the trust boundary; the rest, tracing headers included, stay here. */
export const FORWARDED_REQUEST_HEADERS = [
  'accept',
  'accept-language',
  'content-type',
  'if-match',
  'if-none-match',
  'if-modified-since',
  'if-unmodified-since',
  // The one-time code a sensitive change carries (unlinking a provider, turning TOTP off).
  'x-mfa-code',
  // Lets the backend run a resent create once (posts, comments).
  'idempotency-key',
];

const DROPPED_RESPONSE_HEADERS = [
  'set-cookie',
  'content-encoding',
  'content-length',
  'transfer-encoding',
];

const CDN_CACHE_CONTROL = 'vercel-cdn-cache-control';
const BROWSER_CACHE_CONTROL = 'public, max-age=0, must-revalidate';
const SECONDS = /^\d+$/;

const directivesOf = (cacheControl: string) =>
  new Map(
    cacheControl.split(',').map((directive) => {
      const [name = '', value = ''] = directive.trim().split('=');
      return [name.toLowerCase(), value.replaceAll('"', '')];
    }),
  );

const isShareable = (directives: Map<string, string>) =>
  directives.has('public') &&
  !['private', 'no-store', 'no-cache'].some((name) => directives.has(name));

/** Upstream Vary with the viewer header in place of Authorization, which the browser never sends. */
const varyOf = (upstream: string | null) => {
  const names = (upstream ?? '')
    .split(',')
    .map((name) => name.trim().toLowerCase())
    .filter((name) => name !== '' && name !== 'authorization');
  return [...new Set([...names, VIEWER_HEADER])].join(', ');
};

/** Keeps the freshness of a public read at the CDN for visitors only; browsers revalidate every time. */
const shareReadThroughCdn = (
  request: Request,
  upstream: Response,
  accessToken: string | undefined,
  headers: Headers,
) => {
  const directives = directivesOf(upstream.headers.get('cache-control') ?? '');
  if (
    request.method !== 'GET' ||
    (upstream.status !== 200 && upstream.status !== 304) ||
    !isShareable(directives)
  ) {
    return;
  }
  headers.set('cache-control', BROWSER_CACHE_CONTROL);
  headers.set('vary', varyOf(upstream.headers.get('vary')));
  const maxAge = directives.get('max-age') ?? '';
  if (
    accessToken ||
    request.headers.has(VIEWER_HEADER) ||
    !SECONDS.test(maxAge)
  ) {
    return;
  }
  const swr = directives.get('stale-while-revalidate') ?? '';
  headers.set(
    CDN_CACHE_CONTROL,
    SECONDS.test(swr)
      ? `max-age=${maxAge}, stale-while-revalidate=${swr}`
      : `max-age=${maxAge}`,
  );
};

const forwardedHeaders = (
  config: AuthConfig,
  incoming: Headers,
  accessToken?: string,
) =>
  new Headers({
    ...Object.fromEntries(
      FORWARDED_REQUEST_HEADERS.flatMap((name) => {
        const value = incoming.get(name);
        return value === null ? [] : [[name, value]];
      }),
    ),
    ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
    ...edgeHeaders(config, incoming),
  });

/** Joins path segments onto the base URL; dot segments are refused so a request cannot climb out of it. */
export function upstreamUrl(
  baseUrl: string,
  segments: string[],
  search = '',
): URL {
  if (
    segments.some(
      (segment) => segment === '.' || segment === '..' || segment === '',
    )
  ) {
    throw new RangeError('invalid path segment');
  }
  const path = segments.map(encodeURIComponent).join('/');
  return new URL(`${baseUrl}/${path}${search}`);
}

/** Forwards a request to the backend with the session token as a bearer token. */
export async function forwardToBackend(
  config: AuthConfig,
  request: Request,
  url: URL,
  accessToken: string | undefined,
): Promise<Response> {
  const headers = forwardedHeaders(config, request.headers, accessToken);
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const upstream = await fetch(url, {
    method: request.method,
    headers,
    body: hasBody ? request.body : undefined,
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(config.timeoutMs),
    ...(hasBody ? { duplex: 'half' } : {}),
  });

  const responseHeaders = new Headers(upstream.headers);
  DROPPED_RESPONSE_HEADERS.forEach((name) => responseHeaders.delete(name));
  shareReadThroughCdn(request, upstream, accessToken, responseHeaders);
  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

/** Rejects state-changing requests whose Origin is not this site. */
export function isSameOrigin(request: Request): boolean {
  if (request.method === 'GET' || request.method === 'HEAD') {
    return true;
  }
  const origin = request.headers.get('origin');
  return origin !== null && origin === new URL(request.url).origin;
}
