// MyLife: Worker Cloudflare che protegge con una password tutto il sito
// (app MyLife + briefing) e salva i dati dell'app nel database D1.
//
// Segreti (impostati da GitHub Actions, mai nel repository):
//   PASSWORD  la password di accesso (dal secret GitHub SITE_PASSWORD)

import { apiFumo } from './fumo.js';
import { consegna, chiaveConsegna } from './consegna.js';
import { apiNovita } from './novita.js';
import { pianoAvvisi, spunta } from './avvisi.js';
import { apiChiedi } from './chiedi.js';
import { fusoBuono, ritocca, leggi, promemoriaPubblico, nuovaChiave, rimanda, riepilogoWidget } from './promemoria.js';
import { apiNotifiche, controllaNotifiche } from './notifiche.js';
import { apiCopie, copiaNotturna } from './copie.js';

const COOKIE = 'mylife';
const ANNO = 400 * 24 * 3600; // il massimo che i browser accettano per un cookie
const COL_OK = /^[a-z_]{1,32}$/;
const ID_OK = /^[A-Za-z0-9_.:-]{1,64}$/;
const MAX_BODY = 256 * 1024;

const enc = new TextEncoder();

async function hmac(chiave, testo) {
  const k = await crypto.subtle.importKey('raw', enc.encode(chiave), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const firma = await crypto.subtle.sign('HMAC', k, enc.encode(testo));
  return btoa(String.fromCharCode(...new Uint8Array(firma))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// confronto a tempo costante tra due stringhe (passando per un HMAC, così hanno la stessa lunghezza)
async function uguali(a, b) {
  const [x, y] = await Promise.all([hmac('cmp', a), hmac('cmp', b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0 && x.length === y.length;
}

const gettone = env => hmac(env.PASSWORD, 'mylife-sessione-v1');

function leggiCookie(req, nome) {
  const c = req.headers.get('Cookie') || '';
  for (const p of c.split(';')) {
    const i = p.indexOf('=');
    if (i > 0 && p.slice(0, i).trim() === nome) return p.slice(i + 1).trim();
  }
  return '';
}

async function autenticato(req, env) {
  const c = leggiCookie(req, COOKIE);
  return !!c && uguali(c, await gettone(env));
}

const SICUREZZA = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'SAMEORIGIN',
};

function json(dati, stato = 200) {
  return new Response(JSON.stringify(dati), {
    status: stato,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SICUREZZA },
  });
}

function paginaLogin(errore, dopo) {
  const html = `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0d151d"><meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="MyLife">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png?v=2">
<title>MyLife</title>
<style>
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;background:#0d151d;color:#e8eef3;font:16px/1.5 system-ui,-apple-system,sans-serif;padding:24px 16px}
form{width:100%;max-width:340px;background:#1b2835;border:1px solid #253442;border-radius:20px;padding:28px 22px;text-align:center}
h1{margin:0 0 4px;font-size:26px}
p{margin:0 0 20px;color:#93a3b1;font-size:14px}
input{width:100%;font:inherit;font-size:17px;padding:13px 14px;border-radius:12px;border:1.5px solid #253442;background:#0d151d;color:inherit;margin-bottom:12px}
input:focus{outline:none;border-color:#4fb3d9}
button{width:100%;font:inherit;font-weight:700;padding:13px;border:0;border-radius:12px;background:#f3b52f;color:#2b1d00;cursor:pointer}
.err{color:#ff7b6c;margin:-4px 0 12px;font-size:14px}
</style></head><body>
<form method="post" action="/login">
<h1>MyLife</h1><p>Inserisci la password per entrare.</p>
${errore ? `<div class="err">${errore === true ? 'Password non corretta.' : errore}</div>` : ''}
<input type="password" name="password" autocomplete="current-password" placeholder="Password" required autofocus>
<input type="hidden" name="dopo" value="${String(dopo || '/').replace(/[^A-Za-z0-9_\-./?=&%#]/g, '')}">
<button type="submit">Entra</button>
</form></body></html>`;
  return new Response(html, {
    status: errore === true ? 401 : errore ? 429 : 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...SICUREZZA },
  });
}

// troppi tentativi sbagliati: 5 dallo stesso indirizzo in 15 minuti, o 60 in un'ora da tutti insieme.
// Chi è già entrato non se ne accorge: il suo cookie resta valido.
const LIMITI = [{ quanti: 5, ogni: 15 * 60e3 }, { quanti: 60, ogni: 3600e3 }];

/* conta il tentativo prima di guardare la password; restituisce i minuti da aspettare, o 0 */
async function contaTentativo(env, chi) {
  const ora = Date.now();
  let attesa = 0;
  for (let i = 0; i < 2; i++) {
    const { quanti, ogni } = LIMITI[i];
    const r = await env.DB.prepare(`INSERT INTO tentativi (chi, quanti, dal) VALUES (?1, 1, ?2)
      ON CONFLICT(chi) DO UPDATE SET quanti = CASE WHEN dal < ?3 THEN 1 ELSE quanti + 1 END, dal = CASE WHEN dal < ?3 THEN ?2 ELSE dal END
      RETURNING quanti, dal`).bind(chi[i], ora, ora - ogni).first();
    if (r.quanti > quanti) attesa = Math.max(attesa, Math.ceil((r.dal + ogni - ora) / 60e3), 1);
    if (attesa) break; // chi è già fermo non consuma il limite di tutti
  }
  return attesa;
}

async function login(req, env) {
  if (req.method !== 'POST') {
    const dopo = new URL(req.url).searchParams.get('dopo') || '/';
    return paginaLogin(false, dopo);
  }
  const form = await req.formData();
  const pw = String(form.get('password') || '');
  let dopo = String(form.get('dopo') || '/');
  if (!dopo.startsWith('/') || dopo.startsWith('//')) dopo = '/';
  const chi = ['ip-' + (await hmac(env.PASSWORD, 'ip:' + (req.headers.get('CF-Connecting-IP') || '?'))).slice(0, 22), 'tutti'];
  let attesa = 0;
  try { attesa = await contaTentativo(env, chi); } catch (e) { console.log('tentativi:', e && e.message); }
  if (attesa) return paginaLogin(`Troppi tentativi. Riprova tra ${attesa} ${attesa === 1 ? 'minuto' : 'minuti'}.`, dopo);
  if (!(await uguali(pw, env.PASSWORD))) {
    await new Promise(r => setTimeout(r, 800)); // rallenta i tentativi
    return paginaLogin(true, dopo);
  }
  try {
    await env.DB.batch([env.DB.prepare('DELETE FROM tentativi WHERE chi = ?').bind(chi[0]), env.DB.prepare('UPDATE tentativi SET quanti = max(quanti - 1, 0) WHERE chi = ?').bind(chi[1])]);
  } catch (e) { /* il conteggio non deve impedire l'accesso */ }
  return new Response(null, {
    status: 303,
    headers: {
      Location: dopo,
      'Set-Cookie': `${COOKIE}=${await gettone(env)}; Path=/; Max-Age=${ANNO}; HttpOnly; Secure; SameSite=Lax`,
      'Cache-Control': 'no-store',
    },
  });
}

async function api(req, env, url) {
  const parti = url.pathname.split('/').filter(Boolean); // ['api', 'docs', col, id?]
  if (parti[1] === 'stato') return json({ ok: true, ora: Date.now() });
  if (parti[1] === 'riepilogo' && req.method === 'GET') return json(await riepilogoWidget(env, url)); // widget dell'app iPhone, con l'accesso
  if (parti[1] === 'fumo') return apiFumo(req, env, json); // sigarette: dall'app e dal «+» del widget
  if (parti[1] === 'chiedi' && req.method === 'POST') return apiChiedi(req, env, url, json); // comandi e domande a parole, dall'app e da Siri
  if (parti[1] === 'copie') return apiCopie(req, env, parti[2], parti[3], json);
  if (parti[1] === 'novita' && req.method === 'GET') return apiNovita(url, env, json);
  if (parti[1] === 'spunta' && req.method === 'POST') return spunta(req, env, json);
  if (parti[1] === 'notifiche' && parti[2] === 'piano' && req.method === 'GET') return json(await pianoAvvisi(env, url));
  if (parti[1] === 'notifiche') return apiNotifiche(req, env, url, parti[2]);
  if (parti[1] === 'promemoria' && req.method === 'POST') {
    if (parti[2] === 'chiave') return nuovaChiave(env);
    if (parti[2] === 'rimanda') {
      const iso = url.searchParams.get('data') || '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return json({ errore: 'data non valida' }, 400);
      return rimanda(env, iso);
    }
  }
  if (parti[1] !== 'docs' || parti.length < 3 || parti.length > 4) return json({ errore: 'percorso sconosciuto' }, 404);
  const col = parti[2];
  const id = parti[3] ? decodeURIComponent(parti[3]) : null;
  if (!COL_OK.test(col) || (id !== null && !ID_OK.test(id))) return json({ errore: 'nome non valido' }, 400);
  if (col === 'segreti') return json({ errore: 'non accessibile' }, 403);
  const db = env.DB;

  if (id === null) {
    if (req.method !== 'GET') return json({ errore: 'metodo non ammesso' }, 405);
    const r = await db.prepare('SELECT id, data, updated FROM docs WHERE col = ? ORDER BY id').bind(col).all();
    return json({ items: r.results.map(x => ({ id: x.id, data: JSON.parse(x.data), updated: x.updated })) });
  }

  if (req.method === 'GET') {
    const x = await db.prepare('SELECT data, updated FROM docs WHERE col = ? AND id = ?').bind(col, id).first();
    return x ? json({ id, data: JSON.parse(x.data), updated: x.updated }) : json({ errore: 'non trovato' }, 404);
  }
  if (req.method === 'PUT') {
    const testo = await req.text();
    if (testo.length > MAX_BODY) return json({ errore: 'troppo grande' }, 413);
    let dati;
    try { dati = JSON.parse(testo); } catch { return json({ errore: 'JSON non valido' }, 400); }
    const ora = Date.now();
    await db.prepare('INSERT INTO docs (col, id, data, updated) VALUES (?, ?, ?, ?) ON CONFLICT(col, id) DO UPDATE SET data = excluded.data, updated = excluded.updated')
      .bind(col, id, JSON.stringify(dati), ora).run();
    return json({ ok: true, updated: ora });
  }
  // solo le voci cambiate: due telefoni, i widget e le notifiche non si cancellano a vicenda
  if (req.method === 'PATCH') {
    const testo = await req.text();
    let patch;
    try { patch = JSON.parse(testo.length > MAX_BODY ? '' : testo); } catch { return json({ errore: 'JSON non valido' }, 400); }
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return json({ errore: 'modifica non valida' }, 400);
    await ritocca(db, col, id, patch);
    return json({ ok: true });
  }
  if (req.method === 'DELETE') {
    await db.batch([
      db.prepare('DELETE FROM docs WHERE col = ? AND id = ?').bind(col, id),
      db.prepare('INSERT INTO tolti (col, id, t) VALUES (?, ?, ?) ON CONFLICT(col, id) DO UPDATE SET t = excluded.t').bind(col, id, Date.now()), // per src/novita.js
    ]);
    return json({ ok: true });
  }
  return json({ errore: 'metodo non ammesso' }, 405);
}

export default {
  // ogni 5 minuti: notifiche delle cose in programma adesso
  async scheduled(evento, env, ctx) {
    ctx.waitUntil(consegna(env).catch(e => console.log('consegna:', e && e.message)));
    ctx.waitUntil(copiaNotturna(env).catch(e => console.log('copie:', e && e.message)));
    const f = await leggi(env.DB, 'impostazioni', 'fuso').catch(() => null);
    if (f && fusoBuono(f.tz)) env = { ...env, FUSO: f.tz };
    ctx.waitUntil(controllaNotifiche(env).catch(e => console.log('notifiche:', e && e.message)));
  },
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!env.PASSWORD) return new Response('MyLife: password non ancora configurata.', { status: 503 });

    if (url.pathname === '/login') return login(req, env);
    // Comandi Rapidi: hanno la loro chiave, non il cookie
    if (['/api/promemoria/nuovi', '/api/promemoria/fatti', '/api/promemoria/completare'].includes(url.pathname)) {
      try { return await promemoriaPubblico(req, env, url); } catch (e) { return json({ errore: 'errore del server' }, 500); }
    }
    if (url.pathname === '/consegna.pub' && req.method === 'GET') return json(await chiaveConsegna(env)); // pubblica per natura: serve solo a cifrare
    if (url.pathname === '/logout') {
      return new Response(null, { status: 303, headers: { Location: '/login', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` } });
    }
    // icone e manifest restano pubblici: servono a iOS per l'icona della schermata Home
    const pubblico = url.pathname.startsWith('/icons/') || url.pathname === '/manifest.webmanifest' || url.pathname === '/mylife-sw.js';

    if (!pubblico && !(await autenticato(req, env))) {
      if (url.pathname.startsWith('/api/')) return json({ errore: 'accesso richiesto' }, 401);
      const accetta = req.headers.get('Accept') || '';
      if (req.method === 'GET' && (accetta.includes('text/html') || url.pathname.endsWith('/'))) {
        return Response.redirect(`${url.origin}/login?dopo=${encodeURIComponent(url.pathname + url.search)}`, 302);
      }
      return new Response('Accesso richiesto', { status: 401 });
    }

    if (url.pathname.startsWith('/api/')) {
      const fuso = req.headers.get('X-Fuso');
      if (fusoBuono(fuso)) env = { ...env, FUSO: fuso };
      try { return await api(req, env, url); } catch (e) { console.log('api:', url.pathname, e && e.message); return json({ errore: 'errore del server' }, 500); }
    }

    const r = await env.ASSETS.fetch(req);
    const h = new Headers(r.headers);
    for (const [k, v] of Object.entries(SICUREZZA)) h.set(k, v);
    const tipo = h.get('Content-Type') || '';
    // pagine e dati del giorno: sempre la versione nuova
    if (tipo.includes('text/html') || url.pathname.endsWith('.json') || url.pathname.endsWith('sw.js')) h.set('Cache-Control', 'no-cache');
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
  },
};
