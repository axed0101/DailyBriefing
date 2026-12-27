/* MyLife · service worker: notifiche e copia offline.
   Prima sempre la rete, così l'app resta aggiornata; la copia salvata si usa solo senza rete
   (o se la rete non risponde entro ATTESA). I dati (/api/) non passano da qui: li tiene l'app
   sul telefono, con la coda delle modifiche. /briefing/ ha il suo service worker. */
const COPIA = 'mylife-copia-v1';
const ATTESA = 3000;
const CARATTERI = 'mylife-caratteri-v1';
let reteGiu = 0; // quando la rete non ha risposto: per 20 secondi si apre subito la copia, senza aspettare per ogni file
const PAGINE = ['/', '/tema.css', '/allenamento.css', '/regole.js', '/stagione.js', '/lavoro.js', '/icone.js', '/nuova.js', '/fumo.js', '/capire.js', '/bordo.js', '/percorso.js', '/comandi.js', '/chiedi.js', '/allenamento.js', '/parole.js', '/piano-allenamento.json', '/briefing/data/oggi.json', '/manifest.webmanifest?v=2', '/icons/favicon-32.png?v=2', '/icons/apple-touch-icon.png?v=2'];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('mylife-') && k !== COPIA && k !== CARATTERI) await caches.delete(k);
  await self.clients.claim();
})()));

// si salva solo una risposta buona: mai la pagina di accesso (arriva con un rinvio) né gli errori
const buona = r => r.ok && !r.redirected && r.type === 'basic';
async function salva(chiave, r) { try { await (await caches.open(COPIA)).put(chiave, r); } catch (x) {} }

async function primaLaRete(e, req, chiave) {
  const rete = fetch(req).then(r => { reteGiu = 0; if (buona(r)) e.waitUntil(salva(chiave, r.clone())); return r; });
  rete.catch(() => {});
  const copia = await (await caches.open(COPIA)).match(chiave);
  if (!copia) return rete;
  if (Date.now() - reteGiu < 20000) return copia;
  let t;
  const tardi = new Promise(ok => { t = setTimeout(() => { reteGiu = Date.now(); ok(copia); }, ATTESA); });
  try { return await Promise.race([rete, tardi]); } catch (x) { reteGiu = Date.now(); return copia; } finally { clearTimeout(t); }
}

// caratteri di Google: subito la copia, aggiornata in sottofondo
async function primaLaCopia(e, req) {
  const c = await caches.open(CARATTERI), copia = await c.match(req);
  const rete = fetch(req).then(r => { if (r.ok || r.type === 'opaque') e.waitUntil(c.put(req, r.clone()).catch(() => {})); return r; });
  if (!copia) return rete;
  rete.catch(() => {});
  return copia;
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') { e.respondWith(primaLaCopia(e, req)); return; }
  if (url.origin !== self.location.origin) return;
  const p = url.pathname;
  if (p === '/logout') { e.waitUntil(caches.delete(COPIA)); return; }
  if (p === '/') { e.respondWith(primaLaRete(e, req, '/')); return; }
  if (PAGINE.includes(p + url.search)) e.respondWith(primaLaRete(e, req, p + url.search));
});

// l'app, appena aperta con la rete, chiede di rinfrescare la copia
self.addEventListener('message', e => {
  if (e.data !== 'prepara') return;
  e.waitUntil(Promise.all(PAGINE.map(async u => {
    try { const r = await fetch(u, { cache: 'no-cache' }); if (buona(r)) await salva(u, r); } catch (x) {}
  })));
});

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
