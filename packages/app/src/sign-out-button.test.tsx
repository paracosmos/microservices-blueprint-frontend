import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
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
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(fetchMock).toHaveBeenCalledWith('/api/auth/signout', {
      method: 'POST',
    });
    expect(replace).toHaveBeenCalledWith('/signin');
    expect(refresh).toHaveBeenCalled();
  });
});
