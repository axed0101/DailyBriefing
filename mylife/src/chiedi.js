// MyLife · «Chiedi»: comandi e domande a parole.
//   POST /api/chiedi {testo, storia: [['io'|'lei', frase], …], contesto}   dall'app → {azioni, risposta}: le esegue l'app, così si possono annullare
//   POST /api/chiedi {testo, storia, esegui: true}                          da Siri  → {testo, domanda}: le esegue il server
// Con il modello non disponibile (quota finita, prove in locale) risponde 503 e l'app usa il riconoscimento semplice.
import COMANDI from '../public/comandi.js';
import { archivio } from './archivio.js';
import { pensa } from './pensa.js';
import { adessoRoma, addGiorni, caricaPiano, leggi, scrivi } from './promemoria.js';

const FERME = ['obiettivi', 'impostazioni', 'scadenze', 'promemoria', 'fatture', 'traguardi', 'libri', 'navigazioni', 'uscite', 'provvigioni', 'stagioni'], AL_GIORNO = ['giorni', 'fumo', 'salute', 'diario'];
const MINUTI_ANNULLA = 30;

async function apriArchivio(env, url) {
  const { iso, hm } = adessoRoma(0, env.FUSO), q = l => l.map(c => `'${c}'`).join(',');
  const [r, piano] = await Promise.all([
    env.DB.prepare(`SELECT col, id, data FROM docs WHERE col IN (${q(FERME)}) OR (col IN (${q(AL_GIORNO)}) AND id >= ?1)`).bind(addGiorni(iso, -400)).all(), caricaPiano(env, url)]);
  return archivio(r.results, { oggi: iso, ora: hm, piano });
}

async function salva(env, A) {
  if (!A.cambi.length) return;
  const ora = Date.now(), db = env.DB;
  const docs = [...A.prima].map(([k, v]) => [...k.split('/'), v]);
  await db.batch([
    ...A.cambi.flatMap(c => c.via
      ? [db.prepare('DELETE FROM docs WHERE col = ? AND id = ?').bind(c.col, c.id), db.prepare('INSERT INTO tolti (col, id, t) VALUES (?, ?, ?) ON CONFLICT(col, id) DO UPDATE SET t = excluded.t').bind(c.col, c.id, ora)]
      : c.patch
        ? [db.prepare("INSERT INTO docs (col, id, data, updated) VALUES (?1, ?2, json_patch('{}', ?3), ?4) ON CONFLICT(col, id) DO UPDATE SET data = json_patch(docs.data, ?3), updated = excluded.updated").bind(c.col, c.id, JSON.stringify(c.patch), ora)]
        : [db.prepare('INSERT INTO docs (col, id, data, updated) VALUES (?, ?, ?, ?) ON CONFLICT(col, id) DO UPDATE SET data = excluded.data, updated = excluded.updated').bind(c.col, c.id, JSON.stringify(c.v), ora)]),
  ]);
  if (!A.annullato) await scrivi(db, 'segreti', 'annulla', { t: ora, docs });
}

export async function apiChiedi(req, env, url, json) {
  let q;
  try { q = JSON.parse((await req.text()).slice(0, 40000)); } catch { return json({ errore: 'JSON non valido' }, 400); }
  const testo = String((q && q.testo) || '').trim().slice(0, 500);
  if (!testo) return json({ errore: 'manca il testo' }, 400);
  const storia = Array.isArray(q.storia) ? q.storia.filter(x => Array.isArray(x) && typeof x[1] === 'string').slice(-8) : [];
  const esito = {}, chiedi = async contesto => env.AI ? pensa(env.AI, { contesto, storia, testo }, undefined, esito) : null;
  if (!q.esegui) {
    const r = await chiedi(String(q.contesto || '').slice(0, 12000));
    return r ? json({ azioni: r.azioni, risposta: r.risposta }) : json({ errore: 'assistente non disponibile', perche: esito.perche || 'guasto' }, 503);
  }
  const A = await apriArchivio(env, url), ultimo = await leggi(env.DB, 'segreti', 'annulla');
  A.annulla = () => {
    if (!ultimo || !ultimo.docs || Date.now() - ultimo.t > MINUTI_ANNULLA * 60e3) return false;
    for (const [col, id, v] of ultimo.docs) if (v === null) A.del(col, id); else A.put(col, id, v);
    A.annullato = true;
    return true;
  };
  const r = COMANDI.semplice(A, testo) || await chiedi(COMANDI.contesto(A));
  if (!r) return json({ testo: COMANDI.scusa(esito.perche || 'guasto', env.FUSO || 'Europe/Rome'), domanda: false, cambiato: false }); // Siri lo legge così com'è
  const e = COMANDI.esegui(A, r.azioni.filter(x => !['apri', 'timer'].includes(x.fai)));
  await salva(env, A);
  if (A.annullato) await scrivi(env.DB, 'segreti', 'annulla', { t: 0 });
  const solo = r.azioni.length && r.azioni.every(x => ['apri', 'timer'].includes(x.fai));
  return json({ testo: [e.testo, r.azioni.length && e.testo ? '' : r.risposta].filter(Boolean).join('\n') || (solo ? 'Questo si fa aprendo l\'app.' : 'Fatto.'), domanda: !r.azioni.length && /\?\s*$/.test(r.risposta), cambiato: !!A.cambi.length });
}
