import { renderCommon as render } from '@blueprint/i18n/testing';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

const replace = vi.fn();
const refresh = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, refresh }) }));

const { SignOutButton } = await import('./sign-out-button');

describe('SignOutButton', () => {
  it('calls the BFF and returns to sign-in', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    render(
      <QueryClientProvider client={new QueryClient()}>
        <SignOutButton />
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: '로그아웃' }));

    expect(fetchMock).toHaveBeenCalledWith('/api/auth/signout', {
      method: 'POST',
    });
    expect(replace).toHaveBeenCalledWith('/signin');
    expect(refresh).toHaveBeenCalled();
  });

  it('stays busy after signing out so a second press sends nothing', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SignOutButton />
      </QueryClientProvider>,
    );
    const button = screen.getByRole('button', { name: '로그아웃' });

    fireEvent.click(button);
    fireEvent.click(button);
    await screen.findByRole('button', { name: '로그아웃', busy: true });
    fireEvent.click(button);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('says so when the sign-out fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(
      <QueryClientProvider client={new QueryClient()}>
        <SignOutButton />
      </QueryClientProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: '로그아웃' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '로그아웃하지 못했습니다.',
    );
  });
});
