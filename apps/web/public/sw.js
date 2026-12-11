// Service worker for Web Push (W3C Push API): shows the backend's notices and
// opens their page on click. Payload: {"title","body","url"?}, url a path on
// this origin.

const FALLBACK_TITLE = 'Blueprint';

/** Only a path on this origin is opened, never another site. */
function samePath(url) {
  if (typeof url !== 'string' || !url.startsWith('/') || url.startsWith('//')) {
    return '/';
  }
  return url;
}

self.addEventListener('push', (event) => {
  let notice;
  try {
    notice = event.data ? event.data.json() : {};
  } catch {
    notice = { body: event.data ? event.data.text() : '' };
  }
  const title =
    typeof notice.title === 'string' && notice.title
      ? notice.title
      : FALLBACK_TITLE;
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof notice.body === 'string' ? notice.body : '',
      data: { url: samePath(notice.url) },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(
    samePath(event.notification.data?.url),
    self.location.origin,
  ).href;
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windows) => {
        const open = windows.find((client) => client.url === target);
        return open ? open.focus() : self.clients.openWindow(target);
      }),
  );
});
