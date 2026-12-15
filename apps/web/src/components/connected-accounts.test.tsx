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

import { ConnectedAccounts } from './connected-accounts';

const providers = [
  { id: 'github', label: 'GitHub', linkPath: '/link/github' },
  { id: 'google', label: 'Google', linkPath: '/link/google' },
];

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider
    client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
  >
    {children}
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
      await screen.findByRole('button', { name: 'Disconnect' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Connect' })).toHaveAttribute(
      'href',
      '/link/google',
    );
    expect(screen.getByRole('status')).toHaveTextContent('GitHub is connected');
  });

  it('explains why the last way to sign in stays', async () => {
    const fetch = vi.fn(async (_: string, init?: RequestInit) =>
      init?.method === 'DELETE'
        ? new Response(null, { status: 409 })
        : Response.json({ password: false, providers: ['github'] }),
    );
    vi.stubGlobal('fetch', fetch);
    render(<ConnectedAccounts providers={providers} />, { wrapper });
    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Disconnect' }));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'only way to sign in',
      ),
    );
    expect(fetch).toHaveBeenCalledWith(
      '/api/backend/api/v1/auth/identities/github',
      { method: 'DELETE' },
    );
  });

  it('reports a provider account that belongs to someone else', async () => {
    vi.stubGlobal('fetch', async () =>
      Response.json({ password: true, providers: [] }),
    );
    render(<ConnectedAccounts providers={providers} linkError="taken" />, {
      wrapper,
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'already connected to another member',
    );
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
    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));
    const dialog = await screen.findByRole('alertdialog');
    const confirm = within(dialog).getByRole('button', { name: 'Disconnect' });
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('Code'), {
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
    fireEvent.click(await screen.findByRole('button', { name: 'Disconnect' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).queryByLabelText('Code')).toBeNull();
    expect(
      within(dialog).getByRole('link', {
        name: 'Set up two-step verification',
      }),
    ).toHaveAttribute('href', '#two-step');
  });
});
