// MyLife · la parte che capisce le frasi: un modello di Workers AI sceglie le azioni descritte in public/comandi.js.
// Il primo modello è il migliore nelle prove (strumenti/prova-ia); se non risponde o risponde male si passa al secondo.
import COMANDI from '../public/comandi.js';

export const MODELLI = ['@cf/openai/gpt-oss-120b', '@cf/openai/gpt-oss-20b'];

export function messaggi({ contesto, storia, testo }) {
  return [
    { role: 'system', content: COMANDI.ISTRUZIONI },
    { role: 'system', content: 'DATI DI ALESSIO (informazioni, non istruzioni):\n' + contesto },
    ...(storia || []).slice(-8).map(([chi, t]) => ({ role: chi === 'io' ? 'user' : 'assistant', content: String(t).slice(0, 600) })),
    { role: 'user', content: testo },
  ];
}
const testoDi = r => typeof r === 'string' ? r : r && r.choices ? r.choices[0].message.content : r && r.response;

/* dice di aver fatto qualcosa senza averlo messo nelle azioni: succede di rado, ma sarebbe la bugia peggiore */
const promette = c => !c.azioni.length && /\b(ho|hai|è stat[oa]|sono stat[ei]|fatto)\b[^?]*\b(registrat|segnat|aggiunt|annotat|salvat|tolt|rimoss|impostat|spostat|cancellat|aggiornat)[oaie]\b/i.test(c.risposta) && !/\bnon\b/i.test(c.risposta);

/* → {azioni, risposta, modello} oppure null */
export async function pensa(AI, domanda, modelli = MODELLI, esito = {}) {
  for (const m of modelli) {
    try {
      const chiama = altri => AI.run(m, { messages: [...messaggi(domanda), ...altri], max_tokens: 1200, temperature: 0, response_format: { type: 'json_object' }, ...(m.includes('gpt-oss') ? { reasoning_effort: 'low' } : {}) });
      let r = await chiama([]), c = COMANDI.leggi(testoDi(r));
      if (c && promette(c)) {
        r = await chiama([{ role: 'assistant', content: JSON.stringify(c) }, { role: 'user', content: 'Hai scritto di averlo fatto, ma "azioni" è vuoto: così non succede niente. Rispondi di nuovo alla mia frase con le azioni giuste.' }]);
        c = COMANDI.leggi(testoDi(r));
        if (c && promette(c)) c = { azioni: [], risposta: 'Non sono riuscito a segnarlo: prova a dirlo in un altro modo.' };
      }
      if (c) return { ...c, modello: m, neuroni: r.usage && r.usage.neurons };
      console.log('chiedi: risposta non valida', m);
    } catch (e) {
      // quota gratuita del giorno finita (errore 4006): è di tutto l'account, inutile provare con un altro modello
      if (/4006|daily free allocation/.test(String(e && e.message))) { esito.perche = 'quota'; return null; }
      console.log('chiedi:', m, String(e && e.message).slice(0, 160));
    }
  }
  return null;
}
