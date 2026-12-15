import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { TwoStep } from './two-step';

vi.mock('qrcode', () => ({
  toDataURL: async () => 'data:image/png;base64,AAAA',
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

const methods = (totpEnabled: boolean, totpAvailable = true) =>
  Response.json({ password: true, providers: [], totpAvailable, totpEnabled });

afterEach(() => vi.unstubAllGlobals());

describe('TwoStep', () => {
  it('stays hidden while the backend does not offer it', async () => {
    const fetch = vi.fn(async () => methods(false, false));
    vi.stubGlobal('fetch', fetch);
    const { container } = render(<TwoStep />, { wrapper });
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it('sets up with a QR code and turns on with the first code', async () => {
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
        return new Response(null, { status: 204 });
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

    expect(
      await screen.findByRole('button', { name: '해제' }),
    ).toBeInTheDocument();
  });

  it('reports a wrong first code', async () => {
    vi.stubGlobal('fetch', async (url: string) => {
      if (url.endsWith('/totp/setup')) {
        return Response.json({
          secret: 'S',
          otpauthUri: 'otpauth://totp/x',
          expiresIn: 600,
        });
      }
      if (url.endsWith('/totp/activate')) {
        return new Response(null, { status: 403 });
      }
      return methods(false);
    });
    render(<TwoStep />, { wrapper });
    fireEvent.click(await screen.findByRole('button', { name: '설정' }));
    fireEvent.change(await screen.findByLabelText('인증 코드'), {
      target: { value: '000000' },
    });
    fireEvent.click(screen.getByRole('button', { name: '사용' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '틀렸거나 이미 사용되었습니다',
    );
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
});
