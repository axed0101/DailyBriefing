/* Lettura offline del briefing.
   - Pagina, manifest, icone e dati: prima la rete, poi la copia salvata
     (così online vedi sempre il briefing nuovo, offline l'ultimo scaricato).
   - Foto (img/): ogni volta che arriva un nuovo oggi.json le salva tutte,
     e cancella quelle dei giorni precedenti.
   - Font di Google: copia salvata, aggiornata in background. */
const VERSION = 'v1';
const SHELL = 'briefing-shell-' + VERSION;
const IMGS = 'briefing-img-' + VERSION;
const FONTS = 'briefing-fonts-' + VERSION;
const SHELL_FILES = [
  './', 'index.html', 'manifest.webmanifest?v=3',
  'icons/icon-192.png?v=3', 'icons/icon-512.png?v=3', 'icons/icon.svg?v=3',
  'icons/apple-touch-icon.png?v=3', 'icons/favicon-32.png?v=3',
  'data/oggi.json'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await Promise.all(SHELL_FILES.map(u => c.add(new Request(u, {cache: 'reload'})).catch(() => {})));
    const r = await c.match('data/oggi.json');
    if (r) await cacheImages(await r.json());
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keep = [SHELL, IMGS, FONTS];
    for (const k of await caches.keys()) if (!keep.includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

function imagePaths(data) {
  const out = new Set();
  (function walk(v) {
    if (typeof v === 'string') { if (v.startsWith('img/')) out.add(v); }
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  })(data);
  return [...out];
}

async function cacheImages(data) {
  const wanted = imagePaths(data).map(p => new URL(p, self.registration.scope).href);
  const c = await caches.open(IMGS);
  const have = new Set((await c.keys()).map(r => r.url));
  await Promise.all(wanted.filter(u => !have.has(u)).map(u => c.add(u).catch(() => {})));
  const keep = new Set(wanted);
  if (keep.size) for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r);
}

async function networkFirst(req, cacheName, key) {
  const c = await caches.open(cacheName);
  try {
    const res = req.mode === 'navigate' ? await fetch(req) : await fetch(req, {cache: 'no-store'});
    if (res.ok) {
      await c.put(key || req, res.clone());
      if (key === 'data/oggi.json') res.clone().json().then(cacheImages).catch(() => {});
    }
    return res;
  } catch (err) {
    const hit = await c.match(key || req, {ignoreSearch: !key});
    if (hit) return hit;
    if (req.mode === 'navigate') {
      const page = await c.match('index.html') || await c.match('./');
      if (page) return page;
    }
    throw err;
  }
}

async function cacheFirst(req, cacheName) {
  const c = await caches.open(cacheName);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') await c.put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req, cacheName) {
  const c = await caches.open(cacheName);
  const hit = await c.match(req);
  const update = fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') c.put(req, res.clone());
    return res;
  }).catch(() => hit);
  return hit || update;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    const path = url.pathname.slice(new URL(self.registration.scope).pathname.length);
    if (path === 'sw.js') return;
    if (path.startsWith('img/')) { e.respondWith(cacheFirst(req, IMGS)); return; }
    if (path === 'data/oggi.json') { e.respondWith(networkFirst(req, SHELL, 'data/oggi.json')); return; }
    e.respondWith(networkFirst(req, SHELL));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(staleWhileRevalidate(req, FONTS));
  }
});
