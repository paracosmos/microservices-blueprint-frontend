import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test/intl';
import { SECTION, SettingsAccordion } from './settings-section';

import { ConnectedAccounts } from './connected-accounts';

const providers = [
  { id: 'github', label: 'GitHub', linkPath: '/link/github' },
  { id: 'google', label: 'Google', linkPath: '/link/google' },
];

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    <SettingsAccordion initial={Object.values(SECTION)}>
      {children}
    </SettingsAccordion>
  </QueryClientProvider>
);

afterEach(() => vi.unstubAllGlobals());

describe('ConnectedAccounts', () => {
  it('offers to connect missing providers and disconnect linked ones', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json({ password: false, providers: ['github'] }),
    );
    render(<ConnectedAccounts providers={providers} linked="github" />, {
      wrapper,
    });
    expect(
      await screen.findByRole('button', { name: '연결 해제' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '연결' })).toHaveAttribute(
      'href',
      '/link/google',
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'GitHub 계정이 연결되었습니다',
    );
  });

  it('announces an email and password sign-in once it is linked', async () => {
    let password = false;
    vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
      if (path.endsWith('/identities/local') && init?.method === 'POST') {
        password = true;
        return new Response(null, { status: 204 });
      }
      return Response.json({ password, providers: ['github'] });
    });
    render(<ConnectedAccounts providers={providers} />, { wrapper });
    fireEvent.click(await screen.findByRole('button', { name: '연결' }));
    fireEvent.change(screen.getByLabelText('메일로 받은 코드'), {
      target: { value: 'ABCD2345' },
    });
    fireEvent.change(screen.getByLabelText('새 비밀번호'), {
      target: { value: 'a-long-enough-password' },
    });
    fireEvent.change(screen.getByLabelText('새 비밀번호 확인'), {
      target: { value: 'a-long-enough-password' },
    });
    fireEvent.click(screen.getByRole('button', { name: '연결' }));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        '이메일·비밀번호 로그인이 연결되었습니다.',
      ),
    );
    expect(
      screen.getByText('비밀번호와 연결된 계정으로 로그인할 수 있습니다.'),
    ).toBeInTheDocument();
  });

  it('explains why the last way to sign in stays', async () => {
    const fetch = vi.fn(async (_: string, init?: RequestInit) =>
      init?.method === 'DELETE'
        ? new Response(null, { status: 409 })
        : Response.json({ password: false, providers: ['github'] }),
    );
    vi.stubGlobal('fetch', fetch);
    render(<ConnectedAccounts providers={providers} />, { wrapper });
    fireEvent.click(await screen.findByRole('button', { name: '연결 해제' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: '연결 해제' }));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        '유일한 로그인 수단',
      ),
    );
    expect(fetch).toHaveBeenCalledWith(
      '/api/backend/api/v1/auth/identities/github',
      { method: 'DELETE' },
    );
  });

  it.each([
    ['taken', '다른 회원에게 이미 연결되어'],
    ['held', '비밀번호를 재설정한 직후에는'],
  ])('explains a link refused as %s', async (linkError, message) => {
    vi.stubGlobal('fetch', async () =>
      Response.json({ password: true, providers: [] }),
    );
    render(<ConnectedAccounts providers={providers} linkError={linkError} />, {
      wrapper,
    });
    expect(await screen.findByRole('status')).toHaveTextContent(message);
  });

  it('asks for a one-time code before disconnecting when two-step sign-in is on', async () => {
    const fetch = vi.fn(async (_: string, init?: RequestInit) =>
      init?.method === 'DELETE'
        ? new Response(null, { status: 204 })
        : Response.json({
            password: true,
            providers: ['github'],
            totpAvailable: true,
            totpEnabled: true,
          }),
    );
    vi.stubGlobal('fetch', fetch);
    render(<ConnectedAccounts providers={providers} />, { wrapper });
    fireEvent.click(await screen.findByRole('button', { name: '연결 해제' }));
    const dialog = await screen.findByRole('alertdialog');
    const confirm = within(dialog).getByRole('button', { name: '연결 해제' });
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('인증 코드'), {
      target: { value: '123456' },
    });
    fireEvent.click(confirm);
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        '/api/backend/api/v1/auth/identities/github',
        { method: 'DELETE', headers: { 'X-MFA-Code': '123456' } },
      ),
    );
  });

  it('only confirms, and points to the setup, when two-step sign-in is off', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json({
        password: true,
        providers: ['github'],
        totpAvailable: true,
        totpEnabled: false,
      }),
    );
    render(<ConnectedAccounts providers={providers} />, { wrapper });
    fireEvent.click(await screen.findByRole('button', { name: '연결 해제' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).queryByLabelText('인증 코드')).toBeNull();
    expect(
      within(dialog).getByRole('link', {
        name: '2단계 인증 설정하기',
      }),
    ).toHaveAttribute('href', '#two-step');
  });
});
