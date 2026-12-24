import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test/intl';
import { PasswordReset } from './password-reset';

const navigation = vi.hoisted(() => ({ router: { replace: vi.fn() } }));
vi.mock('next/navigation', () => ({ useRouter: () => navigation.router }));

const REQUEST = '/api/auth/password-reset/request';
const CONFIRM = '/api/auth/password-reset/confirm';
const SENT = /입력한 주소로 가입된 계정이 있으면 코드를 보냈습니다/;
const secret = 'correct-horse-battery';

/** Answers the request step with 202 and the confirm step with `confirm`. */
const backend = (confirm = () => new Response(null, { status: 204 })) => {
  const fetch = vi.fn(async (path: string, _init?: RequestInit) =>
    path === CONFIRM ? confirm() : new Response(null, { status: 202 }),
  );
  vi.stubGlobal('fetch', fetch);
  return {
    sent: (path: string) =>
      fetch.mock.calls
        .filter(([called]) => called === path)
        .map(([, init]) => JSON.parse(String(init?.body)) as unknown),
  };
};

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole('button', { name }));

const open = (hasSocialSignIn = false) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PasswordReset hasSocialSignIn={hasSocialSignIn} />
    </QueryClientProvider>,
  );
const askForCode = async (email = 'kim@example.com') => {
  type('이메일', email);
  click('코드 받기');
  await screen.findByText(SENT);
};
const changePassword = (code: string, password = secret, again = password) => {
  type('코드', code);
  type('새 비밀번호', password);
  type('새 비밀번호 확인', again);
  click('비밀번호 바꾸기');
};

beforeEach(() => navigation.router.replace.mockClear());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('PasswordReset', () => {
  it('mails a code, sets the new password and returns to sign-in', async () => {
    const { sent } = backend();
    open();
    await askForCode();
    expect(screen.getByLabelText('코드')).toHaveFocus();
    changePassword('ab12-cd34 ');

    await waitFor(() =>
      expect(navigation.router.replace).toHaveBeenCalledWith('/signin?reset=1'),
    );
    expect(sent(REQUEST)).toEqual([{ email: 'kim@example.com' }]);
    expect(sent(CONFIRM)).toEqual([
      { email: 'kim@example.com', code: 'AB12CD34', newPassword: secret },
    ]);
  });

  it('keeps the values out of the address when sent before hydration', async () => {
    backend();
    const { container } = open();
    const form = () => container.querySelector('form');
    expect(form()).toHaveAttribute('method', 'post');
    await askForCode();
    expect(form()).toHaveAttribute('method', 'post');
  });

  it('points members of a provider to its button only when there is one', () => {
    backend();
    const { unmount } = open(true);
    expect(screen.getByText(/Google·GitHub로 가입했다면/)).toBeInTheDocument();
    unmount();
    open();
    expect(screen.queryByText(/Google·GitHub로 가입했다면/)).toBeNull();
  });

  it('asks for no code with a malformed email', async () => {
    const { sent } = backend();
    open();
    type('이메일', 'kim');
    click('코드 받기');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '올바른 이메일 주소를 입력해 주세요.',
    );
    expect(sent(REQUEST)).toEqual([]);
  });

  it.each([
    ['AB12', secret, secret, '메일로 받은 코드를 확인해 주세요.'],
    ['AB12CD34', 'short', 'short', '비밀번호는 15자 이상 128자 이하여야'],
    ['AB12CD34', secret, `${secret}!`, '비밀번호가 서로 다릅니다.'],
  ])(
    'spends no attempt on %s, %s, %s',
    async (code, password, again, message) => {
      const { sent } = backend();
      open();
      await askForCode();
      changePassword(code, password, again);
      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(sent(CONFIRM)).toEqual([]);
    },
  );

  it.each([
    ['invalid_code', 400, '코드가 올바르지 않거나 만료되었습니다.'],
    ['conflict', 409, '다른 요청을 처리하고 있습니다.'],
    ['too_many_requests', 429, '요청이 너무 많습니다.'],
    ['backend_unavailable', 502, '지금은 처리할 수 없습니다.'],
  ])('explains %s and stays', async (error, status, message) => {
    backend(() => Response.json({ error }, { status }));
    open();
    await askForCode();
    changePassword('AB12CD34');
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it('stays at the email when no code could be asked for', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json({ error: 'too_many_requests' }, { status: 429 }),
    );
    open();
    type('이메일', 'kim@example.com');
    click('코드 받기');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '요청이 너무 많습니다.',
    );
    expect(screen.getByLabelText('이메일')).toBeInTheDocument();
  });

  describe('asking again', () => {
    const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
    beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));

    it('waits 65 seconds', async () => {
      const { sent } = backend();
      open();
      await askForCode();
      expect(
        screen.getByRole('button', { name: /^코드 다시 받기 \(6[45]초\)$/ }),
      ).toBeDisabled();

      await pass(60_000);
      expect(
        screen.getByRole('button', { name: /^코드 다시 받기 \([1-5]초\)$/ }),
      ).toBeDisabled();
      await pass(6_000);
      click('코드 다시 받기');

      await waitFor(() => expect(sent(REQUEST)).toHaveLength(2));
      expect(
        await screen.findByRole('button', { name: /6[45]초/ }),
      ).toBeDisabled();
    });

    it('announces every new code in the region already on the page', async () => {
      backend();
      open();
      await askForCode();
      const status = screen.getByRole('status');
      expect(screen.getByLabelText('코드')).toHaveAccessibleDescription(SENT);

      await pass(66_000);
      let answer = (_: Response) => {};
      vi.stubGlobal(
        'fetch',
        () => new Promise<Response>((resolve) => (answer = resolve)),
      );
      click('코드 다시 받기');
      await waitFor(() =>
        expect(status).toHaveTextContent('코드를 다시 요청하고 있습니다.'),
      );
      answer(new Response(null, { status: 202 }));
      await waitFor(() =>
        expect(status).toHaveTextContent(/코드를 다시 보냈습니다/),
      );
    });

    it.each([
      ['another code', '코드 다시 받기', '코드'],
      ['the way back', '이메일 다시 입력', '이메일'],
    ])('drops the error of a wrong code on %s', async (_, button, label) => {
      backend(() => Response.json({ error: 'invalid_code' }, { status: 400 }));
      open();
      await askForCode();
      changePassword('AB12CD34');
      await screen.findByRole('alert');

      await pass(66_000);
      click(button);
      await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    });

    it('drops the error of another address for one that has its code', async () => {
      backend();
      open();
      await askForCode();
      click('이메일 다시 입력');
      vi.stubGlobal('fetch', async () =>
        Response.json({ error: 'too_many_requests' }, { status: 429 }),
      );
      type('이메일', 'lee@example.com');
      click('코드 받기');
      await screen.findByRole('alert');

      await askForCode('kim@example.com');
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('drops the error of a failed request on the next step taken', async () => {
      const limited = () =>
        Response.json({ error: 'too_many_requests' }, { status: 429 });
      const answers = [new Response(null, { status: 202 }), limited()];
      vi.stubGlobal('fetch', async (path: string) =>
        path === CONFIRM
          ? Response.json({ error: 'invalid_code' }, { status: 400 })
          : (answers.shift() ?? limited()),
      );
      open();
      await askForCode();
      await pass(66_000);
      click('코드 다시 받기');
      expect(await screen.findByRole('alert')).toHaveTextContent(
        '요청이 너무 많습니다.',
      );
      changePassword('AB12CD34');
      await waitFor(() =>
        expect(screen.getByRole('alert')).toHaveTextContent(
          '코드가 올바르지 않거나 만료되었습니다.',
        ),
      );

      await pass(66_000);
      click('코드 다시 받기');
      await waitFor(() =>
        expect(screen.getByRole('alert')).toHaveTextContent(
          '요청이 너무 많습니다.',
        ),
      );
      click('이메일 다시 입력');
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('keeps the wait of an address, however it is typed', async () => {
      const { sent } = backend();
      open();
      await askForCode();
      await pass(30_000);

      click('이메일 다시 입력');
      expect(screen.getByLabelText('이메일')).toHaveFocus();
      await askForCode('Kim@example.com');
      expect(
        screen.getByRole('button', { name: /^코드 다시 받기 \(3\d초\)$/ }),
      ).toBeDisabled();
      expect(sent(REQUEST)).toHaveLength(1);

      click('이메일 다시 입력');
      await askForCode('lee@example.com');
      expect(sent(REQUEST)).toHaveLength(2);
    });
  });
});
