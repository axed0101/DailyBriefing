# MyLife

L'app personale di Alessio, in cinque sezioni: Oggi, Allenamento, Studio, Progressi, Altro (Lavoro, Fumo, diario, traguardi, impostazioni). Le impostazioni stanno nell'ingranaggio di Oggi. Il progetto grafico è in `progetto/DESIGN.md`.

## Come è fatta
- `public/`: l'app, una sola pagina, con il manifest e le icone per la schermata Home:
  - `index.html`: archivio, funzioni comuni, lettura, diario, notifiche, navigazione;
  - `nuova.js`: Oggi, scheda e modifica degli obiettivi, Studio, Progressi, Impostazioni;
  - `regole.js`: cosa è previsto in un giorno, quanto è fatto, la serie. Lo usano sia l'app sia il server (`src/promemoria.js`): le regole si cambiano solo qui;
  - `capire.js`: grafici, collegamenti tra i dati, revisione già compilata, sonno e peso da Apple Salute (raccolta `salute`);
  - `bordo.js`: logbook (raccolta `navigazioni`) e modalità a bordo (`impostazioni/bordo`, campo `dove` degli obiettivi);
  - `comandi.js`: cosa si può chiedere all'assistente e come si esegue, uguale per app e server;
  - `chiedi.js`: la finestra «Chiedi» e il riconoscimento semplice senza rete;
  - `percorso.js`: argomenti dello Yachtmaster e ripasso a schede;
  - `tema.css`: colori e aspetto; un tema è un blocco di variabili `[data-tema=…]`;
  - `icone.js`: icone Lucide, creato da `strumenti/icone.cjs`.
- Gli obiettivi sono dati, non codice: raccolta `obiettivi`, un documento ciascuno (campi descritti in `regole.js`). Alla prima apertura si creano da quelli delle vecchie impostazioni.
- `src/worker.js`: il Worker Cloudflare. Protegge con la password tutto il sito, briefing compreso, e salva i dati nel database D1 (`/api/docs/<raccolta>/<id>`).
- `schema.sql`: la tabella del database D1 `mylife`.
- `costruisci.sh`: prepara `dist/` con l'app in `/` e il briefing in `/briefing/` (con le foto e il pulsante ‹ per tornare a MyLife). I sorgenti del briefing non vengono toccati.
- `ritorno-briefing.html`: il pulsante ‹ aggiunto alla copia pubblicata del briefing.
- `.github/workflows/mylife.yml`: a ogni push su `main` crea il database la prima volta, pubblica il Worker e imposta la password presa dal secret `SITE_PASSWORD`.

## Collegamento con il briefing
Il briefing è servito dallo stesso indirizzo (`/briefing/`), quindi MyLife legge e scrive i capitoli completati direttamente nel suo `localStorage` (`briefing.v2`). Spuntare un capitolo nel briefing o nella scheda del briefing in Oggi è la stessa cosa. MyLife ne tiene anche una copia nel database, per vederli da altri dispositivi.

## Provarla in locale
    bash mylife/costruisci.sh --senza-foto
    cd mylife && printf 'PASSWORD=prova\n' > .dev.vars
    npx wrangler d1 execute mylife --local --file=schema.sql
    npx wrangler dev

## Allenamento (da GymApp)
Il programma viene dal repository `axed0101/GymApp` (`data.json`, il foglio Excel convertito). Per aggiornarlo:

    git clone https://github.com/axed0101/GymApp /tmp/gymapp
    python3 mylife/strumenti/converti_gymapp.py /tmp/gymapp/data.json

Lo script scrive `mylife/public/piano-allenamento.json` (13 settimane, 4 sessioni a settimana, 43 schede tecniche). In MyLife le sessioni cadono di lunedì, martedì, giovedì e venerdì, contando dalla data di inizio scelta in Allenamento → Impostazioni del programma. I carichi usati e le note finiscono nella raccolta `allenamenti` del database.

Il codice della sezione sta in `mylife/public/allenamento.js`, separato da `index.html`: la sezione Allenamento si sviluppa in una chat dedicata, che modifica solo `allenamento.js`, `piano-allenamento.json` e `strumenti/converti_gymapp.py`.

## Lavoro (per stagioni)

La sezione Lavoro si sviluppa in una chat dedicata, che modifica `mylife/public/lavoro.js` (pagine), `mylife/public/stagione.js` (calcoli, usati anche dal server) e il blocco «Lavoro» in fondo a `mylife/public/tema.css`.

- Raccolte: `uscite` (l'uscita con clienti, mance, sunset, orari), `provvigioni` (collegate con `uscita`), `fatture`, `stagioni` (contratto, tasse e incassi di ogni anno). I campi sono descritti in testa a `stagione.js`.
- Le mance si leggono sempre con `STAGIONE.mance(u)`: le uscite più vecchie ne hanno una sola, nel campo `mancia`.
- La pagina si apre sull'anno in corso; da ottobre si può preparare quello dopo.
- I dati personali non vanno mai nel repository, che è pubblico: `src/consegna.js` li porta nel database da un file cifrato in `public/consegne/`, una volta sola. `/consegna.pub` dice quali sono arrivati.

## Notifiche (attive)
MyLife manda notifiche web proprie (Web Push), senza Promemoria né Comandi Rapidi.
- `src/notifiche.js`: chiavi VAPID create la prima volta e salvate in `segreti/vapid`, iscrizioni dei telefoni in `iscrizioni`, cifratura aes128gcm, invio.
- Il Worker ha un cron ogni 5 minuti (`wrangler.toml`, `scheduled` in `src/worker.js`): notifica una sola volta (`notificati`) le voci in programma negli ultimi 30 minuti e non ancora fatte né saltate, agli orari di `impostazioni/promemoria`.
- `public/mylife-sw.js`: service worker che mostra la notifica e apre la pagina giusta al tocco.
- In app: Impostazioni › Notifiche (attivazione, orari, prova). Su iPhone funziona solo dall'app aperta dalla schermata Home.

## Promemoria Apple (Comandi Rapidi) · dormienti
Non più visibili nell'app (pagina, pulsanti 🔔 e riquadro a fine briefing tolti dalla vista), ma il server è rimasto com'era: per riattivarli basta rimettere i collegamenti alla pagina `#/promemoria`, che esiste ancora.
Codice del server in `src/promemoria.js`, pagina `#/promemoria` (non più collegata dai menu) (con la guida passo passo per i due comandi).
- `GET /api/promemoria/nuovi?chiave=…` restituisce i promemoria da creare e non ancora consegnati: abitudini del giorno non fatte (allenamento secondo il programma, spostamenti compresi), scadenze dei prossimi 3 giorni e promemoria aggiunti con 🔔.
- `POST /api/promemoria/fatti?chiave=…` riceve il testo con i codici `mylife:<id>` dei promemoria completati e li segna come fatti in MyLife.
- `GET /api/promemoria/completare?chiave=…` restituisce i codici dei promemoria consegnati negli ultimi 2 giorni che in MyLife risultano già fatti (per esempio il briefing quando sono completati tutti e 5 i capitoli): il comando «MyLife Completati» li spunta in Promemoria.
- Nella copia pubblicata del briefing (`ritorno-briefing.html`) i capitoli completati vengono salvati subito nel database; quando sono tutti fatti compare il pulsante «Spunta il promemoria», che avvia il comando «MyLife Completati».
- La chiave si genera dall'app; nel database ne resta solo l'impronta (raccolta `segreti`, non leggibile dall'API generica). Gli orari stanno in `impostazioni/promemoria`.

## Copia offline
Con la rete MyLife si apre sempre dal sito; senza rete dall'ultima copia salvata sul telefono.
- `public/mylife-sw.js` salva le pagine di MyLife (prima la rete, la copia solo se la rete manca o tarda più di 5 secondi). `/api/` ne resta fuori: i dati li tiene l'app in localStorage, con la coda delle modifiche.
- Il briefing usa il suo `sw.js`. `costruisci.sh` ritocca solo la copia pubblicata: non cancella la copia di MyLife e si aggiorna (foto comprese) ogni volta che si apre MyLife, non solo il briefing.

## App per iPhone (`mylife/ios`)
Un guscio in Swift che apre il sito a tutto schermo. Si aggiorna solo quando cambia il guscio: le modifiche a MyLife arrivano dal sito.
- `project.yml` descrive il progetto (lo crea XcodeGen), `App/` il codice, `Prove/` la prova automatica (accesso, home, riapertura senza rete) con `server_prova.py`.
- `.github/workflows/mylife-ios.yml`: sui branch `claude/**` compila soltanto; con `[prova]` nel messaggio del commit fa anche la prova su un iPhone simulato (foto e registri nell'artefatto `esito-prova`); su main manda l'app a TestFlight, a ogni modifica di `mylife/ios` e ogni due mesi, prima che scadano i 90 giorni.
- Secret: `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `APPLE_TEAM_ID`. Se il Bundle ID registrato da Apple non è `app.mylife.personale`, va nella variabile `IOS_BUNDLE_ID` (Settings › Secrets and variables › Actions › Variables).
- Widget (`Widget/`, viste in `Comune/`): piccolo, medio, grande e schermata di blocco. Leggono `GET /api/riepilogo` con l'accesso fatto nell'app, passato nel portachiavi condiviso; si aggiornano uscendo dall'app e ogni 30 minuti circa. Il tocco apre la sezione giusta (`mylife://apri/…`).
- Dai widget si spuntano gli obiettivi «fatto o no» (`Comune/Spunte.swift` → `POST /api/spunta`); senza rete la spunta resta in coda.
- **Notifiche** (`App/Avvisi.swift`): il sito prepara il piano di 7 giorni (`src/avvisi.js`, `GET /api/notifiche/piano`), l'app lo programma sul telefono e lì arrivano anche senza rete. Tasti «Fatta», «Tra un'ora», «Salta oggi». Il piano si rinnova aprendo o chiudendo l'app, usando i tasti e, quando iOS lo permette, ad app chiusa. Finché l'app lo chiede con `attive=1` le notifiche web tacciono.
- **Timer di studio** (`App/Timer.swift`, `Widget/AttivitaStudio.swift`), **Siri** (`App/Siri.swift`): «Chiedi a MyLife», «Aggiungi una sigaretta su MyLife», «Cosa mi manca su MyLife». Il progetto deve restare in italiano (`developmentLanguage: it`), altrimenti Siri in italiano non riconosce le frasi.

## Sicurezza e copie
- **Copie** (`src/copie.js`): ogni notte dopo le 3 il cron copia tutti i dati nel database separato `mylife-copie` (binding `COPIE`, creato da `mylife.yml`). Restano 30 giorni più il primo di ogni mese per un anno. Da Impostazioni › Copie di sicurezza si fanno a mano e si ripristinano: prima di ogni ripristino si salva lo stato attuale. Fuori dalle copie: `segreti`, `iscrizioni`, `notificati`.
- **Accesso**: 5 tentativi sbagliati in 15 minuti dallo stesso indirizzo, o 60 in un'ora da tutti, fermano la pagina di accesso (tabella `tentativi`). Chi è già entrato non se ne accorge.
- **Parole del briefing** (`public/parole.js`): dal telefono alla raccolta `parole` (16 documenti `p0`…`p15`), così passano da un dispositivo all'altro e finiscono nelle copie.
- **Face ID** (`ios/App/Blocco.swift`): si attiva da Impostazioni dentro l'app, richiesto all'apertura e dopo un minuto fuori.
- **Widget** (`ios/Widget`, `ios/Comune`): stesse icone e stessi gradienti dell'app. Le icone in `ios/Comune/Icone.xcassets` le crea `strumenti/icone.cjs`; icona, colore e orario di ogni obiettivo arrivano da `/api/riepilogo`.
- **Allenamento in corso**: `allenamento.js` avvisa l'app (`mylifeAllenamento`), che mostra il recupero sulla schermata di blocco e manda l'avviso alla fine (`ios/App/Recupero.swift`, `ios/Widget/AttivitaAllenamento.swift`).
- **Apple Salute** (`ios/App/Salute.swift`): quando la pagina Allenamento lo chiede, l'app legge le ore di sonno e il peso (sola lettura) e li passa al check-in. Serve la capability HealthKit sull'App ID.
- **Fumo** (`public/fumo.js`, `src/fumo.js`): sigarette del giorno, limite, giorni senza limite, settimana e archivio. Raccolta `fumo`, un documento al giorno; limite e abitudini in `impostazioni/fumo`. Ogni sigaretta si aggiunge o si toglie da sola con `/api/fumo`, così app e widget non si sovrascrivono. Non compare in `/api/widget`, che è pubblico.
- **Novità** (`src/novita.js`): l'app scarica solo ciò che è cambiato; la tabella `tolti` ricorda i documenti eliminati. Dopo un ripristino i telefoni riscaricano tutto.
- **Tasse** (Lavoro): stima sull'incassato con le percentuali in `impostazioni/iva`; le fatture senza `incassata: false` contano come incassate.
- **Assistente** (`src/chiedi.js`, `src/pensa.js`): capisce le frasi con Workers AI (binding `AI`, quota gratuita di 10.000 neuroni al giorno, circa 80 a frase). Il modello sceglie solo le azioni; conti e modifiche li fa `comandi.js`. Dall'app le azioni si eseguono sul telefono, da Siri sul server (`esegui: true`). Le prove con frasi inventate stanno in `strumenti/prova-ia` e girano con `mylife-ia.yml`: aggiungere lì ogni frase capita male.
- **Salvataggio per voce**: le giornate si cambiano con `PATCH /api/docs/giorni/<data>` (solo le voci cambiate), così app, widget, Siri e altri telefoni non si cancellano a vicenda.
- **Fuso**: app e widget mandano `X-Fuso`; `impostazioni/fuso` serve alle notifiche web.
