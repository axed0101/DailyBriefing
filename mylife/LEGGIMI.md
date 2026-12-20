# MyLife

L'app personale di Alessio: pagina iniziale a righe (Briefing, Obiettivi, Allenamento, Altro), obiettivi giornalieri con serie e calendario, studio, lavoro (logbook e partita IVA), diario serale e revisione settimanale.

## Come è fatta
- `public/`: l'app (una sola pagina, `index.html`), con il manifest e le icone per la schermata Home.
- `src/worker.js`: il Worker Cloudflare. Protegge con la password tutto il sito, briefing compreso, e salva i dati nel database D1 (`/api/docs/<raccolta>/<id>`).
- `schema.sql`: la tabella del database D1 `mylife`.
- `costruisci.sh`: prepara `dist/` con l'app in `/` e il briefing in `/briefing/` (con le foto e il pulsante ‹ per tornare a MyLife). I sorgenti del briefing non vengono toccati.
- `ritorno-briefing.html`: il pulsante ‹ aggiunto alla copia pubblicata del briefing.
- `.github/workflows/mylife.yml`: a ogni push su `main` crea il database la prima volta, pubblica il Worker e imposta la password presa dal secret `SITE_PASSWORD`.

## Collegamento con il briefing
Il briefing è servito dallo stesso indirizzo (`/briefing/`), quindi MyLife legge e scrive i capitoli completati direttamente nel suo `localStorage` (`briefing.v2`). Spuntare un capitolo nel briefing o in Obiettivi è la stessa cosa. MyLife ne tiene anche una copia nel database, per vederli da altri dispositivi.

## Provarla in locale
    bash mylife/costruisci.sh --senza-foto
    cd mylife && printf 'PASSWORD=prova\n' > .dev.vars
    npx wrangler d1 execute mylife --local --file=schema.sql
    npx wrangler dev
