// MyLife · l'archivio in memoria su cui lavorano i comandi (public/comandi.js) quando li esegue il server.
// Si leggono i documenti una volta, si cambiano qui, e alla fine si salvano solo le modifiche.
import REGOLE from '../public/regole.js';
import { sessioneDi, titoloSess } from './promemoria.js';

const ogg = x => x && typeof x === 'object' && !Array.isArray(x);
export function unisci(a, p) {
  const r = { ...a };
  for (const k of Object.keys(p)) if (p[k] === null) delete r[k]; else r[k] = ogg(p[k]) ? unisci(ogg(r[k]) ? r[k] : {}, p[k]) : p[k];
  return r;
}

/* righe: [{col, id, data (testo JSON)}] */
export function archivio(righe, { oggi, ora, piano }) {
  const testi = {}, letti = {}, cambi = [], prima = new Map();
  for (const r of righe) (testi[r.col] ||= {})[r.id] = r.data;
  const apri = (col, id) => { // i documenti si aprono solo se servono
    const c = letti[col] ||= {};
    if (!(id in c)) { const t = (testi[col] || {})[id]; if (t === undefined) return undefined; c[id] = JSON.parse(t); }
    return c[id];
  };
  const ricorda = (col, id) => { const k = `${col}/${id}`; if (!prima.has(k)) prima.set(k, apri(col, id) ?? null); };
  const metti = (col, id, v) => { ricorda(col, id); (letti[col] ||= {})[id] = v; (testi[col] ||= {})[id] = ''; };
  const imp = id => apri('impostazioni', id);
  const A = {
    oggi, ora, cambi, prima,
    get: apri,
    all: col => Object.fromEntries(Object.keys(testi[col] || {}).map(id => [id, apri(col, id)])),
    put(col, id, v) { metti(col, id, v); cambi.push({ col, id, v }); },
    del(col, id) { ricorda(col, id); delete (letti[col] || {})[id]; delete (testi[col] || {})[id]; cambi.push({ col, id, via: true }); },
    patch(iso, p) { metti('giorni', iso, unisci(apri('giorni', iso), p)); cambi.push({ col: 'giorni', id: iso, patch: p }); },
    fumo(iso, k, v) { const p = k.startsWith('s:') ? { s: { [k.slice(2)]: v } } : { [k]: v }; metti('fumo', iso, unisci({ s: {}, ...apri('fumo', iso) }, p)); cambi.push({ col: 'fumo', id: iso, patch: p }); },
    sessione(iso) { const s = sessioneDi(iso, piano, imp('allenamento') || {}); return s ? { k: s.k, n: titoloSess(s) } : null; },
    giornata(iso) {
      const s = sessioneDi(iso, piano, imp('allenamento') || {});
      const l = (A.lista ||= Object.keys(testi.obiettivi || {}).length ? Object.entries(A.all('obiettivi')).map(([id, g]) => ({ ...g, id })) : REGOLE.daVecchie(imp('obiettivi'), imp('promemoria')));
      return REGOLE.giornata(l, iso, { giorno: apri('giorni', iso), diario: !!(testi.diario || {})[iso] || !!(letti.diario || {})[iso], palestra: s === undefined ? undefined : !!s, bordo: REGOLE.aBordo(imp('bordo'), iso) });
    },
  };
  return A;
}
