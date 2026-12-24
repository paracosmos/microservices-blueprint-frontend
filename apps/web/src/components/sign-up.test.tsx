import type { Locale } from '@blueprint/i18n/locales';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test/intl';
import { PreferencesStoreProvider } from '@/providers/preferences-store-provider';

import { SignUp } from './sign-up';

const navigation = vi.hoisted(() => ({
  router: { replace: vi.fn(), refresh: vi.fn() },
  query: '',
}));
vi.mock('next/navigation', () => ({
  useRouter: () => navigation.router,
  useSearchParams: () => new URLSearchParams(navigation.query),
}));

const respond = (response: () => Response) => {
  const fetch = vi.fn(async (_path: string, _init?: RequestInit) => response());
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

const signUp = (next?: string) => {
  navigation.query = next ? new URLSearchParams({ next }).toString() : '';
  const client = new QueryClient();
  const formIn = (locale: Locale) => (
    <QueryClientProvider client={client}>
      <PreferencesStoreProvider>
        <SignUp locale={locale} terms={[]} />
      </PreferencesStoreProvider>
    </QueryClientProvider>
  );
  const { rerender } = render(formIn('ko'));
  for (const [label, value] of [
    ['이메일', 'lee@example.com'],
    ['비밀번호', 'correct-horse-battery'],
    ['닉네임', 'lee'],
  ] as const) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByRole('button', { name: '가입하기' }));
  return { switchTo: (locale: Locale) => rerender(formIn(locale)) };
};

const movedTo = (path: string) =>
  waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith(path));

beforeEach(() => {
  navigation.router.replace.mockClear();
  navigation.router.refresh.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

describe('SignUp', () => {
  it('creates the account through the BFF and follows next', async () => {
    const fetch = respond(() => new Response(null, { status: 204 }));
    signUp('/posts/1');
    await movedTo('/posts/1');
    expect(navigation.router.refresh).toHaveBeenCalled();
    expect(fetch.mock.calls[0]?.[0]).toBe('/api/auth/signup');
    expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))).toEqual({
      email: 'lee@example.com',
      password: 'correct-horse-battery',
      nickname: 'lee',
      agreedTermsIds: [],
      locale: 'ko',
    });
  });

  it('takes a new idempotency key once the terms come in another language', async () => {
    const fetch = respond(() => Response.json({}, { status: 502 }));
    const view = signUp();
    const keys = () =>
      fetch.mock.calls.map(([, init]) =>
        new Headers(init?.headers).get('idempotency-key'),
      );
    const again = async (button: string, times: number) => {
      fireEvent.click(await screen.findByRole('button', { name: button }));
      await waitFor(() => expect(fetch).toHaveBeenCalledTimes(times));
      await screen.findByRole('alert');
    };
    await screen.findByRole('alert');
    await again('가입하기', 2);
    view.switchTo('en');
    await again('가입하기', 3);
    const [first, second, third] = keys();
    expect(second).toBe(first);
    expect(third).not.toBe(first);
    expect(JSON.parse(String(fetch.mock.calls[2]?.[1]?.body))).toMatchObject({
      locale: 'en',
    });
  });

  it.each(['//evil.test', '/\\evil.test', 'https://evil.test'])(
    'stays on this site when next is %s',
    async (next) => {
      respond(() => new Response(null, { status: 204 }));
      signUp(next);
      await movedTo('/me');
    },
  );

  it('sends the member to sign-in when only the sign-in step failed', async () => {
    respond(() => Response.json({ signedIn: false }, { status: 201 }));
    signUp('/posts/1');
    await movedTo('/signin?next=%2Fposts%2F1&joined=1');
  });

  it.each([
    ['email_taken', 409, '이미 가입된 이메일입니다.'],
    ['invalid_request', 400, '입력한 내용을 확인해 주세요.'],
    ['too_many_requests', 429, '가입 요청이 많습니다.'],
    ['backend_unavailable', 502, '지금은 가입할 수 없습니다.'],
  ])('explains %s and stays', async (error, status, message) => {
    respond(() => Response.json({ error }, { status }));
    signUp();
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });
});
