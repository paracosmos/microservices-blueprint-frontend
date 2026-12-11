import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as push from '@/lib/push';

import { PushNotifications } from './push-notifications';

vi.mock('@/lib/push', () => ({
  pushStatus: vi.fn(),
  enablePush: vi.fn(),
  disablePush: vi.fn(),
  sendTestPush: vi.fn(),
}));

function renderWith(status: push.PushStatus) {
  vi.mocked(push.pushStatus).mockResolvedValue(status);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PushNotifications vapidPublicKey="k" />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('PushNotifications', () => {
  it('says so when the browser cannot receive pushes', async () => {
    renderWith('unsupported');
    expect(
      await screen.findByText(
        'This browser cannot receive push notifications.',
      ),
    ).toBeInTheDocument();
  });

  it('points to the browser settings when notifications are blocked', async () => {
    renderWith('blocked');
    expect(
      await screen.findByText(/Notifications are blocked/),
    ).toBeInTheDocument();
  });

  it('turns notifications on with the key on a click', async () => {
    vi.mocked(push.enablePush).mockResolvedValue('granted');
    renderWith('off');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Turn on notifications' }),
    );
    expect(
      await screen.findByRole('button', { name: 'Send a test' }),
    ).toBeInTheDocument();
    expect(push.enablePush).toHaveBeenCalledWith('k');
  });

  it('sends a test and turns off when subscribed', async () => {
    renderWith('on');
    fireEvent.click(await screen.findByRole('button', { name: 'Send a test' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Test notification sent.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Turn off' }));
    expect(
      await screen.findByRole('button', { name: 'Turn on notifications' }),
    ).toBeInTheDocument();
    expect(push.disablePush).toHaveBeenCalled();
  });

  it('keeps the state and says so when a call fails', async () => {
    vi.mocked(push.sendTestPush).mockRejectedValue(new Error('down'));
    renderWith('on');
    fireEvent.click(await screen.findByRole('button', { name: 'Send a test' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Something went wrong',
    );
    expect(
      screen.getByRole('button', { name: 'Turn off' }),
    ).toBeInTheDocument();
  });
});
