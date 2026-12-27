// MyLife · Promemoria Apple (Comandi Rapidi).
//
// Due indirizzi usati dai Comandi Rapidi dell'iPhone, protetti da una chiave dedicata
// (non dalla password del sito). La chiave si genera in MyLife → Altro → Promemoria;
// nel database ne resta solo l'impronta SHA-256 (raccolta "segreti", documento "promemoria").
//
//   GET  /api/promemoria/nuovi?chiave=…[&data=AAAA-MM-GG]
//        i promemoria da creare che non sono ancora stati consegnati (poi li segna come consegnati)
//   POST /api/promemoria/fatti?chiave=…   (corpo: testo con dentro uno o più "mylife:<id>")
//        segna in MyLife come fatto ciò che hai completato in Promemoria
//   GET  /api/promemoria/completare?chiave=…
//        i codici dei promemoria consegnati (ultimi 2 giorni) che in MyLife risultano già fatti:
//        il comando rapido li spunta in Promemoria (es. il briefing quando finisci i 5 capitoli)
//
// Id dei promemoria (finiscono nelle note come "mylife:<id>"):
//   <data>.briefing      il briefing mattutino (fatto quando tutti e 5 i capitoli sono completati)
//   <data>.allenamento | <data>.yachtmaster | <data>.lettura | <data>.diario   abitudini del giorno
//   scad.<id>   una scadenza della partita IVA
//   p.<id>      un promemoria aggiunto con il pulsante 🔔 (può essere collegato a un'abitudine)

import REGOLE from '../public/regole.js';

const enc = new TextEncoder();
const FUSO = 'Europe/Rome'; // quello di casa; in viaggio vale quello del telefono (env.FUSO, messo da src/worker.js)
export const fusoBuono = f => { try { return typeof f === 'string' && f.length < 50 && !!new Intl.DateTimeFormat('en-GB', { timeZone: f }); } catch { return false; } };
const GYM_OFF = [0, 1, 3, 4]; // sessioni del programma: lunedì, martedì, giovedì, venerdì

const ORA_SCADENZE = '09:00';

async function sha256(t) {
  const h = await crypto.subtle.digest('SHA-256', enc.encode(t));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// ---- date in formato AAAA-MM-GG, calcolate in UTC per non avere sorprese con l'ora legale
// data e ora attuali a Roma: { iso: 'AAAA-MM-GG', hm: 'HH:MM' }
function adessoRoma(piu = 0, fuso = FUSO) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: fuso || FUSO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(Date.now() + piu * 60000)).map(x => [x.type, x.value]));
  return { iso: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}` };
}
export { adessoRoma };
export const oggiRoma = fuso => new Intl.DateTimeFormat('en-CA', { timeZone: fuso || FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const utc = iso => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const isoDi = ms => new Date(ms).toISOString().slice(0, 10);
export const addGiorni = (iso, n) => isoDi(utc(iso) + n * 864e5);
const dow = iso => new Date(utc(iso)).getUTCDay();
const lunedi = iso => addGiorni(iso, -((dow(iso) + 6) % 7));
const diff = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);

// ---- archivio
export async function leggi(db, col, id) {
  const r = await db.prepare('SELECT data FROM docs WHERE col = ? AND id = ?').bind(col, id).first();
  return r ? JSON.parse(r.data) : null;
}
export async function scrivi(db, col, id, dati) {
  await db.prepare('INSERT INTO docs (col, id, data, updated) VALUES (?, ?, ?, ?) ON CONFLICT(col, id) DO UPDATE SET data = excluded.data, updated = excluded.updated')
    .bind(col, id, JSON.stringify(dati), Date.now()).run();
}
/* cambia solo le voci indicate dentro un documento (merge patch: null toglie la voce), senza riscrivere il resto */
export async function ritocca(db, col, id, patch) {
  const p = JSON.stringify(patch);
  await db.prepare(`INSERT INTO docs (col, id, data, updated) VALUES (?1, ?2, json_patch('{}', ?3), ?4)
    ON CONFLICT(col, id) DO UPDATE SET data = json_patch(docs.data, ?3), updated = excluded.updated`).bind(col, id, p, Date.now()).run();
}
export async function tutti(db, col) {
  const r = await db.prepare('SELECT id, data FROM docs WHERE col = ?').bind(col).all();
  return r.results.map(x => [x.id, JSON.parse(x.data)]);
}

// ---- sessione di allenamento di un giorno (stessa regola di allenamento.js, spostamenti compresi)
export function sessioneDi(iso, piano, imp) {
  if (!piano) return null;
  const inizio = imp.inizio || '2026-12-21', mv = imp.spostamenti || {};
  let w, gi;
  const k = Object.keys(mv).find(x => mv[x] === iso);
  if (k) { const m = k.match(/^s(\d+)-g(\d+)$/); if (!m) return null; w = +m[1] - 1; gi = +m[2] - 1; }
  else {
    w = Math.floor(diff(lunedi(inizio), iso) / 7);
    gi = GYM_OFF.indexOf(diff(lunedi(iso), iso));
    if (gi < 0 || mv['s' + (w + 1) + '-g' + (gi + 1)]) return null;
  }
  if (w < 0) return undefined; // programma non ancora iniziato: si usano i giorni fissi
  const s = piano.settimane[w];
  return s && s.giorni[gi] ? { titolo: s.giorni[gi].titolo, k: `s${w + 1}-g${gi + 1}` } : null;
}
export const titoloSess = s => s.titolo.replace(/^(Day\s*\d+|Session\s*\w+)\s*[–-]\s*/i, '').replace(/^Session\s*(\w+)\s*\((.*)\)$/i, '$2');

export async function caricaPiano(env, url) {
  try {
    const r = await env.ASSETS.fetch(new Request(new URL('/sessioni.json', url)));
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

// ---- che cosa va ricordato in un giorno
/* gli obiettivi: raccolta "obiettivi"; finché è vuota, quelli delle vecchie impostazioni */
export async function caricaObiettivi(db) {
  const l = (await tutti(db, 'obiettivi')).map(([id, g]) => ({ ...g, id }));
  if (l.length) return l;
  const [ob, pm] = await Promise.all([leggi(db, 'impostazioni', 'obiettivi'), leggi(db, 'impostazioni', 'promemoria')]);
  return REGOLE.daVecchie(ob, pm);
}
const dovePorta = g => ({ briefing: '/briefing/', allenamento: '/#/allenamento', lettura: '/#/studio/lettura', diario: '/#/diario' })[g.legame] || `/#/obiettivo/${g.id}`;
const FRASI = { briefing: 'Il briefing di oggi ti aspetta.', allenamento: 'È ora di allenarsi.', diario: 'Due minuti per chiudere la giornata.' };

/* tutto ciò che decide le giornate da un giorno a un altro, letto con una sola richiesta al database */
export async function carica(env, url, da, a) {
  const [r, piano] = await Promise.all([env.DB.prepare(`SELECT col, id, data FROM docs WHERE col IN ('impostazioni', 'obiettivi', 'scadenze', 'promemoria')
    OR (col = 'giorni' AND id BETWEEN ?1 AND ?2) OR (col = 'diario' AND id BETWEEN ?1 AND ?2)`).bind(da, a).all(), caricaPiano(env, url)]);
  const c = { impostazioni: {}, obiettivi: {}, scadenze: {}, promemoria: {}, giorni: {}, diario: {} };
  for (const x of r.results) c[x.col][x.id] = x.col === 'diario' ? true : JSON.parse(x.data);
  const ob = Object.entries(c.obiettivi).map(([id, g]) => ({ ...g, id }));
  return { ...c, piano, lista: ob.length ? ob : REGOLE.daVecchie(c.impostazioni.obiettivi, c.impostazioni.promemoria) };
}
export function giornataDa(c, iso) {
  const s = sessioneDi(iso, c.piano, c.impostazioni.allenamento || {});
  return { giornata: REGOLE.giornata(c.lista, iso, { giorno: c.giorni[iso], diario: !!c.diario[iso], palestra: s === undefined ? undefined : !!s, bordo: REGOLE.aBordo(c.impostazioni.bordo, iso) }), sess: s ? { nome: titoloSess(s) } : null };
}

export async function daRicordare(env, url, iso, adatta = true) { return daRicordareDa(await carica(env, url, iso, iso), iso, adatta, env.FUSO); }
export function daRicordareDa(c, iso, adatta, fuso) {
  const imp = c.impostazioni.promemoria, scadenze = Object.entries(c.scadenze), manuali = Object.entries(c.promemoria), { giornata: oggi, sess } = giornataDa(c, iso);
  const orari = (imp && imp.orari) || {}, spenti = (imp && imp.spenti) || {};
  const out = [];
  // "quando" in italiano naturale ("20 dicembre 2026 alle 21:30"): Comandi Rapidi lo legge come un'unica data con l'ora;
  // con "20/12/2026 21:30" riconosceva la data senza l'ora. "quando_iso" per altri usi.
  const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  // iOS rifiuta un avviso nel passato: se l'orario è già passato, l'avviso arriva fra 5 minuti
  const ora0 = adessoRoma(0, fuso), fra5 = adessoRoma(5, fuso);
  const voce = (id, titolo, data, ora, altro = {}) => {
    if (adatta && (data < ora0.iso || (data === ora0.iso && ora <= ora0.hm))) { data = fra5.iso; ora = fra5.hm; }
    const [y, m, d] = data.split('-');
    out.push({ id, titolo, data, ora, quando: `${+d} ${MESI[+m - 1]} ${y} alle ${ora}`, quando_iso: `${data}T${ora}:00`, note: `mylife:${id}`, ...altro }); // la nota è solo il codice: serve al comando «MyLife Completati»
  };

  for (const v of oggi.voci) {
    if (v.fatto || v.saltato) continue;
    const g = v.g, titolo = g.legame === 'allenamento' && sess ? `${g.n}: ${sess.nome}` : g.n;
    const testo = g.obj ? (v.val ? `Sei a ${v.val} di ${g.obj} ${g.u || ''}.` : `${g.obj} ${g.u || ''} per oggi.`).replace(' .', '.') : FRASI[g.legame] || 'Da fare oggi.';
    (g.promemoria || []).forEach((ora, i) => voce(`${iso}.${g.id}${i ? '.' + (i + 1) : ''}`, titolo, iso, ora, { testo, url: dovePorta(g), cat: ['briefing', 'diario'].includes(g.legame) ? 'apri' : g.salta ? 'obiettivo' : 'fatta' }));
  }
  if (!spenti.scadenze) {
    for (const [id, s] of scadenze) {
      if (!s.fatto && s.data && s.data >= iso && s.data <= addGiorni(iso, 3)) voce(`scad.${id}`, s.titolo, s.data, orari.scadenze || ORA_SCADENZE, { testo: 'Scade oggi.', url: '/#/lavoro' });
    }
  }
  for (const [id, p] of manuali) {
    if (!p.fatto && p.data) voce(`p.${id}`, p.titolo, p.data, p.ora || '09:00');
  }
  return out;
}

async function chiaveValida(req, env, url) {
  const k = url.searchParams.get('chiave') || req.headers.get('X-MyLife-Chiave') || '';
  if (k.length < 20) return false;
  const s = await leggi(env.DB, 'segreti', 'promemoria');
  return !!(s && s.hash && s.hash === await sha256(k));
}

// segna come fatto in MyLife l'elemento di un promemoria completato
// in MyLife questo elemento risulta già fatto?
async function giaFatto(db, id, cache) {
  const leggiC = (col, k) => { const key = col + '/' + k; if (!(key in cache)) cache[key] = leggi(db, col, k); return cache[key]; };
  let m = id.match(/^(\d{4}-\d{2}-\d{2})\.([A-Za-z0-9_]+)(?:\.\d+)?$/);
  if (m) {
    const [, iso, h] = m, g = (cache.lista ||= await caricaObiettivi(db)).find(x => x.id === h);
    if (!g) return true; // obiettivo tolto: il promemoria si spunta da solo
    const giorno = (await leggiC('giorni', iso)) || {};
    return REGOLE.saltato(g, giorno) || REGOLE.frazione(g, giorno, g.legame === 'diario' && !!(await leggiC('diario', iso))) >= 1;
  }
  if ((m = id.match(/^scad\.(.+)$/))) { const x = await leggiC('scadenze', m[1]); return !!(x && x.fatto); }
  if ((m = id.match(/^p\.(.+)$/))) {
    const x = await leggiC('promemoria', m[1]);
    return !!x && (x.fatto || (!!x.collega && x.collega !== id && await giaFatto(db, x.collega, cache)));
  }
  return false;
}

export async function segnaFatto(db, id) {
  let m = id.match(/^(\d{4}-\d{2}-\d{2})\.([A-Za-z0-9_]+)(?:\.\d+)?$/);
  if (m) {
    const [, iso, h] = m, ob = (await caricaObiettivi(db)).find(x => x.id === h);
    if (!ob || ob.legame === 'briefing') return false;
    const patch = { abitudini: { [h]: true }, saltati: { [h]: null } };
    if (ob.obj) patch.misure = { [h]: Math.max((((await leggi(db, 'giorni', iso)) || {}).misure || {})[h] || 0, ob.obj) };
    await ritocca(db, 'giorni', iso, patch);
    return true;
  }
  if ((m = id.match(/^scad\.(.+)$/))) {
    const s = await leggi(db, 'scadenze', m[1]);
    if (!s) return false;
    s.fatto = true; await scrivi(db, 'scadenze', m[1], s); return true;
  }
  if ((m = id.match(/^p\.(.+)$/))) {
    const p = await leggi(db, 'promemoria', m[1]);
    if (!p) return false;
    p.fatto = true; await scrivi(db, 'promemoria', m[1], p);
    if (p.collega) await segnaFatto(db, p.collega);
    return true;
  }
  return false;
}

const risposta = (dati, stato = 200) => new Response(JSON.stringify(dati), { status: stato, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

// indirizzi dei Comandi Rapidi (autenticati con la chiave, non con il cookie)
export async function promemoriaPubblico(req, env, url) {
  if (!(await chiaveValida(req, env, url))) {
    await new Promise(r => setTimeout(r, 500));
    return risposta({ errore: 'chiave non valida' }, 401);
  }
  const azione = url.pathname.split('/')[3];
  if (azione === 'nuovi' && req.method === 'GET') {
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('data') || '') ? url.searchParams.get('data') : oggiRoma();
    const tuttiOggi = await daRicordare(env, url, iso);
    const gia = new Set((await tutti(env.DB, 'consegnati')).map(([id]) => id));
    const nuovi = tuttiOggi.filter(p => !gia.has(p.id));
    const ora = Date.now();
    for (const p of nuovi) await scrivi(env.DB, 'consegnati', p.id, { t: ora, data: iso });
    return risposta({ data: iso, quanti: nuovi.length, promemoria: nuovi });
  }
  if (azione === 'fatti' && req.method === 'POST') {
    const testo = (await req.text()).slice(0, 100000);
    const ids = [...new Set([...testo.matchAll(/mylife:([A-Za-z0-9_.:-]{1,80})/g)].map(m => m[1]))];
    let n = 0;
    for (const id of ids) if (await segnaFatto(env.DB, id)) n++;
    return risposta({ ricevuti: ids.length, segnati: n });
  }
  if (azione === 'completare' && req.method === 'GET') {
    const da = addGiorni(oggiRoma(), -2), cache = {}, codici = [];
    for (const [id, v] of await tutti(env.DB, 'consegnati')) {
      if ((v.data || '') >= da && await giaFatto(env.DB, id, cache)) codici.push('mylife:' + id);
    }
    return risposta({ quanti: codici.length, codici });
  }
  return risposta({ errore: 'percorso sconosciuto' }, 404);
}

// dall'app (con il cookie): genera una chiave nuova, mostrata una volta sola
export async function nuovaChiave(env) {
  const b = crypto.getRandomValues(new Uint8Array(24));
  const k = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  await scrivi(env.DB, 'segreti', 'promemoria', { hash: await sha256(k), creata: Date.now() });
  return risposta({ chiave: k });
}

// dall'app: rimanda i promemoria di un giorno (per riprovare il comando rapido)
export async function rimanda(env, iso) {
  const r = await env.DB.prepare("DELETE FROM docs WHERE col = 'consegnati' AND json_extract(data, '$.data') = ?").bind(iso).run();
  return risposta({ ok: true, tolti: r.meta ? r.meta.changes : null });
}

// ---- riepilogo per i widget: solo lo stato delle spunte, niente testo del diario, note o soldi.
export async function riepilogoWidget(env, url) {
  const db = env.DB, oggi = oggiRoma(env.FUSO);
  const [giorni, diari, lista, impAll, piano, libri, bordo] = await Promise.all([
    tutti(db, 'giorni'), db.prepare('SELECT id FROM docs WHERE col = ?').bind('diario').all(), caricaObiettivi(db),
    leggi(db, 'impostazioni', 'allenamento'), caricaPiano(env, url), tutti(db, 'libri'), leggi(db, 'impostazioni', 'bordo'),
  ]);
  const G = Object.fromEntries(giorni), D = new Set(diari.results.map(x => x.id));
  const conta = iso => {
    const s = sessioneDi(iso, piano, impAll || {});
    return REGOLE.giornata(lista, iso, { giorno: G[iso], diario: D.has(iso), palestra: s === undefined ? undefined : !!s, bordo: REGOLE.aBordo(bordo, iso) });
  };
  const o = conta(oggi);
  const serie = REGOLE.serie(conta, oggi);
  const settimana = [];
  for (let i = 6; i >= 0; i--) { const iso = addGiorni(oggi, -i), s = conta(iso); settimana.push({ data: iso, pct: s.totale ? s.pct : null }); }
  const sess = sessioneDi(oggi, piano, impAll || {});
  const voci = o.voci.map(v => ({
    id: v.id, e: v.g.e || '✅', n: String(v.g.n || '').slice(0, 40), ...(v.g.obj || ['briefing', 'diario'].includes(v.g.legame) ? {} : { spunta: true }), ic: v.g.ic, col: v.g.col, ora: v.g.ora, apre: dovePorta(v.g),
    ...(v.g.legame === 'briefing' ? { fatti: Math.round(v.fraz * 5), di: 5 } : { stato: v.saltato ? 'saltato' : v.fatto ? 'fatto' : 'da fare' }),
    ...(v.g.obj ? { val: v.val, obj: v.g.obj, u: v.g.u } : {}),
    ...(v.g.legame === 'allenamento' && sess ? { titolo: titoloSess(sess) } : {}),
  }));
  const libro = libri.filter(([, b]) => b && b.stato === 'lettura').sort((a, b) => (b[1].agg || 0) - (a[1].agg || 0))[0];
  return { data: oggi, fatti: o.fatti, totale: o.totale, pct: o.pct, serie, voci, settimana, libro: libro ? String(libro[1].titolo || '').slice(0, 80) : null };
}
