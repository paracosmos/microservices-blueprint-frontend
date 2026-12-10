/** Request headers that cross the trust boundary; the rest of the browser's headers stay here. */
export const FORWARDED_REQUEST_HEADERS = [
  'accept',
  'accept-language',
  'content-type',
  'if-match',
  'if-none-match',
  'if-modified-since',
  'if-unmodified-since',
];

const DROPPED_RESPONSE_HEADERS = [
  'set-cookie',
  'content-encoding',
  'content-length',
  'transfer-encoding',
];

const forwardedHeaders = (incoming: Headers, accessToken?: string) => {
  const headers = new Headers();
  FORWARDED_REQUEST_HEADERS.forEach((name) => {
    const value = incoming.get(name);
    if (value !== null) {
      headers.set(name, value);
    }
  });
  if (accessToken) {
    headers.set('authorization', `Bearer ${accessToken}`);
  }
  return headers;
};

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
  request: Request,
  url: URL,
  accessToken: string | undefined,
  timeoutMs: number,
): Promise<Response> {
  const headers = forwardedHeaders(request.headers, accessToken);
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const upstream = await fetch(url, {
    method: request.method,
    headers,
    body: hasBody ? request.body : undefined,
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(timeoutMs),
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
