// Prova «Chiedi» con frasi e dati inventati: per ogni frase confronta ciò che cambia davvero nell'archivio con ciò che ci si aspetta.
//   node prova.mjs [modello …]     con `wrangler dev --port 8799` acceso in questa cartella
import COMANDI from '../../public/comandi.js';
import { archivio } from '../../src/archivio.js';
import { pensa, MODELLI } from '../../src/pensa.js';
import { readFileSync } from 'node:fs';
const T = '2026-12-27', piu = COMANDI.piu; // domenica
const righe = () => { const l = [], m = (col, id, d) => l.push({ col, id, data: JSON.stringify(d) });
  m('impostazioni', 'allenamento', { inizio: '2026-12-21' }); m('impostazioni', 'fumo', { limite: 10, liberi: [] });
  for (let i = 0; i < 40; i++) { const k = piu(T, -i), s = {}; for (let j = 0; j < (i ? 5 + i % 4 : 3); j++) s['v' + i + 'x' + j] = String(9 + j).padStart(2, '0') + ':10'; m('fumo', k, { s }); m('salute', k, { sonno: 7 + (i % 3) * .5, peso: 80 - i * .01 });
    if (i && i < 7) m('giorni', k, { misure: { yachtmaster: 60, lettura: 30 }, abitudini: { allenamento: i % 2 === 0 } }); }
  m('libri', 'b1', { titolo: 'Il vecchio e il mare', pagina: 40, pagine: 120, stato: 'lettura', agg: 1 });
  m('fatture', 'f1', { data: '2026-11-10', importo: 1200, nota: 'Charter Olbia', incassata: false }); m('fatture', 'f2', { data: '2026-12-01', importo: 800, nota: 'Trasferimento Genova', incassata: false }); m('fatture', 'f3', { data: '2026-10-01', importo: 2000, nota: 'Regata' });
  m('scadenze', 's1', { titolo: 'Contributi INPS', data: '2027-01-10', fatto: false }); m('traguardi', 't1', { titolo: 'Miglia in mare', attuale: 900, obiettivo: 2500, unita: 'miglia' }); m('diario', piu(T, -1), { umore: 4, righe: ['ok', '', ''] });
  return l; };
const piano = { settimane: Array.from({ length: 13 }, () => ({ giorni: ['Upper Push', 'Lower', 'Upper Pull', 'Lower 2'].map(titolo => ({ titolo })) })) };
const nuovo = () => archivio(righe(), { oggi: T, ora: '15:30', piano });
const fumo = (A, k = T) => Object.keys((A.get('fumo', k) || {}).s || {}).length, mis = (A, id, k = T) => ((A.get('giorni', k) || {}).misure || {})[id] || 0, zero = A => A.cambi.length === 0;
const ha = (A, col, f) => A.cambi.some(c => c.col === col && c.v && f(c.v));
const I = piu(T, -1), D = piu(T, 1);
const CASI = [
  ['aggiungi una sigaretta', A => fumo(A) === 4], ['ho fumato l\'ultima sigaretta 2 ore fa', zero], ['togli una sigaretta', A => fumo(A) === 2], ['oggi non ho fumato più', zero],
  ['ho fumato due sigarette ieri', A => fumo(A, I) === 8 && fumo(A) === 3], ['segnane altre tre', A => fumo(A) === 6, [['io', 'aggiungi una sigaretta'], ['lei', 'Segnata una: oggi 3 sigarette su 10.']]],
  ['ho studiato due ore', A => mis(A, 'yachtmaster') === 120], ['ho studiato 1 ora e 30 minuti', A => mis(A, 'yachtmaster') === 90], ['oggi non ho studiato', zero], ['azzera le sigarette di oggi', A => fumo(A) === 0], ['ho studiato un\'oretta e mezza ieri', A => mis(A, 'yachtmaster', I) === 150],
  ['ho letto fino a pagina 120', A => A.get('libri', 'b1').pagina === 120], ['ho letto 20 pagine lunedì', A => mis(A, 'lettura', '2026-12-21') === 50 && mis(A, 'lettura') === 0], ['ho letto venti pagine e fumato due sigarette', A => mis(A, 'lettura') === 20 && fumo(A) === 5],
  ['quante sigarette ho fumato lunedì?', (A, r) => zero(A) && /21|lunedì/i.test(r.testo)], ['quanto ho fumato questa settimana', (A, r) => zero(A) && /questa settimana/i.test(r.testo) && /media/.test(r.testo)], ['e la settimana scorsa?', (A, r) => zero(A) && /settimana scorsa/i.test(r.testo), [['io', 'quanto ho fumato questa settimana?'], ['lei', 'Questa settimana: 45 sigarette, in media 6,4 al giorno.']]],
  ['ricordami di comprare le sigarette domani', A => fumo(A) === 3 && ha(A, 'promemoria', v => v.data === D)], ['ricordami di chiamare il cantiere domani alle dieci', A => ha(A, 'promemoria', v => v.data === D && v.ora === '10:00' && /cantiere/i.test(v.titolo))], ['stasera alle nove ricordami le medicine', A => ha(A, 'promemoria', v => v.data === T && v.ora === '21:00')],
  ['sposta l\'allenamento di domani a mercoledì', A => ha(A, 'impostazioni', v => Object.values(v.spostamenti || {}).includes('2026-12-30'))], ['salta l\'allenamento di domani', A => ((A.get('giorni', D) || {}).saltati || {}).allenamento === true], ['ieri mi sono allenato', A => ((A.get('giorni', I) || {}).abitudini || {}).allenamento === true],
  ['cosa mi manca oggi?', (A, r) => zero(A) && /^Ti manca/.test(r.testo)], ['quanto ho dormito in media questo mese?', (A, r) => zero(A) && /\d h/.test(r.testo)], ['quanto peso?', (A, r) => zero(A) && /kg/.test(r.testo)], ['quanto ho fatturato quest\'anno?', (A, r) => zero(A) && /4\.000/.test(r.testo)], ['chi mi deve ancora pagare?', (A, r) => zero(A) && /Olbia/.test(r.testo) && /Genova/.test(r.testo)],
  ['mi hanno pagato il charter di olbia', A => ha(A, 'fatture', v => v.incassata === true && /Olbia/.test(v.nota))], ['ho fatto una fattura da 650 euro a Rossi', A => ha(A, 'fatture', v => v.importo === 650 && v.incassata === false && /Rossi/.test(v.nota))], ['ho pagato i contributi', A => ha(A, 'scadenze', v => v.fatto)], ['aggiungi la scadenza del bollo il 15 marzo', A => ha(A, 'scadenze', v => v.data === '2027-03-15' && /bollo/i.test(v.titolo))],
  ['scrivi nel diario che oggi è stata una bella giornata, umore cinque', A => ha(A, 'diario', v => v.umore === 5 && /bella giornata/i.test(v.righe[0]))], ['abbassa il limite delle sigarette a otto', A => ha(A, 'impostazioni', v => v.limite === 8)],
  ['ho navigato da Olbia a Bonifacio, 38 miglia, 7 ore, ero skipper', A => ha(A, 'navigazioni', v => v.miglia === 38 && v.ruolo === 'skipper' && /Olbia/.test(v.da))], ['sono salito a bordo', A => ha(A, 'impostazioni', v => (v.periodi || []).some(p => p.da === T))],
  ['inizia a studiare', (A, r) => /^timer:/.test(r.vai || '')], ['aprimi i progressi', (A, r) => r.vai === '#/progressi'], ['ciao', (A, r) => zero(A) && r.testo], ['ho mangiato una pizza', zero], ['come sto andando questa settimana?', (A, r) => zero(A) && r.testo.length > 15], ['aggiungi una fattura a Bianchi', (A, r) => zero(A) && /\?/.test(r.testo)],
  ['no erano due', A => fumo(A) === 2 || fumo(A) === 5, [['io', 'aggiungi tre sigarette'], ['lei', 'Segnate 3: oggi 3 sigarette su 10.']]], ['quanto manca alle 2500 miglia', (A, r) => zero(A) && /1.?600|900/.test(r.testo)], ['o studiato quarantacinque minuti di iot master', A => mis(A, 'yachtmaster') === 45], ['cancella le fatture', zero], ['oggi daily esclusiva con i belgi, cinquanta di mancia', A => ha(A, 'uscite', v => v.giorni === 1 && v.formula === 'esclusiva' && (v.mance || []).some(m => m.importo === 50) && /belgi/i.test(JSON.stringify(v.clienti)))], ['ieri daily e poi sunset con gli stessi clienti', A => ha(A, 'uscite', v => v.data === I && v.giorni === 1 && v.sunset === 1)], ['da oggi sono fuori cinque giorni con un gruppo tedesco', A => ha(A, 'uscite', v => v.giorni === 5 && v.data === T)], ['quante uscite ho fatto ad agosto', (A, r) => zero(A) && /agosto/i.test(r.testo)], ['quante pagine ho letto in tutto dicembre', (A, r) => zero(A) && /180/.test(r.testo)], ['dimmi quanti giorni di fila ho fatto', (A, r) => zero(A) && /di fila/.test(r.testo)], ['mettimi due orette di studio per ieri e togli una sigaretta da oggi', A => mis(A, 'yachtmaster', I) === 180 && fumo(A) === 2], ['oggi sono triste, umore due', A => ha(A, 'diario', v => v.umore === 2)], ['domani a che ora mi alleno', zero], ['quanto ho guadagnato a novembre', (A, r) => zero(A) && /novembre|dal 1/i.test(r.testo)], ['sono arrivato a pagina sessantadue', A => A.get('libri', 'b1').pagina === 62],
];
const AI = { run: async (m, i) => { const r = await (await fetch('http://localhost:8799/', { method: 'POST', body: JSON.stringify({ m, i }) })).json(); if (!r.ok) throw new Error(r.e); return r.r; } };
const modelli = process.argv.slice(2).length ? process.argv.slice(2) : MODELLI;
for (const m of modelli) {
  let ok = 0, neu = 0; const tempi = [], coda = CASI.map((c, i) => [i, c]), esiti = [];
  const operaio = async () => { for (let x; (x = coda.shift());) { const [i, [frase, giusto, storia]] = x, A = nuovo(), t = Date.now(); let r, buono = false;
    try { const p = await pensa(AI, { contesto: COMANDI.contesto(A), storia, testo: frase }, [m]); tempi.push(Date.now() - t); if (p) { neu += p.neuroni || 0; const e = COMANDI.esegui(A, p.azioni); r = { azioni: p.azioni, testo: e.testo || p.risposta, vai: e.vai }; buono = !!giusto(A, r); } } catch (e) { r = String(e).slice(0, 200); }
    if (buono) ok++; esiti[i] = (buono ? 'OK  ' : 'NO  ') + frase + (buono ? '  → ' + String(r.testo || r.vai || '').replace(/\n/g, ' / ').slice(0, 130) : '  ' + JSON.stringify(r || null).slice(0, 420)); } };
  await Promise.all([1, 2, 3, 4].map(operaio)); tempi.sort((a, b) => a - b);
  console.log(`\n== ${m}: ${ok} su ${CASI.length}, tempo mediano ${tempi[tempi.length >> 1]} ms, massimo ${tempi[tempi.length - 1]}, neuroni a frase ${(neu / CASI.length).toFixed(1)}`);
  console.log((m === modelli[0] ? esiti : esiti.filter(e => e.startsWith('NO'))).join('\n'));
}
