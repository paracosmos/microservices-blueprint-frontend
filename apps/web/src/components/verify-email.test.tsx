import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test/intl';
import { VerifyEmail } from './verify-email';

const CONFIRM = '/api/backend/api/v1/users/me/email-verification/confirm';

const open = (signedIn: boolean) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <VerifyEmail signedIn={signedIn} />
    </QueryClientProvider>,
  );

const answer = (status: number) => {
  const fetch = vi.fn(async () => new Response(null, { status }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
};

const press = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name }));

beforeEach(() => {
  sessionStorage.clear();
  window.history.replaceState(null, '', '/verify-email#token=abc');
});
afterEach(() => vi.unstubAllGlobals());

describe('VerifyEmail', () => {
  it('takes the token out of the address and sends nothing by itself', async () => {
    const fetch = answer(204);
    open(true);
    expect(
      await screen.findByRole('button', { name: '인증하기' }),
    ).toBeEnabled();
    expect(window.location.href).not.toContain('abc');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('confirms on a press and forgets the token', async () => {
    const fetch = answer(204);
    open(true);
    await press('인증하기');
    const done = await screen.findByRole('status');
    expect(done).toHaveTextContent('이메일이 인증되었습니다.');
    expect(done).toHaveFocus();
    expect(fetch).toHaveBeenCalledWith(
      CONFIRM,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ token: 'abc' }),
      }),
    );
    expect(sessionStorage).toHaveLength(0);
  });

  it('keeps the token while a visitor signs in', async () => {
    const { unmount } = open(false);
    expect(await screen.findByRole('status')).toHaveTextContent(
      '아직 인증되지 않았습니다.',
    );
    expect(
      await screen.findByRole('link', { name: '로그인하고 인증하기' }),
    ).toHaveAttribute('href', '/signin?next=%2Fverify-email');
    unmount();
    const fetch = answer(204);
    open(true);
    await press('인증하기');
    expect(await screen.findByRole('status')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('points to the account when the link is refused', async () => {
    answer(400);
    open(true);
    await press('인증하기');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '링크가 만료되었거나',
    );
    expect(
      screen.getByRole('link', { name: '내 계정으로 가기' }),
    ).toHaveAttribute('href', '/me');
    expect(sessionStorage).toHaveLength(0);
  });

  it('asks to sign in again when the session ended', async () => {
    answer(401);
    open(true);
    await press('인증하기');
    expect(
      await screen.findByRole('link', { name: '로그인하고 인증하기' }),
    ).toBeInTheDocument();
    expect(sessionStorage).toHaveLength(1);
  });

  it('offers another try when the backend is unavailable', async () => {
    answer(503);
    open(true);
    await press('인증하기');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '지금은 인증할 수 없습니다.',
    );
    answer(204);
    await press('다시 시도');
    expect(await screen.findByRole('status')).toHaveTextContent(
      '이메일이 인증되었습니다.',
    );
  });

  it('explains a page opened without a link', async () => {
    window.history.replaceState(null, '', '/verify-email');
    open(true);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '링크가 만료되었거나',
    );
  });

  it('keeps a link that was opened while an older one was checked', async () => {
    let refuse: (response: Response) => void = () => undefined;
    vi.stubGlobal(
      'fetch',
      () => new Promise<Response>((resolve) => (refuse = resolve)),
    );
    open(true);
    await press('인증하기');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '인증하기' })).toHaveAttribute(
        'aria-busy',
        'true',
      ),
    );
    window.location.hash = '#token=def';
    await waitFor(() => expect(window.location.hash).toBe(''));
    refuse(new Response(null, { status: 400 }));
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: '인증하기' }),
      ).not.toHaveAttribute('aria-busy'),
    );
    expect(sessionStorage.getItem('email-verification-token')).toBe('def');
  });

  it('starts over when another link is opened in the same tab', async () => {
    answer(400);
    open(true);
    await press('인증하기');
    await screen.findByRole('alert');
    window.location.hash = '#token=def';
    expect(
      await screen.findByRole('button', { name: '인증하기' }),
    ).toBeEnabled();
    expect(sessionStorage.getItem('email-verification-token')).toBe('def');
  });
});
