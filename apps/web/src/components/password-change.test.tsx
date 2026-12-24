import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test/intl';
import { SECTION, SettingsAccordion } from './settings-section';

import { PasswordChange } from './password-change';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    <SettingsAccordion initial={Object.values(SECTION)}>
      {children}
    </SettingsAccordion>
  </QueryClientProvider>
);

const NEW = 'a-brand-new-passphrase';

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const methods = (more: object) =>
  Response.json({ password: true, providers: [], ...more });

afterEach(() => vi.unstubAllGlobals());

describe('PasswordChange', () => {
  it('stays hidden for an account without a password', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json({ password: false, providers: ['google'] }),
    );
    const { container } = render(<PasswordChange />, { wrapper });
    await waitFor(() =>
      expect(
        container.querySelector('[data-slot="accordion-item"]'),
      ).toBeNull(),
    );
  });

  it('sends a one-time code when two-step sign-in is on', async () => {
    const fetch = vi.fn(async (_: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? new Response(null, { status: 204 })
        : methods({ totpEnabled: true }),
    );
    vi.stubGlobal('fetch', fetch);
    render(<PasswordChange />, { wrapper });
    await screen.findByLabelText('현재 비밀번호');
    fill('현재 비밀번호', 'old-passphrase');
    fill('새 비밀번호', NEW);
    fill('새 비밀번호 확인', NEW);
    fill('인증 앱 코드', '654321');
    fireEvent.click(
      within(screen.getByRole('form', { name: '비밀번호 변경' })).getByRole(
        'button',
        { name: '비밀번호 변경' },
      ),
    );
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        '/api/backend/api/v1/auth/password',
        expect.objectContaining({
          headers: expect.objectContaining({ 'X-MFA-Code': '654321' }),
          body: JSON.stringify({
            currentPassword: 'old-passphrase',
            newPassword: NEW,
          }),
        }),
      ),
    );
    expect(
      await screen.findByText(/비밀번호를 바꿨습니다/),
    ).toBeInTheDocument();
  });

  it('tells a wrong current password apart from a wrong code', async () => {
    vi.stubGlobal('fetch', async (_: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? Response.json(
            { type: 'urn:blueprint:problem:wrong-password', status: 403 },
            { status: 403 },
          )
        : methods({}),
    );
    render(<PasswordChange />, { wrapper });
    await screen.findByLabelText('현재 비밀번호');
    fill('현재 비밀번호', 'wrong');
    fill('새 비밀번호', NEW);
    fill('새 비밀번호 확인', NEW);
    fireEvent.click(
      within(screen.getByRole('form', { name: '비밀번호 변경' })).getByRole(
        'button',
        { name: '비밀번호 변경' },
      ),
    );
    expect(
      await screen.findByText('현재 비밀번호가 틀렸습니다.'),
    ).toBeInTheDocument();
  });
});
