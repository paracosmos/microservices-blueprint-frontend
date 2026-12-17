import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError, isRateLimited, request } from './api-error';

afterEach(() => {
  vi.unstubAllGlobals();
});

const failWith = (body: BodyInit | null, status: number) => {
  vi.stubGlobal('fetch', async () => new Response(body, { status }));
  return request('GET /x', '/x').catch((error: unknown) => error);
};

describe('request', () => {
  it('keeps the status and the reason of a refusal', async () => {
    const error = await failWith('{"detail":"the reason"}', 409);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, detail: 'the reason' });
  });

  it.each(['', 'oops', '[]', '{"detail":1}'])(
    'does without a reason in the body %j',
    async (body) => {
      const error = await failWith(body, 429);

      expect(error).toMatchObject({ status: 429, detail: undefined });
      expect(isRateLimited(error)).toBe(true);
    },
  );
});
