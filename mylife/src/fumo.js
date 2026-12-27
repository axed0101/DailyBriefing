// MyLife · Fumo: le sigarette di ogni giorno (raccolta "fumo", un documento per giorno).
//   {s: {<id>: 'HH:MM', …}, libero: true|false}   libero manca = vale l'abitudine della settimana
// Il limite sta in impostazioni/fumo (regole in public/regole.js, FUMO).
// App e widget possono aggiungere nello stesso momento: qui si cambia una voce alla volta dentro il documento,
// mai il documento intero, così nessuno cancella le sigarette dell'altro. Rimandare la stessa voce non la conta due volte.
//
//   GET  /api/fumo                  il conto di oggi, per il widget
//   POST /api/fumo {data, k, v}     k = 's:<id>' con v = 'HH:MM' (null la toglie), oppure k = 'libero' con v = true | false | null
import REGOLE from '../public/regole.js';
import { oggiRoma } from './promemoria.js';

const { FUMO } = REGOLE;

async function stato({ DB: db, FUSO }) {
  const oggi = oggiRoma(FUSO), domani = new Date(Date.parse(oggi + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
  const r = await db.prepare("SELECT col, id, data FROM docs WHERE (col = 'fumo' AND id IN (?1, ?2)) OR (col = 'impostazioni' AND id = 'fumo')").bind(oggi, domani).all();
  const di = (col, id) => { const x = r.results.find(y => y.col === col && y.id === id); return x ? JSON.parse(x.data) : null; };
  const imp = di('impostazioni', 'fumo'), g = di('fumo', oggi);
  const giorno = iso => ({ limite: FUMO.limite(imp, iso), libero: FUMO.libero(imp, di('fumo', iso), iso) });
  return { data: oggi, n: FUMO.quante(g), ultima: FUMO.orari(g).pop() || null, ...giorno(oggi), domani: giorno(domani) };
}

export async function apiFumo(req, env, json) {
  if (req.method === 'GET') return json(await stato(env));
  if (req.method !== 'POST') return json({ errore: 'metodo non ammesso' }, 405);
  let q;
  try { q = JSON.parse((await req.text()).slice(0, 500)); } catch { return json({ errore: 'JSON non valido' }, 400); }
  const { data, k, v } = q || {}, m = /^s:([A-Za-z0-9-]{4,40})$/.exec(k || '');
  const buono = /^\d{4}-\d{2}-\d{2}$/.test(data || '') && (m ? v === null || /^([01]\d|2[0-3]):[0-5]\d$/.test(v) : k === 'libero' && [true, false, null].includes(v));
  if (!buono) return json({ errore: 'richiesta non valida' }, 400);
  const dove = m ? `$.s."${m[1]}"` : '$.libero', ora = Date.now();
  if (v === null) await env.DB.prepare("UPDATE docs SET data = json_remove(data, ?2), updated = ?3 WHERE col = 'fumo' AND id = ?1").bind(data, dove, ora).run();
  else await env.DB.prepare(`INSERT INTO docs (col, id, data, updated) VALUES ('fumo', ?1, json_set('{"s":{}}', ?2, json(?3)), ?4)
    ON CONFLICT(col, id) DO UPDATE SET data = json_set(docs.data, ?2, json(?3)), updated = excluded.updated`).bind(data, dove, JSON.stringify(v), ora).run();
  return json(await stato(env));
}
