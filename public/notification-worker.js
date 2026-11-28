/* global clients */
function sameOriginUrl(path) {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) return null;
  const url = new URL(path, self.location.origin);
  return url.origin === self.location.origin ? url.href : null;
}

self.addEventListener('push', (event) => {
  let payload;
  try {
    payload = event.data?.json();
  } catch {
    return;
  }

  if (typeof payload?.title !== 'string' || typeof payload.body !== 'string') return;

  event.waitUntil(self.registration.showNotification(payload.title, {
    body: payload.body,
    data: { url: sameOriginUrl(payload.targetPath) ?? sameOriginUrl('/notifications') },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url;
  if (typeof url !== 'string' || !url.startsWith(self.location.origin + '/')) return;

  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find((client) => client.url === url);
    if (existing) return existing.focus();
    return clients.openWindow(url);
  })());
});
