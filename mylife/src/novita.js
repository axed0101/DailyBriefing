// MyLife · le modifiche da un certo momento, in una sola richiesta: l'app non riscarica tutto a ogni apertura.
//   GET /api/novita?da=<ms>&gen=<n>&cols=giorni,diario,…
//   → {ora, gen, tutto, items: [{c, id, d}], tolti: [{c, id}]}   tutto = da=0 o dati ripristinati da una copia
export async function apiNovita(url, env, json) {
  const cols = (url.searchParams.get('cols') || '').split(',').filter(c => /^[a-z]{2,20}$/.test(c) && c !== 'segreti').slice(0, 30);
  if (!cols.length) return json({ errore: 'raccolte mancanti' }, 400);
  const ora = Date.now(), posti = cols.map((_, i) => `?${i + 2}`).join(',');
  const r = await env.DB.prepare("SELECT data FROM docs WHERE col = 'segreti' AND id = 'gen'").first(), gen = r ? JSON.parse(r.data).n : 0;
  let da = Number(url.searchParams.get('da')) || 0;
  if (Number(url.searchParams.get('gen')) !== gen) da = 0;
  const [items, tolti] = await env.DB.batch([
    env.DB.prepare(`SELECT col, id, data FROM docs WHERE updated >= ?1 AND col IN (${posti})`).bind(da, ...cols),
    env.DB.prepare(`SELECT col, id FROM tolti WHERE t >= ?1 AND col IN (${posti})`).bind(da, ...cols),
  ]);
  return json({ ora, gen, tutto: !da, items: items.results.map(x => ({ c: x.col, id: x.id, d: JSON.parse(x.data) })), tolti: da ? tolti.results.map(x => ({ c: x.col, id: x.id })) : [] });
}
/* dopo un ripristino le date dei documenti tornano indietro: tutti i telefoni devono riscaricare */
export const nuovaGenerazione = db => db.prepare(`INSERT INTO docs (col, id, data, updated) VALUES ('segreti', 'gen', ?1, ?2) ON CONFLICT(col, id) DO UPDATE SET data = excluded.data`).bind(JSON.stringify({ n: Date.now() }), Date.now());
