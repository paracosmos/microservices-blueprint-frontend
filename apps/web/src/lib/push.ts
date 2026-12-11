/** Web Push (W3C Push API) for the signed-in member, through the BFF. */

export const SERVICE_WORKER_PATH = '/sw.js';
const SUBSCRIPTIONS = '/api/backend/api/v1/users/me/push-subscriptions';

/** The browser can receive pushes: service workers, the Push API and notifications. */
export const isPushSupported = (): boolean =>
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

/** Decodes the base64url VAPID public key (RFC 8292) into the bytes subscribe() takes. */
export function applicationServerKey(
  base64url: string,
): Uint8Array<ArrayBuffer> {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

async function expectOk(response: Response, what: string) {
  if (!response.ok) {
    throw new Error(`${what} returned ${response.status}`);
  }
}

/** The subscription of this browser, if it has one. */
export async function currentSubscription(): Promise<PushSubscription | null> {
  const registration =
    await navigator.serviceWorker.getRegistration(SERVICE_WORKER_PATH);
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Hands the browser's subscription to the backend; subscribing again is idempotent. */
async function saveSubscription(subscription: PushSubscription) {
  await expectOk(
    await fetch(SUBSCRIPTIONS, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(subscription.toJSON()),
    }),
    `POST ${SUBSCRIPTIONS}`,
  );
}

/**
 * Asks for permission (call it from a user action), subscribes this browser
 * and hands the subscription to the backend. Answers the permission when it is
 * not granted. When the backend refuses, the browser subscription is removed
 * too, so the two never disagree.
 */
export async function enablePush(
  vapidPublicKey: string,
): Promise<NotificationPermission> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return permission;
  }
  const registration =
    await navigator.serviceWorker.register(SERVICE_WORKER_PATH);
  await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: applicationServerKey(vapidPublicKey),
  });
  try {
    await saveSubscription(subscription);
  } catch (error) {
    await subscription.unsubscribe();
    throw error;
  }
  return permission;
}

/** Removes the subscription at the backend, then in the browser. */
export async function disablePush(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) {
    return;
  }
  const query = new URLSearchParams({ endpoint: subscription.endpoint });
  await expectOk(
    await fetch(`${SUBSCRIPTIONS}?${query}`, { method: 'DELETE' }),
    `DELETE ${SUBSCRIPTIONS}`,
  );
  await subscription.unsubscribe();
}

/** Asks the backend to push a test notice to this member's browsers. */
export async function sendTestPush(): Promise<void> {
  await expectOk(
    await fetch(`${SUBSCRIPTIONS}/test`, { method: 'POST' }),
    `POST ${SUBSCRIPTIONS}/test`,
  );
}

export type PushStatus = 'unsupported' | 'blocked' | 'off' | 'on';

/**
 * Whether this browser can get pushes and already does. A subscription the
 * browser holds is handed to the backend again, so a save that failed earlier,
 * or another member signed in on this browser, is set right; it counts as on
 * only when the backend takes it.
 */
export async function pushStatus(): Promise<PushStatus> {
  if (!isPushSupported()) {
    return 'unsupported';
  }
  if (Notification.permission === 'denied') {
    return 'blocked';
  }
  const subscription = await currentSubscription();
  if (!subscription) {
    return 'off';
  }
  try {
    await saveSubscription(subscription);
    return 'on';
  } catch {
    return 'off';
  }
}
