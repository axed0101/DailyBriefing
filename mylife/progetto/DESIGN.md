# Nuova MyLife: scelte di progetto (solo disegni, non ancora nell'app)

`schermate.js` disegna le schermate con dati finti (serve `lucide-static` nella stessa cartella e Playwright).

- **Sezioni:** Oggi, Allenamento, Studio, Progressi, Lavoro. Impostazioni nell'ingranaggio di Oggi. Niente «Altro».
- **Tema principale: Segnali, con una luce nell'angolo.** Fondo scuro uguale per tutti (`#1A2533`) e il colore dell'attività che sfuma dall'angolo in alto a destra; il briefing è «Sole» (blu notte `#18263C` e luce ambra). Valori in `LUCE` di `public/nuova.js`. Fondo `#0C131C`, superfici `#151F2B`, testo `#F1F5F8`.
  Giallo `#F3B52F` = azione e progresso, verde `#4CC58C` = fatto, arancio `#FFB067` = in scadenza.
- **Colore di ogni attività** (icona e gradiente): briefing giallo, Yachtmaster `#5CC0E6`, allenamento `#FF8F6B`, lettura `#B7A2FF`, diario `#F28DB2`. Un obiettivo nuovo sceglie il suo.
- **Oggi:** il riquadro grande è la prima cosa da fare in ordine d'orario, nel suo colore; finita, scende in «Fatto» e sale la successiva. Tutto fatto: riquadro verde senza pulsante. Il pulsante è sempre giallo.
- **Una sola scheda per obiettivo:** quantità, giorni, orario, promemoria, salto. Tutti gli obiettivi hanno le stesse impostazioni (dati, non codice).
- **Aspetto:** temi selezionabili (Notte, Ottone, Rotta, Alba, Mare aperto, Vela, Tramonto, Grafite, Oltremare, oltre a Segnali) e «Segui l'iPhone».
- **Notifiche:** riepilogo del mattino, chiusura della sera solo se manca qualcosa, promemoria singoli con Fatta / Tra un'ora / Salta oggi, fascia di silenzio. Programmate dall'iPhone.
- **In sospeso:** AI di Apple sul telefono (Cloudflare come riserva), parole del briefing da salvare sul sito.
