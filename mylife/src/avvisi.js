// MyLife · notifiche dell'app per iPhone.
// L'app chiede qui il piano dei prossimi giorni e lo programma sul telefono: poi le notifiche arrivano anche senza rete.
//   GET  /api/notifiche/piano[?attive=1]   {voci: [{id, titolo, testo, data, ora, url, cat}], fatti: [id]}
//        attive=1: l'app ha il permesso di mostrarle, quindi le notifiche web (src/notifiche.js) tacciono
//   POST /api/spunta {id: '<data>.<obiettivo>', azione: 'fatta' | 'salta' | 'togli'}   dai tasti delle notifiche e dai widget
import { caricaObiettivi, oggiRoma, giornataDi, daRicordare, segnaFatto, leggi, scrivi, tutti, addGiorni } from './promemoria.js';

const GIORNI = 4, MASSIMO = 56; // iOS ne tiene al più 64 per app
export const AVVISI = { mattina: '07:30', sera: '22:00' };
const elenco = l => l.length < 3 ? l.join(' e ') : `${l.slice(0, 2).join(', ')} e ${l.length === 3 ? l[2] : `altre ${l.length - 2} cose`}`;

export async function pianoAvvisi(env, url) {
  const db = env.DB, oggi = oggiRoma();
  if (url.searchParams.get('attive') === '1') await scrivi(db, 'segreti', 'nativa', { t: Date.now() });
  const [imp, prom, scadenze] = await Promise.all([leggi(db, 'impostazioni', 'notifiche'), leggi(db, 'impostazioni', 'promemoria'), tutti(db, 'scadenze')]);
  const ore = { ...AVVISI, ...imp }, voci = new Map(), fatti = [];
  const metti = v => { if (!voci.has(v.id)) voci.set(v.id, v); };
  for (let i = 0; i < GIORNI; i++) {
    const iso = addGiorni(oggi, i), { giornata, sess } = await giornataDi(env, url, iso);
    const nome = v => v.g.legame === 'allenamento' && sess ? sess.nome : v.g.n;
    const manca = giornata.voci.filter(v => !v.fatto && !v.saltato);
    if (!i) for (const v of giornata.voci) if (v.fatto || v.saltato) fatti.push(`${iso}.${v.id}`);
    if (ore.mattina && giornata.voci.length) metti({ id: `${iso}.mattina`, titolo: 'La tua giornata', testo: elenco(giornata.voci.map(nome)) + '.', data: iso, ora: ore.mattina, url: '/#/', cat: 'apri' });
    if (ore.sera && manca.length) metti({ id: `${iso}.sera`, titolo: manca.length === 1 ? 'Ti manca una cosa' : `Ti mancano ${manca.length} cose`, testo: elenco(manca.map(nome)) + '.', data: iso, ora: ore.sera, url: '/#/', cat: 'apri' });
    for (const p of await daRicordare(env, url, iso, false)) {
      if (p.id.startsWith('scad.')) continue;
      metti({ id: p.id, titolo: p.titolo, testo: p.testo || '', data: p.data, ora: p.ora, url: p.url || '/#/', cat: p.cat || 'apri' });
    }
  }
  if (!((prom && prom.spenti) || {}).scadenze) {
    const ora = ((prom && prom.orari) || {}).scadenze || '09:00', fine = addGiorni(oggi, GIORNI - 1);
    for (const [id, s] of scadenze) for (const [n, t] of [[7, 'Tra una settimana.'], [3, 'Tra tre giorni.'], [1, 'Domani.'], [0, 'Scade oggi.']]) {
      if (s.fatto || !s.data) break;
      const d = addGiorni(s.data, -n);
      if (d >= oggi && d <= fine) metti({ id: `scad.${id}.${n}`, titolo: s.titolo, testo: t, data: d, ora, url: '/#/lavoro', cat: 'apri' });
    }
  }
  return { voci: [...voci.values()].sort((a, b) => (a.data + a.ora).localeCompare(b.data + b.ora)).slice(0, MASSIMO), fatti };
}

export async function spunta(req, env, json) {
  let q;
  try { q = JSON.parse((await req.text()).slice(0, 300)); } catch { return json({ errore: 'JSON non valido' }, 400); }
  const m = /^(\d{4}-\d{2}-\d{2})\.([A-Za-z0-9_]+)(?:\.\d+)?$/.exec((q && q.id) || '');
  if (!m || !['fatta', 'salta', 'togli'].includes(q.azione)) return json({ errore: 'richiesta non valida' }, 400);
  const [, iso, h] = m, oggi = oggiRoma();
  // un'azione può arrivare in ritardo (telefono senza rete), ma non da un altro mese; e l'obiettivo deve esistere
  if (iso < addGiorni(oggi, -14) || iso > addGiorni(oggi, 1)) return json({ errore: 'giorno non valido' }, 400);
  if (!(await caricaObiettivi(env.DB)).some(g => g.id === h)) return json({ errore: 'obiettivo sconosciuto' }, 404);
  if (q.azione === 'fatta') return json({ ok: await segnaFatto(env.DB, `${iso}.${h}`) });
  const g = (await leggi(env.DB, 'giorni', iso)) || {};
  if (q.azione === 'salta') g.saltati = { ...g.saltati, [h]: true };
  else { g.abitudini = { ...g.abitudini, [h]: false }; if (g.misure && g.misure[h]) g.misure = { ...g.misure, [h]: 0 }; }
  await scrivi(env.DB, 'giorni', iso, g);
  return json({ ok: true });
}
