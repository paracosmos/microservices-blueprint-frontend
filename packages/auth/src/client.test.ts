import { COMMON_MESSAGES } from '@blueprint/i18n/common';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  isMfaExpired,
  mfaErrorKey,
  passwordResetErrorKey,
  postMfaCode,
  postPasswordResetConfirm,
  postPasswordResetRequest,
  postSignIn,
  postSignUp,
  safeNextPath,
  signInErrorKey,
  SignInError,
  signUpErrorKey,
} from './client';

/** The Korean text of a message key. */
const textOf = (key: string) =>
  key
    .split('.')
    .reduce<unknown>(
      (node, name) => (node as Record<string, unknown>)[name],
      COMMON_MESSAGES.ko,
    );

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

describe('password reset', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends each step to its BFF route', async () => {
    const fetch = vi.fn(
      async (_path: string, _init?: RequestInit) =>
        new Response(null, { status: 204 }),
    );
    vi.stubGlobal('fetch', fetch);
    const confirm = {
      email: 'kim@example.com',
      code: 'AB12CD34',
      newPassword: 'correct-horse-battery',
    };

    await postPasswordResetRequest({ email: confirm.email });
    await postPasswordResetConfirm(confirm);

    expect(
      fetch.mock.calls.map(([path, init]) => [
        path,
        JSON.parse(String(init?.body)),
      ]),
    ).toEqual([
      ['/api/auth/password-reset/request', { email: confirm.email }],
      ['/api/auth/password-reset/confirm', confirm],
    ]);
  });

  it.each([
    ['invalid_code', '코드가 올바르지 않거나 만료되었습니다.'],
    ['conflict', '다른 요청을 처리하고 있습니다.'],
    ['too_many_requests', '요청이 너무 많습니다.'],
    ['invalid_request', '입력한 내용을 확인해 주세요.'],
    ['forbidden_origin', '지금은 처리할 수 없습니다.'],
  ])('explains %s', async (error, message) => {
    vi.stubGlobal('fetch', async () =>
      Response.json({ error }, { status: 400 }),
    );
    const failure = await postPasswordResetRequest({ email: 'a@b.c' }).catch(
      (reason: unknown) => reason,
    );
    expect(textOf(passwordResetErrorKey(failure))).toContain(message);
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

  it.each([
    [401, 'invalid_credentials', '이메일 또는 비밀번호가 올바르지 않습니다.'],
    [403, 'account_suspended', '정지된 계정입니다.'],
    [
      429,
      'too_many_requests',
      '로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.',
    ],
    [502, 'backend_unavailable', '지금은 로그인할 수 없습니다.'],
  ])('explains a refused sign-in: %i %s', async (status, error, message) => {
    vi.stubGlobal('fetch', async () => Response.json({ error }, { status }));
    const failure = await postSignIn({ email: 'a@b.c', password: 'pw' }).catch(
      (e: unknown) => e,
    );
    expect(textOf(signInErrorKey(failure))).toContain(message);
  });

  it('names a wrong code and an expired sign-in', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json({ error: 'mfa_expired' }, { status: 401 }),
    );
    const error = await postMfaCode('123456').catch((e: unknown) => e);
    expect(isMfaExpired(error)).toBe(true);
    expect(textOf(mfaErrorKey(error))).toBe(
      '로그인 시간이 만료되었습니다. 다시 로그인해 주세요.',
    );
    expect(textOf(mfaErrorKey(new SignInError('too_many_attempts')))).toBe(
      '시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.',
    );
    expect(textOf(mfaErrorKey(new Error('x')))).toContain(
      '로그인할 수 없습니다',
    );
  });
});

describe('postSignUp', () => {
  afterEach(() => vi.unstubAllGlobals());

  const values = {
    email: 'lee@example.com',
    password: 'correct-horse-battery',
    nickname: 'lee',
    agreedTermsIds: [],
  };

  it('tells a signed-in account from one that still has to sign in', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 204 }));
    expect(await postSignUp(values)).toEqual({ signedIn: true });
    vi.stubGlobal('fetch', async () =>
      Response.json({ signedIn: false }, { status: 201 }),
    );
    expect(await postSignUp(values)).toEqual({ signedIn: false });
  });

  it('sends the submission key', async () => {
    const fetch = vi.fn(
      async (_url: string, _init: RequestInit) =>
        new Response(null, { status: 204 }),
    );
    vi.stubGlobal('fetch', fetch);
    await postSignUp(values, 'k1');
    expect(fetch.mock.calls[0]?.[1].headers).toMatchObject({
      'idempotency-key': '"k1"',
    });
  });

  it.each([
    [409, 'in_progress', '가입을 처리하고 있습니다.'],
    [409, 'email_taken', '이미 가입된 이메일입니다.'],
    [400, 'invalid_request', '입력한 내용을 확인해 주세요.'],
    [429, 'too_many_requests', '가입 요청이 많습니다.'],
    [502, 'backend_unavailable', '지금은 가입할 수 없습니다.'],
    [403, 'forbidden_origin', '지금은 가입할 수 없습니다.'],
  ])('explains a %i %s', async (status, error, message) => {
    vi.stubGlobal('fetch', async () => Response.json({ error }, { status }));
    const failure = await postSignUp(values).catch((e: unknown) => e);
    expect(textOf(signUpErrorKey(failure))).toContain(message);
  });
});
