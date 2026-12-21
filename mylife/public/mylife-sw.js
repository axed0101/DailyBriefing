/* MyLife · service worker solo per le notifiche (nessuna cache: l'app resta sempre aggiornata) */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch (x) { m = { titolo: 'MyLife', testo: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(m.titolo || 'MyLife', {
    body: m.testo || '',
    tag: m.tag || undefined,
    icon: '/icons/icon-192.png?v=2',
    badge: '/icons/icon-192.png?v=2',
    data: { url: m.url || '/' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil((async () => {
    const tutti = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of tutti) {
      if (new URL(c.url).origin === self.location.origin) {
        // l'app è già aperta: la porto in primo piano e le dico quale pagina mostrare
        try { await c.focus(); } catch (x) {}
        c.postMessage({ tipo: 'apri', url });
        return;
      }
    }
    await self.clients.openWindow(url);
  })());
});
