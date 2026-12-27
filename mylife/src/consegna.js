// MyLife · consegna di dati preparati fuori (per esempio una stagione già scritta altrove) senza metterli in chiaro nel codice, che è pubblico.
//   1. GET /consegna.pub dà una chiave pubblica; quella privata nasce e resta nel database del sito (segreti/consegna)
//   2. chi prepara i dati li cifra con quella chiave e mette il file cifrato in public/consegne/<nome>.json
//   3. il controllo ogni 5 minuti lo apre e aggiunge i documenti che mancano, una volta sola. Non sovrascrive mai niente
import { leggi, scrivi } from './promemoria.js';

const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), da64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const EC = { name: 'ECDH', namedCurve: 'P-256' };
export const CONSEGNE = ['stagione-2026', 'proposta-2027'];

async function chiave(env) {
  let k = await leggi(env.DB, 'segreti', 'consegna');
  if (!k) {
    const c = await crypto.subtle.generateKey(EC, true, ['deriveBits']);
    k = { priv: await crypto.subtle.exportKey('jwk', c.privateKey), pub: b64(await crypto.subtle.exportKey('raw', c.publicKey)) };
    await env.DB.prepare("INSERT OR IGNORE INTO docs (col, id, data, updated) VALUES ('segreti', 'consegna', ?, ?)").bind(JSON.stringify(k), Date.now()).run();
    k = await leggi(env.DB, 'segreti', 'consegna'); // se due richieste insieme, vale la prima
  }
  return k;
}
export const chiaveConsegna = async env => ({ pub: (await chiave(env)).pub, arrivate: Object.keys((await leggi(env.DB, 'segreti', 'consegnate')) || {}) });

export async function apri(priv, m) {
  const mia = await crypto.subtle.importKey('jwk', priv, EC, false, ['deriveBits']), sua = await crypto.subtle.importKey('raw', da64(m.pub), EC, false, []);
  const s = await crypto.subtle.importKey('raw', await crypto.subtle.deriveBits({ name: 'ECDH', public: sua }, mia, 256), 'HKDF', false, ['deriveKey']);
  const k = await crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: da64(m.sale), info: new TextEncoder().encode('mylife-consegna') }, s, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: da64(m.iv) }, k, da64(m.dati))));
}

export async function consegna(env) {
  const fatte = (await leggi(env.DB, 'segreti', 'consegnate')) || {};
  for (const nome of CONSEGNE) {
    if (fatte[nome]) continue;
    const r = await env.ASSETS.fetch(new Request(`https://mylife/consegne/${nome}.json`));
    if (!r.ok) continue;
    const k = await leggi(env.DB, 'segreti', 'consegna');
    if (!k) continue;
    const dati = await apri(k.priv, await r.json()); // {raccolta: {id: documento}}
    const righe = [];
    for (const [col, docs] of Object.entries(dati)) for (const [id, d] of Object.entries(docs)) righe.push([col, id, d]);
    // una fattura che c'era già (stesso importo, stesso anno) si completa invece di raddoppiarla: quello che c'è resta com'è
    const gia = (await env.DB.prepare("SELECT id, data FROM docs WHERE col = 'fatture'").all()).results.map(x => [x.id, JSON.parse(x.data)]), usate = new Set();
    for (const x of righe) if (x[0] === 'fatture') {
      const g = gia.find(([id, f]) => !usate.has(id) && !id.startsWith('x') && +f.importo === +x[2].importo && (f.data || '').slice(0, 4) === x[2].data.slice(0, 4));
      if (g) { usate.add(g[0]); x[1] = g[0]; x[2] = { ...x[2], ...g[1] }; x[3] = true; }
    }
    const ora = Date.now();
    await env.DB.batch([
      env.DB.prepare("INSERT OR IGNORE INTO docs (col, id, data, updated) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), ?2 FROM json_each(?1)").bind(JSON.stringify(righe.filter(x => !x[3]).map(x => [x[0], x[1], JSON.stringify(x[2])])), ora),
      env.DB.prepare("INSERT INTO docs (col, id, data, updated) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), ?2 FROM json_each(?1) WHERE true ON CONFLICT(col, id) DO UPDATE SET data = excluded.data, updated = excluded.updated").bind(JSON.stringify(righe.filter(x => x[3]).map(x => [x[0], x[1], JSON.stringify(x[2])])), ora),
    ]);
    await scrivi(env.DB, 'segreti', 'consegnate', { ...fatte, [nome]: ora });
    console.log('consegna:', nome, righe.length);
  }
}
