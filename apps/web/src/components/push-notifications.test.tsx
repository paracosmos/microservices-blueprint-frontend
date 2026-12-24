import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { render } from '../../test/intl';
import { SECTION, SettingsAccordion } from './settings-section';

import * as push from '@/lib/push';

import { PushNotifications } from './push-notifications';

vi.mock('@/lib/push', () => ({
  pushStatus: vi.fn(),
  enablePush: vi.fn(),
  disablePush: vi.fn(),
}));

function renderWith(status: push.PushStatus) {
  vi.mocked(push.pushStatus).mockResolvedValue(status);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SettingsAccordion initial={Object.values(SECTION)}>
        <PushNotifications vapidPublicKey="k" />
      </SettingsAccordion>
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
      await screen.findByText('이 브라우저는 푸시 알림을 받을 수 없습니다.'),
    ).toBeInTheDocument();
  });

  it('points to the browser settings when notifications are blocked', async () => {
    renderWith('blocked');
    expect(
      await screen.findByText(/알림이 차단되어 있습니다/),
    ).toBeInTheDocument();
  });

  it('turns notifications on with the key on a click', async () => {
    vi.mocked(push.enablePush).mockResolvedValue('granted');
    renderWith('off');
    fireEvent.click(await screen.findByRole('button', { name: '알림 켜기' }));
    expect(
      await screen.findByText('이 브라우저의 알림이 켜져 있습니다.'),
    ).toBeInTheDocument();
    expect(push.enablePush).toHaveBeenCalledWith('k');
    expect(screen.queryByRole('button', { name: /test/i })).toBeNull();
  });

  it('turns off when subscribed', async () => {
    renderWith('on');
    fireEvent.click(await screen.findByRole('button', { name: '알림 끄기' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      '이 브라우저의 알림이 꺼져 있습니다.',
    );
    expect(
      screen.getByRole('button', { name: '알림 켜기' }),
    ).toBeInTheDocument();
    expect(push.disablePush).toHaveBeenCalled();
  });

  it('keeps the state and says so when a call fails', async () => {
    vi.mocked(push.disablePush).mockRejectedValue(new Error('down'));
    renderWith('on');
    fireEvent.click(await screen.findByRole('button', { name: '알림 끄기' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      '문제가 발생했습니다',
    );
    expect(
      screen.getByRole('button', { name: '알림 끄기' }),
    ).toBeInTheDocument();
  });
});
