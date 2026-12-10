const hopByHop = [
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
  'host',
  'cookie',
  'authorization',
  'content-length',
];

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
  const headers = new Headers(request.headers);
  for (const name of hopByHop) {
    headers.delete(name);
  }
  if (accessToken) {
    headers.set('authorization', `Bearer ${accessToken}`);
  }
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
  for (const name of [
    'set-cookie',
    'content-encoding',
    'content-length',
    'transfer-encoding',
  ]) {
    responseHeaders.delete(name);
  }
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
