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

const enc = new TextEncoder();
const FUSO = 'Europe/Rome';
const GYM_OFF = [0, 1, 3, 4]; // sessioni del programma: lunedì, martedì, giovedì, venerdì

export const ORARI_PREDEFINITI = { briefing: '08:00', yachtmaster: '10:00', allenamento: '18:00', lettura: '21:00', diario: '21:30', scadenze: '09:00' };
const ABITUDINI = [
  { id: 'yachtmaster', titolo: '⛵ Yachtmaster: 1 ora e 30 di studio', giorni: [1, 2, 3, 4, 5], obj: 90 },
  { id: 'allenamento', titolo: '🏋️ Allenamento', giorni: [1, 2, 4, 5] },
  { id: 'lettura', titolo: '📖 Lettura: 50 pagine', giorni: [1, 2, 3, 4, 5], obj: 50 },
  { id: 'diario', titolo: '📓 Diario serale', giorni: [0, 1, 2, 3, 4, 5, 6] },
];

async function sha256(t) {
  const h = await crypto.subtle.digest('SHA-256', enc.encode(t));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// ---- date in formato AAAA-MM-GG, calcolate in UTC per non avere sorprese con l'ora legale
// data e ora attuali a Roma: { iso: 'AAAA-MM-GG', hm: 'HH:MM' }
function adessoRoma(piu = 0) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date(Date.now() + piu * 60000)).map(x => [x.type, x.value]));
  return { iso: `${p.year}-${p.month}-${p.day}`, hm: `${p.hour}:${p.minute}` };
}
export { adessoRoma };
export const oggiRoma = () => new Intl.DateTimeFormat('en-CA', { timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const utc = iso => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const isoDi = ms => new Date(ms).toISOString().slice(0, 10);
const addGiorni = (iso, n) => isoDi(utc(iso) + n * 864e5);
const dow = iso => new Date(utc(iso)).getUTCDay();
const lunedi = iso => addGiorni(iso, -((dow(iso) + 6) % 7));
const diff = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);

// ---- archivio
async function leggi(db, col, id) {
  const r = await db.prepare('SELECT data FROM docs WHERE col = ? AND id = ?').bind(col, id).first();
  return r ? JSON.parse(r.data) : null;
}
async function scrivi(db, col, id, dati) {
  await db.prepare('INSERT INTO docs (col, id, data, updated) VALUES (?, ?, ?, ?) ON CONFLICT(col, id) DO UPDATE SET data = excluded.data, updated = excluded.updated')
    .bind(col, id, JSON.stringify(dati), Date.now()).run();
}
async function tutti(db, col) {
  const r = await db.prepare('SELECT id, data FROM docs WHERE col = ?').bind(col).all();
  return r.results.map(x => [x.id, JSON.parse(x.data)]);
}

// ---- sessione di allenamento di un giorno (stessa regola di allenamento.js, spostamenti compresi)
function sessioneDi(iso, piano, imp) {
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
  return s && s.giorni[gi] ? s.giorni[gi] : null;
}
const titoloSess = s => s.titolo.replace(/^(Day\s*\d+|Session\s*\w+)\s*[–-]\s*/i, '').replace(/^Session\s*(\w+)\s*\((.*)\)$/i, '$2');

async function caricaPiano(env, url) {
  try {
    const r = await env.ASSETS.fetch(new Request(new URL('/piano-allenamento.json', url)));
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

// ---- che cosa va ricordato in un giorno
export async function daRicordare(env, url, iso, adatta = true) {
  const db = env.DB;
  const [imp, impAll, giorno, obiettivi, diario, scadenze, manuali, piano] = await Promise.all([
    leggi(db, 'impostazioni', 'promemoria'), leggi(db, 'impostazioni', 'allenamento'), leggi(db, 'giorni', iso), leggi(db, 'impostazioni', 'obiettivi'),
    leggi(db, 'diario', iso), tutti(db, 'scadenze'), tutti(db, 'promemoria'), caricaPiano(env, url),
  ]);
  const orari = Object.assign({}, ORARI_PREDEFINITI, (imp && imp.orari) || {});
  const spenti = (imp && imp.spenti) || {};
  const g = giorno || {}, ab = g.abitudini || {}, mis = g.misure || {};
  const out = [];
  // "quando" in italiano naturale ("20 dicembre 2026 alle 21:30"): Comandi Rapidi lo legge come un'unica data con l'ora;
  // con "20/12/2026 21:30" riconosceva la data senza l'ora. "quando_iso" per altri usi.
  const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  // iOS rifiuta un avviso nel passato: se l'orario è già passato, l'avviso arriva fra 5 minuti
  const ora0 = adessoRoma(), fra5 = adessoRoma(5);
  const voce = (id, titolo, data, ora, nota) => {
    if (adatta && (data < ora0.iso || (data === ora0.iso && ora <= ora0.hm))) { data = fra5.iso; ora = fra5.hm; }
    const [y, m, d] = data.split('-');
    out.push({ id, titolo, data, ora, quando: `${+d} ${MESI[+m - 1]} ${y} alle ${ora}`, quando_iso: `${data}T${ora}:00`, note: `mylife:${id}` }); // solo il codice: serve al comando «MyLife Completati»
  };

  if (!spenti.briefing && !capitoliFatti(g.capitoli)) voce(`${iso}.briefing`, '📰 Briefing mattutino', iso, orari.briefing);
  for (const h of ABITUDINI) {
    if (spenti[h.id]) continue;
    const o = obiettiviDi(obiettivi, h);
    let titolo = o.titolo, oggi = o.giorni.includes(dow(iso));
    if (h.id === 'allenamento') {
      const s = sessioneDi(iso, piano, impAll || {});
      if (s !== undefined) oggi = !!s;
      if (s) titolo = '🏋️ Allenamento: ' + titoloSess(s);
    }
    if (!oggi || (g.saltati || {})[h.id]) continue; // saltata oggi: nessun promemoria
    const fatto = ab[h.id] || (o.obj && (mis[h.id] || 0) >= o.obj) || (h.id === 'diario' && diario);
    if (!fatto) voce(`${iso}.${h.id}`, titolo, iso, orari[h.id], 'MyLife · obiettivo di oggi');
  }
  // obiettivi aggiunti dall'app (impostazioni/obiettivi.custom): promemoria alle 9:00
  for (const c of ((obiettivi || {}).custom || [])) {
    if (!c || !c.id || !(c.giorni || []).includes(dow(iso)) || (g.saltati || {})[c.id] || ab[c.id]) continue;
    voce(`${iso}.${c.id}`, `${c.e || '✅'} ${c.n}`, iso, orari[c.id] || '09:00');
  }
  if (!spenti.scadenze) {
    for (const [id, s] of scadenze) {
      if (!s.fatto && s.data && s.data >= iso && s.data <= addGiorni(iso, 3)) voce(`scad.${id}`, '🧾 ' + s.titolo, s.data, orari.scadenze, 'MyLife · scadenza partita IVA');
    }
  }
  for (const [id, p] of manuali) {
    if (!p.fatto && p.data) voce(`p.${id}`, p.titolo, p.data, p.ora || '09:00', 'MyLife');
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
// obiettivi modificabili dall'app (impostazioni/obiettivi): minuti, pagine e giorni
async function leggiObiettivi(db) { return leggi(db, 'impostazioni', 'obiettivi'); }
function obiettiviDi(doc, h) {
  const base = ABITUDINI.find(x => x.id === h.id) || {};
  const o = Object.assign({ giorni: base.giorni, obj: base.obj }, (doc || {})[h.id] || {});
  const min = m => { const H = Math.floor(m / 60), r = m % 60; return (H ? H + (H === 1 ? ' ora' : ' ore') : '') + (H && r ? ' e ' : '') + (r ? r + ' min' : ''); };
  o.titolo = h.id === 'yachtmaster' ? `⛵ Yachtmaster: ${min(o.obj)} di studio` : h.id === 'lettura' ? `📖 Lettura: ${o.obj} pagine` : base.titolo;
  return o;
}

const CAPITOLI = ['rifl', 'english', 'news', 'nautica', 'curiosita'];
const capitoliFatti = c => !!c && CAPITOLI.every(k => c[k]);

// in MyLife questo elemento risulta già fatto?
async function giaFatto(db, id, cache) {
  const leggiC = (col, k) => { const key = col + '/' + k; if (!(key in cache)) cache[key] = leggi(db, col, k); return cache[key]; };
  let m = id.match(/^(\d{4}-\d{2}-\d{2})\.(briefing|allenamento|yachtmaster|lettura|diario)$/);
  if (m) {
    const [, iso, h] = m, g = (await leggiC('giorni', iso)) || {};
    if (h === 'briefing') return capitoliFatti(g.capitoli);
    if ((g.saltati || {})[h]) return true; // saltata: il promemoria si spunta da solo
    if ((g.abitudini || {})[h]) return true;
    const obj = obiettiviDi(await leggiObiettivi(db), { id: h }).obj;
    if (obj && ((g.misure || {})[h] || 0) >= obj) return true;
    return h === 'diario' && !!(await leggiC('diario', iso));
  }
  if ((m = id.match(/^(\d{4}-\d{2}-\d{2})\.(c_[A-Za-z0-9]+)$/))) {
    const g = (await leggiC('giorni', m[1])) || {};
    return !!((g.abitudini || {})[m[2]] || (g.saltati || {})[m[2]]);
  }
  if ((m = id.match(/^scad\.(.+)$/))) { const x = await leggiC('scadenze', m[1]); return !!(x && x.fatto); }
  if ((m = id.match(/^p\.(.+)$/))) {
    const x = await leggiC('promemoria', m[1]);
    return !!x && (x.fatto || (!!x.collega && x.collega !== id && await giaFatto(db, x.collega, cache)));
  }
  return false;
}

async function segnaFatto(db, id) {
  let m = id.match(/^(\d{4}-\d{2}-\d{2})\.(allenamento|yachtmaster|lettura|diario)$/);
  if (m) {
    const [, iso, h] = m, g = (await leggi(db, 'giorni', iso)) || {};
    g.abitudini = Object.assign({}, g.abitudini, { [h]: true });
    const obj = obiettiviDi(await leggiObiettivi(db), { id: h }).obj;
    if (obj) g.misure = Object.assign({}, g.misure, { [h]: Math.max((g.misure || {})[h] || 0, obj) });
    await scrivi(db, 'giorni', iso, g);
    return true;
  }
  if ((m = id.match(/^(\d{4}-\d{2}-\d{2})\.(c_[A-Za-z0-9]+)$/))) {
    const g = (await leggi(db, 'giorni', m[1])) || {};
    g.abitudini = Object.assign({}, g.abitudini, { [m[2]]: true });
    await scrivi(db, 'giorni', m[1], g);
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

// ---- riepilogo di SOLA LETTURA per il widget della schermata Home (pubblico, senza password).
// Contiene solo lo stato delle spunte: niente testo del diario, note, soldi o altri dati.
const INIZIO = '2026-12-21';
const NOMI = { allenamento: ['🏋️', 'Allenamento'], yachtmaster: ['⛵', 'Yachtmaster'], lettura: ['📖', 'Lettura'], diario: ['📓', 'Diario'] };
export async function riepilogoWidget(env, url) {
  const db = env.DB, oggi = oggiRoma();
  const [giorni, diari, obiettivi, impAll, piano, libri] = await Promise.all([
    tutti(db, 'giorni'), db.prepare('SELECT id FROM docs WHERE col = ?').bind('diario').all(), leggiObiettivi(db),
    leggi(db, 'impostazioni', 'allenamento'), caricaPiano(env, url), tutti(db, 'libri'),
  ]);
  const G = Object.fromEntries(giorni), D = new Set(diari.results.map(x => x.id));
  const custom = ((obiettivi || {}).custom || []).filter(c => c && c.id);
  const voci = iso => {
    const g = G[iso] || {}, ab = g.abitudini || {}, mis = g.misure || {}, sal = g.saltati || {}, out = [];
    const c = g.capitoli || {};
    out.push({ id: 'briefing', e: '📰', n: 'Briefing', fatti: CAPITOLI.filter(k => c[k]).length, di: CAPITOLI.length });
    for (const h of ABITUDINI) {
      const o = obiettiviDi(obiettivi, h);
      let on = o.giorni.includes(dow(iso));
      if (h.id === 'allenamento') { const s = sessioneDi(iso, piano, impAll || {}); if (s !== undefined) on = !!s; }
      if (!on) continue;
      const fatto = !!(ab[h.id] || (o.obj && (mis[h.id] || 0) >= o.obj) || (h.id === 'diario' && D.has(iso)));
      out.push({ id: h.id, e: NOMI[h.id][0], n: NOMI[h.id][1], stato: sal[h.id] ? 'saltato' : fatto ? 'fatto' : 'da fare', ...(o.obj ? { val: mis[h.id] || 0, obj: o.obj } : {}) });
    }
    for (const x of custom) {
      if (!(x.giorni || []).includes(dow(iso))) continue;
      out.push({ id: x.id, e: x.e || '✅', n: String(x.n || '').slice(0, 40), stato: sal[x.id] ? 'saltato' : ab[x.id] ? 'fatto' : 'da fare' });
    }
    return out;
  };
  // come l'app: ogni capitolo del briefing è un obiettivo, le abitudini saltate non contano
  const conta = iso => {
    if (iso < INIZIO) return { f: 0, t: 0 };
    let f = 0, t = 0;
    for (const v of voci(iso)) {
      if (v.id === 'briefing') { f += v.fatti; t += v.di; } else if (v.stato !== 'saltato') { t++; if (v.stato === 'fatto') f++; }
    }
    return { f, t };
  };
  const pieno = iso => { const s = conta(iso); return s.t > 0 && s.f === s.t; };
  let serie = 0, d = oggi;
  if (!pieno(d)) d = addGiorni(d, -1);
  while (d >= INIZIO && pieno(d) && serie < 3650) { serie++; d = addGiorni(d, -1); }
  const settimana = [];
  for (let i = 6; i >= 0; i--) { const iso = addGiorni(oggi, -i), s = conta(iso); settimana.push({ data: iso, pct: s.t ? Math.round(s.f * 100 / s.t) : null }); }
  const s = conta(oggi);
  const libro = libri.filter(([, b]) => b && b.stato === 'lettura').sort((a, b) => (b[1].agg || 0) - (a[1].agg || 0))[0];
  return { data: oggi, fatti: s.f, totale: s.t, pct: s.t ? Math.round(s.f * 100 / s.t) : 0, serie, voci: voci(oggi), settimana, libro: libro ? String(libro[1].titolo || '').slice(0, 80) : null };
}
