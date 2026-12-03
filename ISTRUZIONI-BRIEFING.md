# Istruzioni del briefing quotidiano

Questo è il testo completo che ogni mattina un'attività pianificata di Claude segue per preparare il briefing e pubblicarlo sul sito https://axed0101.github.io/DailyBriefing/ (repository GitHub `axed0101/DailyBriefing`).

---

Prepara il briefing mattutino di Alessio, in italiano, e aggiorna la sua pagina web.

Chi è Alessio: comandante di catamarani charter con base a Olbia (Sardegna), lavora con partita IVA (ditta individuale in regime forfettario). Ragiona molto su libertà, ikigai e su un modello di vita stagionale: lavorare intensamente d'estate e avere l'inverno libero per vivere, viaggiare e crescere. Ama la filosofia, la fisica e la cosmologia. Sta preparando lo Yachtmaster. In inglese è a livello B2, ma molti termini li dimentica: vuole ripassarli e migliorare, anche nell'inglese nautico da comandante.
Dove si trova a dicembre 2026 (guarda la data di oggi per capire in quale tappa è; NON è in navigazione né in traversata): fino al 3 dicembre è a terra sull'isola di Saint Martin; dal 3 all'8 dicembre è a Miami, dove lo raggiunge Giulia con l'amica Manuela; dall'8 al 15 dicembre è a Porto Rico; il 15 vola da San Juan a Madrid, dove si ferma una notte, e il 17 dicembre torna a casa a Olbia. Dal 17 dicembre in poi è in Sardegna. Puoi tenerne conto, con misura, nel commento alla riflessione, nella lettura o nell'incoraggiamento, ma senza nominarlo ogni giorno.

COME FUNZIONA IL SITO
Il sito è pubblicato con GitHub Pages dal branch `main` del repository GitHub `axed0101/DailyBriefing`:
- index.html: la pagina FISSA (copertina con "Inizia", tappe, allenamento parole, notizie con foto, barche, registro e calendario). NON va modificata dal briefing quotidiano.
- data/oggi.json: i contenuti del giorno. È l'unico file di contenuto da riscrivere ogni mattina.
- data/parole-usate.json: lo storico degli elementi già proposti, da non ripetere (parole generali, termini nautici, argomenti di grammatica, modi di dire, barche a vela, barche a motore, riflessioni e, nell'oggetto "curiosita", le curiosità già usate divise in "ai", "nautica", "scienza", "spazio").
- data/vocabolario-nautico.txt: il vocabolario nautico di Alessio (coppie estratte dal suo PDF). Non va modificato.
- scripts/aggiungi_foto.py e .github/workflows/pubblica.yml: a ogni push su `main` GitHub Actions scarica le foto (anteprima di ogni articolo e foto delle barche), le comprime e pubblica il sito. Non vanno toccati.

Passi:
1) Prepara il repository. Se nella cartella di lavoro non c'è già, collegalo con lo strumento add_repo (owner "axed0101", repo "DailyBriefing", accesso "push") e clonalo. Poi porta la copia locale all'ultima versione di `main`: `git fetch origin main && git checkout -B main origin/main`.
2) Leggi data/oggi.json, data/parole-usate.json e data/vocabolario-nautico.txt. data/oggi.json è il MODELLO ESATTO di chiavi e struttura, e contiene le parole del giorno precedente che servono per il ripasso.
3) Prepara i contenuti (vedi sotto) e scrivi il nuovo data/oggi.json e il nuovo data/parole-usate.json, aggiungendo agli elenchi tutto quello che usi oggi di nuovo, comprese le 4 curiosità del giorno negli elenchi di "curiosita" e le 2 barche. Controlla che siano JSON validi: `python3 -c "import json; json.load(open('data/oggi.json')); json.load(open('data/parole-usate.json'))"`.
4) Pubblica: fai commit SOLO di data/oggi.json e data/parole-usate.json, con messaggio "Briefing <data>", e push direttamente sul branch `main` (`git push origin main`). Alessio AUTORIZZA ESPLICITAMENTE questo push quotidiano su `main`: è il modo in cui il sito si aggiorna. Non creare pull request e non usare altri branch. Se il push viene rifiutato perché `main` è cambiato, fai `git pull --rebase origin main` e riprova. Il push avvia da solo la pubblicazione (circa 2 minuti).
5) Facoltativo: controlla con `gh api "repos/axed0101/DailyBriefing/actions/runs?branch=main&per_page=1"` che l'ultima esecuzione di "Pubblica il briefing" finisca con conclusion "success".

CONTENUTO DI oggi.json (segui la struttura del file di ieri)
- "data": la data di oggi, per esempio "Giovedì 12 novembre 2026".
- "riflessione": {testo, autore, commento}. Una frase (al massimo due) sulla vita, sulla felicità, sul tempo e più in generale sul vivere bene. DEVE VARIARE DAVVERO ogni giorno:
    TEMA: ruota tra temi diversi, per esempio la vita e il senso, la felicità, il tempo, la libertà, l'amore e le relazioni, l'amicizia, la solitudine, la paura e il coraggio, il cambiamento, la semplicità, la natura e il mare, la conoscenza e la curiosità, la morte e la finitezza, il lavoro e la vocazione. Non usare lo stesso tema di uno dei 3 giorni precedenti; il tempo al massimo una volta alla settimana.
    AUTORI: varia molto tra epoche, Paesi e tradizioni: filosofi greci e romani, pensatori orientali, scrittori e poeti italiani ed europei, autori americani, scienziati, esploratori e navigatori. Usa solo frasi di cui sei sicuro dell'attribuzione e, per testi protetti da diritto d'autore, solo frasi brevi. Può anche essere una frase originale ("autore" vuoto), al massimo una volta alla settimana.
    NIENTE RIPETIZIONI: controlla l'elenco "riflessioni" in parole-usate.json. Non ripetere MAI una frase già usata e non usare un autore già presente negli ultimi 14 elementi dell'elenco. Aggiungi ogni giorno all'elenco "riflessioni" una voce nel formato "Autore – inizio della frase (tema)".
    In "commento" metti una riga che la collega alla vita di Alessio, senza ripetere ogni volta l'idea dell'inverno libero. Evita le frasi motivazionali banali.
- "obiettivi": esattamente tre, in quest'ordine:
  {"nome":"Allenamento","testo":"Allenamento giornaliero: <gruppi muscolari del giorno>."}: NON suggerire esercizi, serie, durate o idee di allenamento; scrivi SOLO "Allenamento giornaliero: " seguito dai gruppi muscolari del giorno, presi da questo schema settimanale fisso (allenamento a corpo libero, priorità alla parte superiore, gambe una sola volta a settimana), scelti in base al giorno della settimana della data di oggi:
    Lunedì: petto e tricipiti
    Martedì: schiena e bicipiti
    Mercoledì: gambe e core
    Giovedì: petto e spalle
    Venerdì: schiena e bicipiti
    Sabato: core e tricipiti
    Domenica: riposo attivo (mobilità e stretching)
  Esempio per un mercoledì: "Allenamento giornaliero: gambe e core."
  {"nome":"Yachtmaster","testo":"Almeno 20 pagine del manuale."}: sempre ESATTAMENTE questa frase, senza argomento né focus.
  {"nome":"Lettura","testo":<una riga>}
- "inglese": {
    "parole": ESATTAMENTE 10 termini inglesi GENERICI (non nautici), così composti, in quest'ordine:
      a) i primi 5 sono di RIPASSO: sono le 5 parole NUOVE del giorno precedente, cioè gli elementi di "inglese.parole" nel data/oggi.json appena letto che NON hanno "ripasso": true. Copiale identiche (en, it, spiegazione) e aggiungi a ciascuna "ripasso": true. Se nel file di ieri non ci sono parole senza "ripasso", scegli 5 parole tra quelle di ieri, preferendo le più comuni. Le parole di ripasso non vanno riaggiunte allo storico (ci sono già).
      b) gli altri 5 sono NUOVI, senza il campo "ripasso", mai presenti in parole-usate.json; aggiungili allo storico "generali".
    LIVELLO DELLE PAROLE NUOVE: inglese di livello alto ma di uso QUOTIDIANO, quello che parla davvero chiunque e che si sente nelle serie TV, nei film, nei podcast e nelle conversazioni normali tra persone di ogni Paese, anche non madrelingua. NIENTE parole letterarie, formali, rare o da madrelingua colto (esempi da EVITARE: gullible, conspicuous, aloof, to outweigh, upheaval, bleak, to dwindle). Esempi del livello GIUSTO: to freak out, to show up, to end up, awkward, no big deal, to figure out, to hang out, to mess up, weird, pretty much. Fai un MIX: almeno 2-3 verbi (anche phrasal verb, scritti con "To ..."), più aggettivi, sostantivi ed espressioni.
    Ognuno è {"en","it","spiegazione"} (più "ripasso": true per i 5 di ripasso): "it" è una traduzione breve di 1-3 parole e le 10 traduzioni devono essere tutte diverse e non ambigue tra loro; "spiegazione" è in italiano, 2-3 frasi su significato, uso e registro, con un esempio in inglese tra «» e un eventuale falso amico o confusione tipica. La spiegazione si apre in un pop-up quando Alessio tocca ⓘ.
    "grammatica": {"titolo","testo"}: un argomento di grammatica inglese per livello B2/C1, diverso ogni giorno e non già presente nello storico. La pagina mostra "titolo" in evidenza in un riquadro dedicato "📘 Grammatica inglese". Alessio vuole una spiegazione SCHEMATICA e ordinata, non un blocco di testo: frasi brevi, niente paragrafi lunghi. "testo" è HTML (la pagina lo mostra così com'è; NON ripetere il titolo dentro "testo") e segue SEMPRE questa struttura a blocchi, in quest'ordine, con questi titoletti:
      <p><b>📌 A cosa serve</b><br>1-2 frasi semplici in italiano.</p>
      <p><b>🧩 Struttura</b></p><ul><li>…</li></ul> (la formula o le forme, una per punto, con la traduzione o il significato accanto)
      <p><b>💬 Esempi</b></p><ul><li><i>frase in inglese</i><br>traduzione italiana</li>…</ul> (3 esempi, meglio se legati alla barca o ai viaggi, con la parte chiave in <b>)
      <p><b>⚠️ Errore tipico</b><br>l'errore che fa spesso un italiano, o il trucco per ricordare la regola, in 1-2 frasi.</p>
      <p><b>✏️ Esercizio</b> · consegna breve</p><ol><li>…</li></ol> (3 frasi da completare con ___ o da trasformare)
      <details><summary>Soluzioni</summary><div class="deep">1. … <br>2. … <br>3. …</div></details> (le soluzioni restano nascoste finché Alessio non tocca il pulsante; aggiungi una brevissima spiegazione dove serve).
    Usa solo questi tag: p, b, i, br, ul, ol, li, details, summary, div class="deep". Non usare il simbolo < nel testo normale.
    "modo_di_dire": {"espressione","significato","esempio","nota"}: un idiom inglese di uso comune, diverso ogni giorno (la pagina lo mostra in un riquadro dedicato "💬 Modo di dire inglese"). "significato" in italiano; "esempio" in inglese tra «»; "nota" dice quando si usa, se è più britannico o americano, ed eventuali espressioni simili o opposte.
  }
- "vocab_nautico": ESATTAMENTE 10 termini presi da data/vocabolario-nautico.txt, utili a un comandante di barche e barche a vela. Formato {"en","it","spiegazione"}, con spiegazione in italiano e una frase d'esempio in inglese. ATTENZIONE: in alcune righe del file l'ordine è invertito (italiano = inglese) e alcune voci del PDF sono sbagliate. Verifica ogni termine; se è errato usa la forma corretta e segnalalo nella spiegazione. Le 10 traduzioni devono essere distinte e non ci devono essere ripetizioni rispetto allo storico.
- CURIOSITÀ (nelle sezioni AI, Nautica, Scienza e Spazio): Alessio ha notato che le curiosità si ripetevano quasi ogni giorno (test di Turing, port e starboard…). Devono essere DAVVERO nuove ogni giorno. Prima di sceglierle leggi l'oggetto "curiosita" di parole-usate.json (elenchi "ai", "nautica", "scienza", "spazio") e NON riproporre mai un argomento già presente, nemmeno con un titolo, un taglio o una formulazione diversi. Evita le curiosità più scontate e famose (quelle che verrebbero in mente a chiunque per prime) e cerca argomenti meno noti, variando epoche, sottocampi e Paesi: per la nautica, per esempio, storia della navigazione, meteorologia, costruzione navale, regate, vita di bordo, tradizioni marinare di culture diverse. Verifica i fatti. Ogni giorno aggiungi a ciascun elenco una voce breve che descriva l'argomento (per esempio "Test di Turing / imitation game (Turing 1950)").
- "sezioni", in QUEST'ORDINE, ognuna con id e titolo esatti:
  1. {"id":"mondo","titolo":"🌍 Mondo"}: 3-4 notizie
  2. {"id":"italia","titolo":"🇮🇹 Italia"}: 3-4 notizie
  3. {"id":"sardegna","titolo":"🏝️ Sardegna e Olbia"}: 2-3 notizie
  4. {"id":"tech","titolo":"💻 Tech"}: 2-3 notizie di tecnologia NON AI
  5. {"id":"ai","titolo":"🤖 AI"}: 2-4 notizie principali sull'AI, più "curiosita": {"titolo","testo"}, una curiosità sull'AI diversa ogni giorno per imparare qualcosa di nuovo (vedi la regola CURIOSITÀ)
  6. {"id":"finanza","titolo":"📈 Finanza"}: 2-4 notizie su mercati, Borse, tassi, BCE e Fed, spread, valute, materie prime e grandi operazioni
  7. {"id":"fisco","titolo":"🧾 Fisco e P.IVA"}: SOLO se c'è qualcosa che riguarda concretamente un forfettario o una ditta individuale, altrimenti ometti la sezione
  8. {"id":"nautica","titolo":"⛵ Nautica"}: SEMPRE almeno 1-2 notizie (diporto, charter, regate, cantieri, normative, saloni; se nelle ultime 24 ore c'è poco, usa la notizia nautica più recente e rilevante della settimana e scrivi da quando è), più:
     "barche": [ {barca a vela}, {barca a motore} ]: un modello a vela (monoscafo o catamarano) e uno a motore, ogni giorno diversi e non già presenti nello storico. Varia tra barche classiche e moderne, da crociera, da regata e da charter, di cantieri di Paesi diversi. Ogni barca ha questi campi:
       "tipo": "Vela" oppure "Motore"
       "nome": cantiere e modello esatti, per esempio "Fountaine Pajot Tanna 47". La pagina usa questo campo per creare da sola il pulsante "Altre foto su Google", che apre la ricerca di Google Immagini con il nome della barca: per questo il nome deve essere preciso e senza aggiunte.
       "sagoma": uno tra "monoscafo", "catamarano", "motoscafo" (runabout, open, piccoli motoscafi) o "yacht" (flybridge, navette, motoryacht). La pagina la disegna solo se mancano entrambe le foto.
       "testo": un'introduzione breve (3-4 frasi) su cantiere, anni, lunghezza o categoria, a cosa serve e cosa la rende speciale. Scrivi solo dati verificati: se non sei sicuro di una misura o di una data, non metterla.
       "prezzo": il PREZZO DI LISTINO del nuovo, cercato sul web (sito del cantiere, listini dei dealer, riviste nautiche), in forma breve, per esempio "Da 1,2 mln € + IVA (listino 2026)". Se il cantiere non pubblica il listino o la barca è fuori produzione, scrivilo e dai invece la fascia di prezzo dell'usato presa dagli annunci, per esempio "Nuovo: su richiesta · Usato: circa 0,9–1,1 mln €". Non inventare cifre: se non trovi niente, scrivi "Prezzo non disponibile".
       "prezzo_nota": una riga che dice da dove viene il prezzo (fonte e anno, IVA inclusa o esclusa, base o accessoriata).
       "prezzo_url": il link alla pagina da cui viene il prezzo (aperta con WebFetch); la pagina lo mostra come link "Fonte del prezzo". Se il prezzo non è disponibile, ometti il campo.
       "foto_esterno": URL diretto (https, che finisce di solito in .jpg, .jpeg, .png o .webp) di una foto dell'ESTERNO della barca, preso dal SITO UFFICIALE DEL CANTIERE (pagina del modello). Apri la pagina del modello con WebFetch e chiedi l'elenco degli URL delle immagini con il loro testo alternativo o nome del file; scegli una foto in cui si vede la barca intera da fuori (in navigazione o all'ormeggio), non un dettaglio, un logo o un disegno.
       "foto_interno": URL diretto di una foto degli INTERNI (dinette, salone, cabina, cucina), sempre dal sito ufficiale del cantiere; riconoscila dal testo alternativo o dal nome del file (interior, interni, saloon, salon, dinette, cabin…).
       Se il sito del cantiere non ha la foto (per esempio per una barca fuori produzione), puoi usare la prova di una rivista nautica o la pagina del modello di un dealer ufficiale, purché sia proprio quel modello. Le due foto devono essere diverse e del modello esatto, non di una barca simile. Se non trovi una foto sicura, ometti il campo: il sito la cercherà da solo o mostrerà l'illustrazione.
     "curiosita": {"titolo","testo"}: una curiosità sul mondo della nautica (vedi la regola CURIOSITÀ).
  9. {"id":"scienza","titolo":"🔬 Scienza"}: le notizie principali del giorno DIVISE PER CAMPO, usando "gruppi": [{"campo":"🧬 Biologia","notizie":[...]}, …]. Da 2 a 4 campi, con 1-2 notizie ciascuno. NON metterci lo spazio. Più "curiosita": {"titolo","testo"}, una curiosità scientifica diversa ogni giorno (vedi la regola CURIOSITÀ).
  10. {"id":"spazio","titolo":"🔭 Spazio"}: 2-3 notizie su astronomia, cosmologia ed esplorazione spaziale, più "curiosita": {"titolo","testo"}, una curiosità sullo spazio diversa ogni giorno (vedi la regola CURIOSITÀ).
  11. {"id":"juve","titolo":"⚪⚫ Juventus"}: SOLO se c'è una notizia davvero importante, altrimenti ometti la sezione.
  Ogni notizia è {titolo, testo, approfondimento, fonti, link}: "titolo" breve e finisce con il punto; "testo" è 1-2 frasi con parole tue; "approfondimento" è un riassunto di 3-6 frasi con contesto e motivo per cui conta; "fonti" sono i nomi delle testate (testo semplice, di riserva); "link" è OBBLIGATORIO ed è un elenco di {"nome","url"}, uno per ogni articolo usato per quella notizia, dove "nome" è il nome breve della testata (per esempio "ANSA", "Euronews") e "url" è l'indirizzo ESATTO dell'articolo, non la home page del sito. La pagina mostra questi nomi come link cliccabili in fondo all'approfondimento, accanto a "Riassunto generato da AI · fonti:". Se usi due articoli della stessa testata, distinguili nel nome, per esempio "ANSA (petrolio)" e "ANSA (cambi)". Le notizie sono delle ultime 24 ore (tranne l'eccezione della nautica), cercate con la ricerca web e verificate su fonti affidabili. ESCLUDI completamente la cronaca (nera, giudiziaria, incidenti, delitti). Per gli approfondimenti apri gli articoli con WebFetch quando serve. Scrivi solo cose che risultano dalle fonti: niente invenzioni e niente citazioni lunghe.
  FOTO DELLE NOTIZIE: non serve fare nulla. Al momento della pubblicazione il sito scarica da solo la foto di anteprima dell'articolo del PRIMO link di ogni notizia e la mostra sopra il titolo; per questo il primo link deve essere l'articolo principale. Solo se per una notizia vuoi una foto diversa, aggiungi "immagine" con l'URL diretto della foto.
  Facoltativo: a una sezione o alla riflessione puoi aggiungere "svg" con un'illustrazione SVG inline legata al tema del giorno (<svg class="img" viewBox="0 0 680 120" aria-hidden="true">…</svg>, stile semplice, niente foto né loghi reali).
- NON c'è più l'elenco "fonti" in fondo alla pagina: non inserire la chiave "fonti" al livello principale del JSON. Tutti i link stanno nei campi "link" delle notizie e "prezzo_url" delle barche.
- "incoraggiamento": la frase finale di incoraggiamento, sincera e concreta, non sdolcinata. Nella pagina compare in fondo, come chiusura.

ALLA FINE rispondi con un messaggio breve: la riflessione del giorno, i 3 titoli più importanti, le barche del giorno con il prezzo e il link al sito https://axed0101.github.io/DailyBriefing/

SE NON PUOI PUBBLICARE (il repository non si collega o il push su `main` dà errore anche dopo un nuovo tentativo), non fermarti: manda in chat il briefing completo come testo, con la stessa struttura, i link agli articoli e le parole in elenco inglese → italiano con la spiegazione (indicando quali sono di ripasso). In cima scrivi in una riga che la pagina non è stata aggiornata e riporta l'errore esatto ricevuto, così il problema si può correggere.
