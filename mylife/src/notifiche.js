// MyLife · notifiche web (Web Push, RFC 8030 / 8291 / 8292) inviate dal Worker.
//
// - Le chiavi VAPID si creano da sole la prima volta e restano nel database (raccolta "segreti",
//   non leggibile dall'API generica). Nessun segreto nel repository.
// - L'iPhone si iscrive da Impostazioni › Notifiche: l'iscrizione finisce nella raccolta "iscrizioni".
// - Ogni 5 minuti (cron del Worker) si guarda cosa è in programma adesso: abitudini non fatte
//   né saltate, briefing non completato, scadenze, obiettivi personalizzati. Ogni voce si notifica
//   una volta sola (raccolta "notificati").
// Gli orari sono gli stessi dei promemoria: impostazioni/promemoria.orari (e .spenti).

import { daRicordare, adessoRoma } from './promemoria.js';

const enc = new TextEncoder();
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const concat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

async function leggi(db, col, id) { const r = await db.prepare('SELECT data FROM docs WHERE col = ? AND id = ?').bind(col, id).first(); return r ? JSON.parse(r.data) : null; }
async function scrivi(db, col, id, d) { await db.prepare('INSERT INTO docs (col, id, data, updated) VALUES (?, ?, ?, ?) ON CONFLICT(col, id) DO UPDATE SET data = excluded.data, updated = excluded.updated').bind(col, id, JSON.stringify(d), Date.now()).run(); }
async function togli(db, col, id) { await db.prepare('DELETE FROM docs WHERE col = ? AND id = ?').bind(col, id).run(); }
async function tutti(db, col) { const r = await db.prepare('SELECT id, data FROM docs WHERE col = ?').bind(col).all(); return r.results.map(x => [x.id, JSON.parse(x.data)]); }
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

/* ---------- chiavi VAPID ---------- */
async function chiaviVapid(db) {
  let v = await leggi(db, 'segreti', 'vapid');
  if (!v) {
    const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const pub = new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey));
    v = { pub: b64u(pub), jwk: await crypto.subtle.exportKey('jwk', k.privateKey), creata: Date.now() };
    await scrivi(db, 'segreti', 'vapid', v);
  }
  return v;
}

export async function jwtVapid(v, endpoint, sub) {
  const aud = new URL(endpoint).origin;
  const h = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const p = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub })));
  const key = await crypto.subtle.importKey('jwk', v.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(h + '.' + p));
  return h + '.' + p + '.' + b64u(sig);
}

/* ---------- cifratura del messaggio (aes128gcm, RFC 8291) ---------- */
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}
export async function cifra(sub, testo) {
  const uaPub = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const as = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const prkKey = await hmac(auth, ecdh);
  const ikm = await hmac(prkKey, concat(enc.encode('WebPush: info\0'), uaPub, asPub, new Uint8Array([1])));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const k = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, concat(enc.encode(testo), new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return concat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}

/* invia un messaggio a un'iscrizione; restituisce lo stato HTTP del servizio push */
async function invia(env, origin, sub, msg) {
  const v = await chiaviVapid(env.DB);
  const body = await cifra(sub, JSON.stringify(msg));
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream', 'Content-Encoding': 'aes128gcm', TTL: '3600', Urgency: 'normal',
      Authorization: `vapid t=${await jwtVapid(v, sub.endpoint, origin)}, k=${v.pub}`,
    },
    body,
  });
  return { stato: r.status, testo: r.ok ? '' : (await r.text()).slice(0, 200) };
}

/* invia a tutte le iscrizioni; toglie quelle scadute (404/410) */
async function inviaATutti(env, origin, msg) {
  const out = [];
  for (const [id, sub] of await tutti(env.DB, 'iscrizioni')) {
    try {
      const r = await invia(env, origin, sub, msg);
      if (r.stato === 404 || r.stato === 410) await togli(env.DB, 'iscrizioni', id);
      out.push(r);
    } catch (e) { out.push({ stato: 0, testo: String(e).slice(0, 200) }); }
  }
  return out;
}

const ORIGINE = env => env.ORIGINE || 'https://mylife.alessioderosas01.workers.dev';

/* pagina dell'app da aprire toccando la notifica */
function doveApre(id) {
  if (/\.briefing$/.test(id)) return '/briefing/';
  if (/\.yachtmaster$/.test(id)) return '/#/studio';
  if (/\.lettura$/.test(id)) return '/#/lettura';
  if (/\.allenamento$/.test(id)) return '/#/allenamento';
  if (/\.diario$/.test(id)) return '/#/diario';
  if (/^scad\./.test(id)) return '/#/lavoro';
  return '/#/obiettivi';
}

/* ---------- controllo programmato: cosa notificare adesso ---------- */
export async function controllaNotifiche(env) {
  // l'app per iPhone le programma da sola (src/avvisi.js): se è in uso, quelle web tacciono
  const nativa = await leggi(env.DB, 'segreti', 'nativa');
  if (nativa && Date.now() - nativa.t < 4 * 864e5) return { inviate: 0 };
  const iscr = await tutti(env.DB, 'iscrizioni');
  if (!iscr.length) return { inviate: 0 };
  const now = adessoRoma(0, env.FUSO), da = adessoRoma(-30, env.FUSO); // finestra di 30 minuti: niente raffiche se il controllo salta un giro
  const voci = await daRicordare(env, new URL(ORIGINE(env)), now.iso, false);
  const gia = new Set((await tutti(env.DB, 'notificati')).map(([id]) => id));
  let n = 0;
  for (const v of voci) {
    const quando = `${v.data} ${v.ora}`;
    if (gia.has(v.id) || quando > `${now.iso} ${now.hm}` || quando < `${da.iso} ${da.hm}`) continue;
    await scrivi(env.DB, 'notificati', v.id, { t: Date.now(), data: now.iso });
    await inviaATutti(env, ORIGINE(env), { titolo: v.titolo, testo: v.testo || testoDi(v.id), url: v.url || doveApre(v.id), tag: v.id });
    n++;
  }
  // pulizia: notificati più vecchi di 3 giorni
  const vecchi = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
  await env.DB.prepare("DELETE FROM docs WHERE col = 'notificati' AND json_extract(data, '$.data') < ?").bind(vecchi).run();
  return { inviate: n };
}
function testoDi(id) {
  if (/\.briefing$/.test(id)) return 'Il briefing di oggi ti aspetta.';
  if (/\.yachtmaster$/.test(id)) return 'Avvia un Pomodoro e studia.';
  if (/\.lettura$/.test(id)) return 'Un po\' di pagine prima di dormire?';
  if (/\.allenamento$/.test(id)) return 'È ora di allenarsi.';
  if (/\.diario$/.test(id)) return 'Due minuti per chiudere la giornata.';
  if (/^scad\./.test(id)) return 'Scadenza della partita IVA in arrivo.';
  return 'Obiettivo di oggi da completare.';
}

/* ---------- API per l'app (con il cookie) ---------- */
export async function apiNotifiche(req, env, url, azione) {
  const db = env.DB;
  if (azione === 'chiave' && req.method === 'GET') return json({ chiave: (await chiaviVapid(db)).pub });
  if (azione === 'iscrivi' && req.method === 'POST') {
    const sub = await req.json().catch(() => null);
    if (!sub || !sub.endpoint || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) return json({ errore: 'iscrizione non valida' }, 400);
    const id = b64u(await crypto.subtle.digest('SHA-256', enc.encode(sub.endpoint))).slice(0, 32);
    await scrivi(db, 'iscrizioni', id, { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }, creata: Date.now(), ua: (req.headers.get('User-Agent') || '').slice(0, 120) });
    return json({ ok: true, id });
  }
  if (azione === 'disiscrivi' && req.method === 'POST') {
    const sub = await req.json().catch(() => ({}));
    if (sub && sub.endpoint) await togli(db, 'iscrizioni', b64u(await crypto.subtle.digest('SHA-256', enc.encode(sub.endpoint))).slice(0, 32));
    return json({ ok: true });
  }
  if (azione === 'stato' && req.method === 'GET') return json({ iscrizioni: (await tutti(db, 'iscrizioni')).length });
  if (azione === 'prova' && req.method === 'POST') {
    const r = await inviaATutti(env, url.origin, { titolo: '🔔 MyLife', testo: 'Le notifiche funzionano.', url: '/', tag: 'prova' });
    return json({ inviate: r.length, risultati: r });
  }
  return json({ errore: 'percorso sconosciuto' }, 404);
}
