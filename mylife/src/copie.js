// MyLife · copie di sicurezza.
//
// Ogni notte (dopo le 3, ora di Roma) tutti i dati vengono copiati in un secondo database D1 ("mylife-copie",
// binding COPIE), separato da quello dell'app. Restano le copie degli ultimi 30 giorni e quella del primo
// di ogni mese per un anno. Prima di ripristinare si salva sempre lo stato attuale.
// Fuori dalle copie: segreti, iscrizioni alle notifiche e avvisi già mandati.
//
//   GET  /api/copie                     elenco
//   POST /api/copie                     copia adesso
//   GET  /api/copie/<id>                scarica
//   POST /api/copie/<id>/ripristina     torna a quella copia

import { nuovaGenerazione } from './novita.js';
import { adessoRoma } from './promemoria.js';

const ESCLUSE = ['segreti', 'iscrizioni', 'notificati'];
const FUORI = `col NOT IN (${ESCLUSE.map(c => `'${c}'`).join(',')})`;
const PARTE = 500_000; // caratteri per riga: D1 ne accetta 2 MB
const ID_COPIA = /^(\d{4}-\d{2}-\d{2}|mano-\d{13}|prima-\d{13})$/;

const prepara = b => b.prepare('CREATE TABLE IF NOT EXISTS copie (id TEXT NOT NULL, parte INTEGER NOT NULL, creata INTEGER NOT NULL, documenti INTEGER NOT NULL, dati TEXT NOT NULL, PRIMARY KEY (id, parte))').run();

export async function creaCopia(env, id) {
  const { results } = await env.DB.prepare(`SELECT col, id, data, updated FROM docs WHERE ${FUORI} ORDER BY col, id`).all();
  if (!results.length) return null; // archivio vuoto: non si sostituisce una copia buona con il nulla
  const parti = [];
  let righe = [], lung = 0;
  for (const r of results) {
    const t = JSON.stringify([r.col, r.id, r.data, r.updated]);
    if (lung + t.length > PARTE && righe.length) { parti.push(`[${righe.join(',')}]`); righe = []; lung = 0; }
    righe.push(t);
    lung += t.length + 1;
  }
  parti.push(`[${righe.join(',')}]`);
  const ora = Date.now(), b = env.COPIE;
  await prepara(b);
  await b.batch([
    b.prepare('DELETE FROM copie WHERE id = ?').bind(id),
    ...parti.map((p, i) => b.prepare('INSERT INTO copie (id, parte, creata, documenti, dati) VALUES (?, ?, ?, ?, ?)').bind(id, i, ora, results.length, p)),
  ]);
  return { id, creata: ora, documenti: results.length };
}

/* chiamata dal cron ogni 5 minuti: fa la copia una volta al giorno */
export async function copiaNotturna(env) {
  if (!env.COPIE) return;
  const { iso, hm } = adessoRoma();
  if (hm < '03:00') return;
  await prepara(env.COPIE);
  if (await env.COPIE.prepare('SELECT 1 FROM copie WHERE id = ? AND parte = 0').bind(iso).first()) return;
  if (!await creaCopia(env, iso)) return;
  const g = n => new Date(Date.parse(iso + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10);
  await env.COPIE.batch([
    env.COPIE.prepare("DELETE FROM copie WHERE id GLOB '[0-9]*' AND ((id < ?1 AND id NOT LIKE '%-01') OR id < ?2)").bind(g(30), g(370)),
    env.COPIE.prepare("DELETE FROM copie WHERE id GLOB '[mp]*' AND id NOT IN (SELECT id FROM copie WHERE parte = 0 AND id GLOB '[mp]*' ORDER BY creata DESC LIMIT 10)"),
  ]);
}

async function leggiParti(env, id) {
  const { results } = await env.COPIE.prepare('SELECT dati FROM copie WHERE id = ? ORDER BY parte').bind(id).all();
  return results.map(r => r.dati);
}

export async function apiCopie(req, env, id, azione, json) {
  if (!env.COPIE) return json({ errore: 'copie non ancora attive' }, 503);
  await prepara(env.COPIE);
  if (!id) {
    if (req.method === 'POST') {
      const c = await creaCopia(env, 'mano-' + Date.now());
      return c ? json(c) : json({ errore: 'non ci sono dati da copiare' }, 409);
    }
    if (req.method !== 'GET') return json({ errore: 'metodo non ammesso' }, 405);
    const { results } = await env.COPIE.prepare('SELECT id, creata, documenti FROM copie WHERE parte = 0 ORDER BY creata DESC').all();
    return json({ copie: results });
  }
  if (!ID_COPIA.test(id)) return json({ errore: 'nome non valido' }, 400);
  const parti = await leggiParti(env, id);
  if (!parti.length) return json({ errore: 'copia non trovata' }, 404);
  if (!azione && req.method === 'GET') {
    const dati = {};
    for (const p of parti) for (const [col, i, d] of JSON.parse(p)) (dati[col] ||= {})[i] = JSON.parse(d);
    return json({ copia: id, dati });
  }
  if (azione === 'ripristina' && req.method === 'POST') {
    const prima = await creaCopia(env, 'prima-' + Date.now());
    // tutto insieme: o si torna alla copia per intero, o non cambia niente
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM docs WHERE ${FUORI}`),
      ...parti.map(p => env.DB.prepare("INSERT INTO docs (col, id, data, updated) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]') FROM json_each(?)").bind(p)),
    ]);
    await nuovaGenerazione(env.DB).run();
    return json({ ok: true, prima: prima && prima.id });
  }
  return json({ errore: 'metodo non ammesso' }, 405);
}
