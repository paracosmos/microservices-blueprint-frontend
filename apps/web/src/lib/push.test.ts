import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  applicationServerKey,
  disablePush,
  enablePush,
  pushStatus,
  sendTestPush,
} from './push';

const SUBSCRIPTIONS = '/api/backend/api/v1/users/me/push-subscriptions';
const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/abc';

function fakeBrowser(permission: NotificationPermission) {
  const subscription = {
    endpoint: ENDPOINT,
    toJSON: () => ({ endpoint: ENDPOINT, keys: { p256dh: 'p', auth: 'a' } }),
    unsubscribe: vi.fn().mockResolvedValue(true),
  };
  const pushManager = {
    subscribe: vi.fn().mockResolvedValue(subscription),
    getSubscription: vi.fn().mockResolvedValue(subscription),
  };
  const registration = { pushManager };
  vi.stubGlobal('Notification', {
    requestPermission: vi.fn().mockResolvedValue(permission),
  });
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      register: vi.fn().mockResolvedValue(registration),
      getRegistration: vi.fn().mockResolvedValue(registration),
      ready: Promise.resolve(registration),
    },
  });
  const fetchMock = vi
    .fn()
    .mockResolvedValue(new Response(null, { status: 201 }));
  vi.stubGlobal('fetch', fetchMock);
  return { pushManager, subscription, fetchMock };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('applicationServerKey', () => {
  it('decodes base64url without padding', () => {
    expect([...applicationServerKey('-_8')]).toEqual([0xfb, 0xff]);
  });
});

describe('enablePush', () => {
  it('subscribes with the VAPID key and hands the subscription to the backend', async () => {
    const { pushManager, fetchMock } = fakeBrowser('granted');
    await expect(enablePush('AQID')).resolves.toBe('granted');
    expect(pushManager.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: new Uint8Array([1, 2, 3]),
    });
    expect(fetchMock).toHaveBeenCalledWith(SUBSCRIPTIONS, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        endpoint: ENDPOINT,
        keys: { p256dh: 'p', auth: 'a' },
      }),
    });
  });

  it('stops when the permission is not granted', async () => {
    const { pushManager, fetchMock } = fakeBrowser('denied');
    await expect(enablePush('AQID')).resolves.toBe('denied');
    expect(pushManager.subscribe).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fails when the backend refuses the subscription', async () => {
    const { fetchMock } = fakeBrowser('granted');
    fetchMock.mockResolvedValue(new Response(null, { status: 400 }));
    await expect(enablePush('AQID')).rejects.toThrow('returned 400');
  });
});

describe('disablePush and sendTestPush', () => {
  it('removes the subscription at the backend, then in the browser', async () => {
    const { subscription, fetchMock } = fakeBrowser('granted');
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    await disablePush();
    expect(fetchMock).toHaveBeenCalledWith(
      `${SUBSCRIPTIONS}?endpoint=${encodeURIComponent(ENDPOINT)}`,
      { method: 'DELETE' },
    );
    expect(subscription.unsubscribe).toHaveBeenCalled();
  });

  it('asks the backend for a test push', async () => {
    const { fetchMock } = fakeBrowser('granted');
    fetchMock.mockResolvedValue(new Response(null, { status: 202 }));
    await sendTestPush();
    expect(fetchMock).toHaveBeenCalledWith(`${SUBSCRIPTIONS}/test`, {
      method: 'POST',
    });
  });
});

describe('pushStatus', () => {
  it('is on when the browser holds a subscription, blocked when denied', async () => {
    vi.stubGlobal('PushManager', class {});
    fakeBrowser('granted');
    vi.stubGlobal('Notification', { permission: 'granted' });
    await expect(pushStatus()).resolves.toBe('on');
    vi.stubGlobal('Notification', { permission: 'denied' });
    await expect(pushStatus()).resolves.toBe('blocked');
  });
});
