import { edgeHeaders } from './client-ip';
import type { AuthConfig } from './config';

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
