import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test/intl';
import { LocalSignIn } from './local-sign-in';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
  </QueryClientProvider>
);

const PASSWORD = 'a-long-enough-password';

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

afterEach(() => vi.unstubAllGlobals());

describe('LocalSignIn', () => {
  it('mails a code, then links with the code, the password and a one-time code', async () => {
    const fetch = vi.fn(async (path: string) =>
      path.endsWith('/code')
        ? new Response(null, { status: 202 })
        : new Response(null, { status: 204 }),
    );
    vi.stubGlobal('fetch', fetch);
    const onLinked = vi.fn();
    render(<LocalSignIn needsCode onLinked={onLinked} />, { wrapper });

    fireEvent.click(screen.getByRole('button', { name: '연결' }));
    fireEvent.click(screen.getByRole('button', { name: '코드 받기' }));
    expect(
      await screen.findByText(/계정 이메일로 코드를 보냈습니다/),
    ).toBeInTheDocument();
    fill('메일로 받은 코드', 'abcd-2345');
    fill('새 비밀번호', PASSWORD);
    fill('새 비밀번호 확인', PASSWORD);
    fill('인증 앱 코드', '123456');
    fireEvent.click(screen.getByRole('button', { name: '연결' }));

    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith(
        '/api/backend/api/v1/auth/identities/local',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({ 'X-MFA-Code': '123456' }),
          body: JSON.stringify({ code: 'ABCD2345', password: PASSWORD }),
        }),
      ),
    );
    await waitFor(() => expect(onLinked).toHaveBeenCalledOnce());
  });

  it('moves focus into the form and back to the button', async () => {
    render(<LocalSignIn needsCode={false} />, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: '연결' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '코드 받기' })).toHaveFocus(),
    );
    fireEvent.click(screen.getByRole('button', { name: '취소' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '연결' })).toHaveFocus(),
    );
  });

  it('checks the one-time code before sending it', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    render(<LocalSignIn needsCode />, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: '연결' }));
    fill('메일로 받은 코드', 'ABCD2345');
    fill('새 비밀번호', PASSWORD);
    fill('새 비밀번호 확인', PASSWORD);
    fill('인증 앱 코드', '12');
    fireEvent.click(screen.getByRole('button', { name: '연결' }));
    expect(
      await screen.findByText(
        '인증 앱의 6자리 코드나 복구 코드를 입력해 주세요.',
      ),
    ).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('asks for the one-time code the backend wants', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json(
        { type: 'urn:blueprint:problem:mfa-code-required', status: 403 },
        { status: 403 },
      ),
    );
    render(<LocalSignIn needsCode={false} />, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: '연결' }));
    fill('메일로 받은 코드', 'ABCD2345');
    fill('새 비밀번호', PASSWORD);
    fill('새 비밀번호 확인', PASSWORD);
    fireEvent.click(screen.getByRole('button', { name: '연결' }));
    expect(
      await screen.findByText(
        '인증 앱의 6자리 코드나 복구 코드를 입력해 주세요.',
      ),
    ).toBeInTheDocument();
  });

  it('says to wait when a code was just sent', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 429 }));
    render(<LocalSignIn needsCode={false} />, { wrapper });
    fireEvent.click(screen.getByRole('button', { name: '연결' }));
    fireEvent.click(screen.getByRole('button', { name: '코드 받기' }));
    expect(
      await screen.findByText(/1분 뒤에 다시 요청해 주세요/),
    ).toBeInTheDocument();
  });
});
