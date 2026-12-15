import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  isMfaExpired,
  mfaErrorMessage,
  postMfaCode,
  postSignIn,
  safeNextPath,
} from './client';

describe('safeNextPath', () => {
  it('keeps same-site paths', () => {
    expect(safeNextPath('/me?tab=1')).toBe('/me?tab=1');
  });

  it('falls back for external or protocol-relative targets', () => {
    expect(safeNextPath('https://evil.test')).toBe('/');
    expect(safeNextPath('//evil.test')).toBe('/');
    expect(safeNextPath('/\\evil.test')).toBe('/');
    expect(safeNextPath('/\t/evil.test')).toBe('/');
    expect(safeNextPath('/\n/evil.test')).toBe('/');
    expect(safeNextPath('/a\\b')).toBe('/');
    expect(safeNextPath(null, '/home')).toBe('/home');
  });
});

describe('postSignIn and postMfaCode', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reports whether the sign-in waits for a code', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 204 }));
    expect(await postSignIn({ email: 'a@b.c', password: 'pw' })).toEqual({
      mfaRequired: false,
    });
    vi.stubGlobal('fetch', async () => Response.json({ mfaRequired: true }));
    expect(await postSignIn({ email: 'a@b.c', password: 'pw' })).toEqual({
      mfaRequired: true,
    });
  });

  it('names a wrong code and an expired sign-in', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json({ error: 'mfa_expired' }, { status: 401 }),
    );
    const error = await postMfaCode('123456').catch((e: unknown) => e);
    expect(isMfaExpired(error)).toBe(true);
    expect(mfaErrorMessage(error)).toBe(
      '로그인 시간이 만료되었습니다. 다시 로그인해 주세요.',
    );
    expect(mfaErrorMessage(new Error('x'))).toContain('로그인할 수 없습니다');
  });
});
