import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test/intl';
import { SECTION, SettingsAccordion } from './settings-section';

import { TwoStep } from './two-step';

vi.mock('qrcode', () => ({
  toDataURL: async () => 'data:image/png;base64,AAAA',
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    <SettingsAccordion initial={Object.values(SECTION)}>
      {children}
    </SettingsAccordion>
  </QueryClientProvider>
);

const methods = (totpEnabled: boolean, totpAvailable = true) =>
  Response.json({
    password: true,
    providers: [],
    totpAvailable,
    totpEnabled,
    recoveryCodesLeft: totpEnabled ? 10 : 0,
  });

const FIRST_CODE = '0000-1111-2222-3333-4444-5555';
const SECOND_CODE = 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01';
const CODES = [FIRST_CODE, SECOND_CODE];

afterEach(() => vi.unstubAllGlobals());

describe('TwoStep', () => {
  it('stays hidden while the backend does not offer it', async () => {
    const fetch = vi.fn(async () => methods(false, false));
    vi.stubGlobal('fetch', fetch);
    const { container } = render(<TwoStep />, { wrapper });
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(container.querySelector('[data-slot="accordion-item"]')).toBeNull();
  });

  it('sets up with a QR code, turns on with the first code and shows the recovery codes once', async () => {
    let enabled = false;
    const fetch = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/totp/setup')) {
        return Response.json({
          secret: 'JBSWY3DPEHPK3PXP',
          otpauthUri: 'otpauth://totp/Blueprint?secret=JBSWY3DPEHPK3PXP',
          expiresIn: 600,
        });
      }
      if (url.endsWith('/totp/activate')) {
        expect(init?.body).toBe(JSON.stringify({ code: '123456' }));
        enabled = true;
        return Response.json({ recoveryCodes: CODES });
      }
      return methods(enabled);
    });
    vi.stubGlobal('fetch', fetch);
    render(<TwoStep />, { wrapper });

    fireEvent.click(await screen.findByRole('button', { name: '설정' }));
    expect(
      await screen.findByAltText('인증 앱 등록용 QR 코드'),
    ).toHaveAttribute('src', 'data:image/png;base64,AAAA');
    expect(screen.getByText('JBSWY3DPEHPK3PXP')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('인증 코드'), {
      target: { value: '12a3456' },
    });
    fireEvent.click(screen.getByRole('button', { name: '사용' }));

    expect(await screen.findByText(FIRST_CODE)).toBeInTheDocument();
    expect(screen.getByText(SECOND_CODE)).toBeInTheDocument();
    expect(screen.getByText('남은 복구 코드: 10개')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '보관했습니다' }));
    expect(screen.queryByText(FIRST_CODE)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '해제' })).toBeInTheDocument();
  });

  it.each([
    [423, '비밀번호를 재설정한 직후에는'],
    [503, '설정을 시작하지 못했습니다.'],
  ])('explains a setup refused with %i', async (status, message) => {
    vi.stubGlobal('fetch', async (url: string) =>
      url.endsWith('/totp/setup')
        ? new Response(null, { status })
        : methods(false),
    );
    render(<TwoStep />, { wrapper });
    fireEvent.click(await screen.findByRole('button', { name: '설정' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it.each([
    [403, '틀렸거나 이미 사용되었습니다'],
    [423, '비밀번호를 재설정한 직후에는'],
  ])('explains a first code refused with %i', async (status, message) => {
    vi.stubGlobal('fetch', async (url: string) => {
      if (url.endsWith('/totp/setup')) {
        return Response.json({
          secret: 'S',
          otpauthUri: 'otpauth://totp/x',
          expiresIn: 600,
        });
      }
      if (url.endsWith('/totp/activate')) {
        return new Response(null, { status });
      }
      return methods(false);
    });
    render(<TwoStep />, { wrapper });
    fireEvent.click(await screen.findByRole('button', { name: '설정' }));
    fireEvent.change(await screen.findByLabelText('인증 코드'), {
      target: { value: '000000' },
    });
    fireEvent.click(screen.getByRole('button', { name: '사용' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });

  it('turns off only with a fresh code', async () => {
    const fetch = vi.fn(async (_: string, init?: RequestInit) =>
      init?.method === 'DELETE'
        ? new Response(null, { status: 204 })
        : methods(true),
    );
    vi.stubGlobal('fetch', fetch);
    render(<TwoStep />, { wrapper });
    fireEvent.click(await screen.findByRole('button', { name: '해제' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.change(within(dialog).getByLabelText('인증 코드'), {
      target: { value: '654321' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: '해제' }));
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith('/api/backend/api/v1/auth/mfa/totp', {
        method: 'DELETE',
        headers: { 'X-MFA-Code': '654321' },
      }),
    );
  });

  it('turns off with a recovery code in place of the app code', async () => {
    const fetch = vi.fn(async (_: string, init?: RequestInit) =>
      init?.method === 'DELETE'
        ? new Response(null, { status: 204 })
        : methods(true),
    );
    vi.stubGlobal('fetch', fetch);
    render(<TwoStep />, { wrapper });
    fireEvent.click(await screen.findByRole('button', { name: '해제' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.change(within(dialog).getByLabelText('인증 코드'), {
      target: { value: 'abcd-efgh-jkmn-pqrs-tvwx-yz01' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: '해제' }));
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith('/api/backend/api/v1/auth/mfa/totp', {
        method: 'DELETE',
        headers: { 'X-MFA-Code': 'ABCD-EFGH-JKMN-PQRS-TVWX-YZ01' },
      }),
    );
  });

  it('makes new recovery codes with a fresh code and shows them', async () => {
    const fetch = vi.fn(async (url: string) =>
      url.endsWith('/mfa/recovery-codes')
        ? Response.json({ recoveryCodes: CODES })
        : methods(true),
    );
    vi.stubGlobal('fetch', fetch);
    render(<TwoStep />, { wrapper });
    fireEvent.click(
      await screen.findByRole('button', { name: '복구 코드 새로 만들기' }),
    );
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.change(within(dialog).getByLabelText('인증 코드'), {
      target: { value: '654321' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: '새로 만들기' }),
    );

    expect(await screen.findByText(SECOND_CODE)).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(
      '/api/backend/api/v1/auth/mfa/recovery-codes',
      { method: 'POST', headers: { 'X-MFA-Code': '654321' } },
    );
  });
});
