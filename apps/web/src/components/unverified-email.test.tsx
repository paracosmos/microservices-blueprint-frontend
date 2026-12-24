import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test/intl';
import { SECTION, SettingsAccordion } from './settings-section';

import { ConnectedAccounts } from './connected-accounts';

const MAIL = '/api/backend/api/v1/users/me/email-verification';

/** Opens the card of a member whose mail request gets the given answer. */
const open = (methods: object, mail?: Response) => {
  const state = { methods };
  const fetch = vi.fn(async (path: string, _?: RequestInit) =>
    path === MAIL && mail ? mail : Response.json(state.methods),
  );
  vi.stubGlobal('fetch', fetch);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SettingsAccordion initial={Object.values(SECTION)}>
        <ConnectedAccounts providers={[]} />
      </SettingsAccordion>
    </QueryClientProvider>,
  );
  return { state, fetch };
};

const unverified = { password: true, emailVerified: false, providers: [] };

const send = async () =>
  fireEvent.click(
    await screen.findByRole('button', { name: '인증 메일 보내기' }),
  );

afterEach(() => vi.unstubAllGlobals());

describe('UnverifiedEmail', () => {
  it.each([
    ['a verified email', { ...unverified, emailVerified: true }],
    ['a member without a password', { ...unverified, password: false }],
    ['a backend without verification', { password: true, providers: [] }],
  ])('is not shown for %s', async (_, methods) => {
    open(methods);
    await screen.findByText(/로그인(할 수 있습니다|합니다)\.$/);
    expect(screen.queryByText('이메일 미인증')).not.toBeInTheDocument();
  });

  it.each([
    ['202', new Response(null, { status: 202 }), '메일을 보냈습니다'],
    [
      'a wait of a minute',
      new Response(null, { status: 429, headers: { 'retry-after': '60' } }),
      '잠시 후 다시 시도해 주세요.',
    ],
    [
      'the limit of the day',
      new Response(null, { status: 429, headers: { 'retry-after': '3600' } }),
      '오늘 보낼 수 있는 횟수를 넘었습니다.',
    ],
    [
      'an outage',
      new Response(null, { status: 503 }),
      '지금은 메일을 보낼 수 없습니다.',
    ],
  ])('answers %s', async (_, mail, message) => {
    const { fetch } = open(unverified, mail);
    await send();
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(message),
    );
    expect(fetch).toHaveBeenCalledWith(MAIL, { method: 'POST' });
  });

  it('goes away when the email was verified meanwhile', async () => {
    const { state } = open(unverified, new Response(null, { status: 409 }));
    await screen.findByText('이메일 미인증');
    state.methods = { ...unverified, emailVerified: true };
    await send();
    await waitFor(() =>
      expect(screen.queryByText('이메일 미인증')).not.toBeInTheDocument(),
    );
  });
});
