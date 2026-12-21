#!/usr/bin/env bash
# Prepara la cartella dist/ pubblicata dal Worker MyLife:
#   dist/            l'app MyLife (mylife/public)
#   dist/briefing/   il briefing mattutino così com'è nel repository, con le foto
# Uso (dalla radice del repository):  bash mylife/costruisci.sh [--senza-foto]
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir -p dist/briefing/data
cp -r mylife/public/. dist/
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
echo "dist pronto: $(find dist -type f | wc -l) file"
