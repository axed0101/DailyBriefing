#!/usr/bin/env bash
# Prepara la cartella dist/ pubblicata dal Worker MyLife:
#   dist/            l'app MyLife (mylife/public)
#   dist/briefing/   il briefing mattutino così com'è nel repository, con le foto
# Uso (dalla radice del repository):  bash mylife/costruisci.sh [--senza-foto]
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/briefing/data
cp -r mylife/public/. dist/
# i soli titoli delle sessioni di allenamento, per il server: il programma intero è troppo pesante da leggere a ogni richiesta
python3 -c "
import json
p=json.load(open('dist/piano-allenamento.json',encoding='utf-8'))
json.dump({'settimane':[{'giorni':[{'titolo':g['titolo']} if g else None for g in s['giorni']]} for s in p['settimane']]},open('dist/sessioni.json','w',encoding='utf-8'),ensure_ascii=False)"
# versione dell'app: quando cambia, MyLife si ricarica da sola
printf '{"v":"%s"}
' "$(find mylife/public mylife/src mylife/ritorno-briefing.html -type f | sort | xargs cat | sha1sum | cut -c1-12)" > dist/versione.json
# il briefing: tutti i file della pagina, senza toccare i sorgenti
cp index.html manifest.webmanifest dist/briefing/
[ -f sw.js ] && cp sw.js dist/briefing/
cp -r icons dist/briefing/
cp data/*.json data/*.txt dist/briefing/data/
if [ "${1:-}" != "--senza-foto" ]; then
  python3 scripts/aggiungi_foto.py dist/briefing
fi
# pulsante "‹" per tornare a MyLife, aggiunto solo alla copia pubblicata
python3 - <<'PY'
p = 'dist/briefing/index.html'
s = open(p, encoding='utf-8').read()
snip = open('mylife/ritorno-briefing.html', encoding='utf-8').read()
i = s.rfind('</body>')
s = s[:i] + snip + s[i:] if i >= 0 else s + snip
open(p, 'w', encoding='utf-8').write(s)
PY
# copia offline del briefing: nella copia pubblicata il suo service worker non deve cancellare quella di MyLife,
# e si aggiorna anche quando apro MyLife (messaggio "prepara"), non solo quando apro il briefing
if [ -f dist/briefing/sw.js ]; then
python3 - <<'PY'
p = 'dist/briefing/sw.js'
s = open(p, encoding='utf-8').read()
vecchio = 'if (!keep.includes(k)) await caches.delete(k);'
if vecchio in s:
    s = s.replace(vecchio, "if (k.startsWith('briefing-') && !keep.includes(k)) await caches.delete(k);")
else:
    print('ATTENZIONE: sw.js del briefing cambiato, controllare che non cancelli la copia di MyLife')
s += """
self.addEventListener('message', e => {
  if (e.data !== 'prepara') return;
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    for (const u of ['./', 'data/oggi.json']) {
      try {
        const r = await fetch(new Request(u, {cache: 'no-cache'}));
        if (!r.ok || r.redirected) continue;
        await c.put(u, r.clone());
        if (u === 'data/oggi.json') await cacheImages(await r.json());
      } catch (x) {}
    }
  })());
});
"""
open(p, 'w', encoding='utf-8').write(s)
PY
fi
echo "dist pronto: $(find dist -type f | wc -l) file"
