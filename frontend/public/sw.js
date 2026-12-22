// Service Worker：Android Chrome 不支援 new Notification()，必須經由 registration.showNotification 跳系統通知。
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const target = windows.find((client) => client && typeof client.focus === 'function');
      if (target) return target.focus();
      return self.clients.openWindow('/customer');
    }),
  );
});
