# Briefing mattutino

Il briefing di Alessio come sito web, pubblicato con **GitHub Pages**:
https://axed0101.github.io/DailyBriefing/

## File
- `sw.js` — service worker per la lettura offline: online la pagina prende sempre il briefing nuovo, senza rete mostra l'ultimo scaricato con le sue foto.
- `index.html` — l'app a tappe (5 capitoli: Riflessione, Inglese, Notizie, Nautica, Curiosità; pulsante Recap accanto a EN/IT per spuntare a mano i capitoli e vedere le tappe viste; riquadro «Il cielo di oggi» nello Spazio con alba, tramonto e fase lunare calcolati per Olbia; meteo marino del Golfo di Olbia in diretta (AROME HD via Open-Meteo); quiz di ascolto; riepilogo della domenica; rotta in alto, Indietro/Avanti, allenamento parole con ripasso a intervalli e pronuncia audio (voce inglese del telefono, 🔊 e 🐢 lento), registro dei giorni, calendario). Legge `data/oggi.json`.
- `data/oggi.json` — i contenuti del giorno. È l'unico file da riscrivere ogni mattina.
- `data/parole-usate.json` — storico di parole, termini, grammatica, modi di dire, barche, riflessioni e curiosità già usati.
- `data/vocabolario-nautico.txt` — vocabolario nautico estratto dal PDF.
- `scripts/aggiungi_foto.py` — aggiunge le foto prima della pubblicazione.
- `ISTRUZIONI-BRIEFING.md` — le istruzioni complete del briefing quotidiano.
- `.github/workflows/pubblica.yml` — a ogni push su `main` aggiunge le foto e pubblica il sito.

## Foto
Ad ogni pubblicazione GitHub Actions esegue `scripts/aggiungi_foto.py`, che scarica e comprime le foto nel sito (cartella `img/`, non nel repository):
- **Notizie**: la foto di anteprima (`og:image`) dell'articolo del primo link di ogni notizia, mostrata sopra il titolo. Si può forzare con il campo `immagine`.
- **Barche**: ogni mattina il briefing indica in `foto_pagina` la pagina del modello sul sito ufficiale del cantiere; lo script la apre e ne prende la foto dell'esterno e una degli interni (`foto_esterno` e `foto_interno`, se presenti, hanno la precedenza). Se non bastano, lo script prova una ricerca immagini e accetta solo risultati che citano il nome esatto della barca; se non trova nulla, la pagina mostra l'illustrazione.

La pagina precarica tutte le foto appena si apre, mentre sei sulla copertina e sulle prime tappe.

## Aggiornamento quotidiano
Un'attività pianificata di Claude parte ogni mattina prima delle 7:00 (ora di Miami), segue `ISTRUZIONI-BRIEFING.md`, scrive `data/oggi.json` e `data/parole-usate.json` e fa push su `main`. Il push avvia da solo la pubblicazione con le foto. La struttura di `oggi.json` va mantenuta, perché `index.html` la legge così com'è.

## Dati salvati dalla pagina
Fuori da Claude i progressi (parole del mazzo e giorni completati) stanno nel `localStorage` del browser, quindi sono legati al dispositivo e al browser con cui apri il sito.

## Prima attivazione di GitHub Pages
Una volta sola: su GitHub apri **Settings → Pages** e in **Build and deployment → Source** scegli **GitHub Actions**. Poi rilancia il workflow da **Actions → Pubblica il briefing → Run workflow** (oppure fai un push su `main`).

## Provarla in locale
    python3 scripts/aggiungi_foto.py .   # facoltativo: aggiunge le foto a data/oggi.json
    python3 -m http.server 8000
poi apri http://localhost:8000/index.html
