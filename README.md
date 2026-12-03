# Briefing mattutino

Il briefing di Alessio come sito web, pubblicato con **GitHub Pages**:
https://axed0101.github.io/DailyBriefing/

## File
- `index.html` — l'app a tappe (rotta in alto, Indietro/Avanti, allenamento parole con ripasso a intervalli, registro dei giorni, calendario). Legge `data/oggi.json`.
- `data/oggi.json` — i contenuti del giorno. È l'unico file da riscrivere ogni mattina.
- `data/parole-usate.json` — storico di parole, termini, grammatica, modi di dire, barche, riflessioni e curiosità già usati.
- `data/vocabolario-nautico.txt` — vocabolario nautico estratto dal PDF.
- `scripts/aggiungi_foto.py` — aggiunge le foto prima della pubblicazione.
- `.github/workflows/pubblica.yml` — a ogni push su `main` aggiunge le foto e pubblica il sito.

## Foto
Ad ogni pubblicazione GitHub Actions esegue `scripts/aggiungi_foto.py`:
- **Notizie**: per ogni notizia scarica la foto di anteprima (`og:image`) dell'articolo del primo link in `link` e la mostra in cima alla notizia, prima del titolo e del riassunto.
- **Barche**: cerca e scarica una foto dell'**esterno** e una degli **interni** con una ricerca immagini (nome della barca + "exterior"/"interior"). Se non trova nulla, la pagina mostra l'illustrazione di prima.

Le foto vengono salvate in `img/` dentro il sito pubblicato (non nel repository).
Se vuoi scegliere tu una foto, scrivi l'URL direttamente in `oggi.json`: il campo `immagine` nella notizia, `foto_esterno` / `foto_interno` nella barca. I campi già compilati non vengono sostituiti.

## Aggiornamento quotidiano
L'attività pianificata che scrive il briefing deve ora fare commit su questo repository (branch `main`) di `data/oggi.json` e `data/parole-usate.json`. Il push avvia da solo la pubblicazione con le foto. La struttura di `oggi.json` va mantenuta, perché `index.html` la legge così com'è; i campi `immagine`, `foto_esterno` e `foto_interno` sono facoltativi.

## Dati salvati dalla pagina
Fuori da Claude i progressi (parole del mazzo e giorni completati) stanno nel `localStorage` del browser, quindi sono legati al dispositivo e al browser con cui apri il sito.

## Prima attivazione di GitHub Pages
Una volta sola: su GitHub apri **Settings → Pages** e in **Build and deployment → Source** scegli **GitHub Actions**. Poi rilancia il workflow da **Actions → Pubblica il briefing → Run workflow** (oppure fai un push su `main`).

## Provarla in locale
    python3 scripts/aggiungi_foto.py .   # facoltativo: aggiunge le foto a data/oggi.json
    python3 -m http.server 8000
poi apri http://localhost:8000/index.html
