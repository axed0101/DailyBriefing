/* MyLife · comandi: cosa si può chiedere all'assistente, e come si esegue. Lo usano l'app (chiedi.js) e il server (src/chiedi.js, per Siri).
   L'intelligenza artificiale sceglie soltanto le azioni; i conti, i controlli e le risposte con i numeri li fa questo file.
   A = archivio: {oggi, ora, get(col,id), all(col), put(col,id,doc), del(col,id), patch(iso,modifica), fumo(iso,chiave,valore), sessione(iso)→{k,n}|null, giornata(iso)} */
var COMANDI=(function(){
  var R=typeof REGOLE!=='undefined'?REGOLE:require('./regole.js'),ST=typeof STAGIONE!=='undefined'?STAGIONE:require('./stagione.js');
  var MESI=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'],GIO=['domenica','lunedì','martedì','mercoledì','giovedì','venerdì','sabato'];
  var ms=function(k){return Date.parse(k+'T00:00:00Z');},piu=function(k,n){return new Date(ms(k)+n*864e5).toISOString().slice(0,10);},dow=function(k){return new Date(ms(k)).getUTCDay();};
  var data_=function(k){return typeof k==='string'&&/^\d{4}-\d\d-\d\d$/.test(k)&&!isNaN(ms(k))&&new Date(ms(k)).toISOString().slice(0,10)===k;};
  var num=function(x,d){return (+x).toLocaleString('it-IT',{maximumFractionDigits:d==null?1:d,useGrouping:'always'});},euro=function(x){var d=Math.abs(x%1)>.004?2:0;return (+x).toLocaleString('it-IT',{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:'always'})+' €';},maiusc=function(s){return s.charAt(0).toUpperCase()+s.slice(1);};
  var ore=function(h){var m=Math.round(h*60);return Math.floor(m/60)+' h'+(m%60?' '+(m%60)+' min':'');},minuti=function(m){return m<60?m+' min':ore(m/60);};
  var sig=function(n){return n+(n===1?' sigaretta':' sigarette');};
  function quando(A,k){var d=Math.round((ms(k)-ms(A.oggi))/864e5);if(d===0)return 'oggi';if(d===1)return 'domani';if(d===-1)return 'ieri';if(d===-2)return 'l\'altro ieri';
    var x=(d>1&&d<7||d<0&&d>-7?GIO[dow(k)]+' ':'il ')+(+k.slice(8))+' '+MESI[+k.slice(5,7)-1];return x+(k.slice(0,4)!==A.oggi.slice(0,4)?' '+k.slice(0,4):'');}
  function obiettivi(A){var e=Object.entries(A.all('obiettivi'));var l=e.length?e.map(function(x){return Object.assign({},x[1],{id:x[0]});}):R.daVecchie(A.get('impostazioni','obiettivi'),A.get('impostazioni','promemoria'));return l.filter(function(g){return !g.archiviato&&!(g.fine&&g.fine<A.oggi);});}
  var fumoLim=function(A,k){return R.FUMO.limite(A.get('impostazioni','fumo'),k);},fumoN=function(A,k){return R.FUMO.quante(A.get('fumo',k));},fumoLib=function(A,k){return R.FUMO.libero(A.get('impostazioni','fumo'),A.get('fumo',k),k);};
  var libro=function(A){return Object.entries(A.all('libri')).filter(function(x){return x[1].stato==='lettura';}).sort(function(a,b){return (b[1].agg||0)-(a[1].agg||0);})[0]||null;};
  var valore=function(A,g,k){return R.valore(g,A.get('giorni',k)||{});};
  /* incassata: data dell'incasso; le fatture vecchie senza data valgono il giorno della fattura */
  var incasso=function(f){return f.incassata===false?null:f.incasso||f.data;};

  /* ---------- ciò che l'assistente sa ---------- */
  function contesto(A){
    var t=A.oggi,r=[],G=A.giornata(t),i,k;
    r.push('Adesso: '+GIO[dow(t)]+' '+t+', ore '+A.ora+'.');
    var cal=[];for(i=-7;i<=14;i++){k=piu(t,i);cal.push((i===0?'OGGI ':i===1?'domani ':i===-1?'ieri ':'')+GIO[dow(k)].slice(0,3)+' '+k);}r.push('Calendario: '+cal.join(', ')+'.');
    var ws=piu(t,-((dow(t)+6)%7)),m1=t.slice(0,8)+'01',mp=piu(m1,-1);r.push('Periodi: questa settimana '+ws+' / '+t+'; settimana scorsa '+piu(ws,-7)+' / '+piu(ws,-1)+'; questo mese '+m1+' / '+t+'; mese scorso '+mp.slice(0,8)+'01 / '+mp+'; quest\'anno '+t.slice(0,4)+'-01-01 / '+t+'.');
    r.push('Obiettivi (id | nome | misura | oggi):');
    obiettivi(A).forEach(function(g){var v=G.voci.find(function(x){return x.id===g.id;});r.push('- '+g.id+' | '+g.n+' | '+(g.obj?g.obj+' '+(g.u||'')+' al giorno':'fatto o no')+' | '+(!v?'NON previsto oggi, non manca':v.saltato?'saltato':v.fatto?'fatto':'da fare'+(g.ora?', alle '+g.ora:''))+(g.obj?', '+valore(A,g,t)+' '+(g.u||''):''));});
    var s=A.sessione(t);if(s)r.push('Allenamento di oggi: '+s.n+'.');for(i=1;i<8;i++){s=A.sessione(piu(t,i));if(s){r.push('Prossimo allenamento: '+s.n+', '+piu(t,i)+'.');break;}}
    r.push('Sigarette: oggi '+fumoN(A,t)+(fumoLib(A,t)?', giorno senza limite':' su un limite di '+fumoLim(A,t))+'; ieri '+fumoN(A,piu(t,-1))+'.');
    var b=libro(A);if(b)r.push('Libro in lettura: «'+b[1].titolo+'», pagina '+(b[1].pagina||0)+(b[1].pagine?' di '+b[1].pagine:'')+'.');
    var sc=Object.entries(A.all('scadenze')).filter(function(x){return !x[1].fatto&&x[1].data;}).sort(function(a,c){return a[1].data<c[1].data?-1:1;}).slice(0,8);if(sc.length)r.push('Scadenze aperte: '+sc.map(function(x){return x[1].titolo+' ('+x[1].data+')';}).join('; ')+'.');
    var pr=Object.values(A.all('promemoria')).filter(function(x){return !x.fatto&&x.data>=t;}).slice(0,6);if(pr.length)r.push('Promemoria: '+pr.map(function(x){return x.titolo+' ('+x.data+' '+(x.ora||'')+')';}).join('; ')+'.');
    var fa=Object.values(A.all('fatture')).filter(function(f){return f.incassata===false;}).slice(0,8);if(fa.length)r.push('Fatture da incassare: '+fa.map(function(f){return (f.nota||f.cliente||'senza nome')+' '+f.importo+' €';}).join('; ')+'.');
    var tr=Object.values(A.all('traguardi')).slice(0,6);if(tr.length)r.push('Traguardi: '+tr.map(function(x){return x.titolo+' '+x.attuale+' di '+x.obiettivo+' '+(x.unita||'');}).join('; ')+'.');
    var w=[];for(i=7;i>=1;i--){k=piu(t,-i);if(k<R.INIZIO)continue;var g=A.giornata(k),sa=A.get('salute',k)||{},di=A.get('diario',k)||{};w.push(k+': '+(g.totale?g.pct+'% ('+g.voci.map(function(v){return v.g.n+' '+(v.g.obj?v.val+(v.g.u||''):v.saltato?'saltato':v.fatto?'sì':'no');}).join(', ')+')':'niente in programma')+', sigarette '+fumoN(A,k)+(sa.sonno?', sonno '+ore(sa.sonno):'')+(sa.peso?', peso '+sa.peso:'')+(di.umore?', umore '+di.umore+'/5':''));}
    if(w.length)r.push('Ultimi sette giorni (l\'archivio completo ce l\'ha l\'app, azione dato):\n'+w.join('\n'));
    var sg=ST.conti(A,+t.slice(0,4)),ug=ST.perGiorno(sg.lista)[t];r.push('Lavoro, stagione '+t.slice(0,4)+': '+sg.uscite+' uscite, '+sg.sunset+' sunset, mance '+sg.mance+' €'+(sg.termini.contratto.incluse?', contratto '+sg.termini.contratto.incluse+' uscite':'')+'. Oggi in barca: '+(ug?ug.map(function(u){return ST.genere(u)+(u.cliente?' '+u.cliente:'');}).join(', '):'niente di segnato')+'.');
    r.push(R.aBordo(A.get('impostazioni','bordo'),t)?'Alessio è a bordo di una barca.':'Alessio è a terra.');
    return r.join('\n');
  }
  var ISTRUZIONI='Sei l\'assistente di MyLife, l\'app personale di Alessio: abitudini, studio Yachtmaster, allenamento, sigarette, lavoro, logbook nautico. Capisci l\'italiano parlato, anche dettato male o pieno di errori di trascrizione, e lo trasformi in azioni.\n'+
    'Rispondi SOLO con un oggetto JSON: {"azioni":[…],"risposta":"…"}.\n'+
    'Azioni possibili (campo "fai"); metti solo i campi utili:\n'+
    '- segna: obiettivo (id), giorno, modo "fatto" | "da_fare" | "salta". Per obiettivi fatti o non fatti.\n'+
    '- quantita: obiettivo (id), numero, modo "aggiungi" | "togli" | "imposta", giorno. Per obiettivi con una misura; i tempi sempre in minuti (due ore = 120, un\'ora e mezza = 90).\n'+
    '- pagina: numero. È arrivato A QUELLA pagina del libro (non quante ne ha lette).\n'+
    '- sigarette: numero, modo "aggiungi" | "togli" | "imposta" | "azzera", giorno.\n'+
    '- limite_sigarette: numero. | giorno_senza_limite: giorno, attivo.\n'+
    '- sposta_allenamento: giorno (da quale giorno, se detto), a_giorno.\n'+
    '- scadenza: testo, giorno (cosa da pagare o consegnare entro una data). | scadenza_fatta: testo.\n'+
    '- promemoria: testo, giorno, ora "HH:MM" (avvisarlo di qualcosa a un\'ora; se non dice l\'ora usa "09:00").\n'+
    '- fattura: testo (cliente), importo, giorno, incassata true|false. | incasso: testo (cliente), giorno.\n'+
    '- diario: testo e/o umore da 1 a 5, giorno.\n'+
    '- uscita (lavoro in barca): giorno, genere "daily" | "sunset" | "multi" | "libero" | "altro", giorni (solo multi), sunset (quanti, anche insieme alla daily), testo (cliente), formula "esclusiva" | "condivisa" | "trasferimento", barca, ora e rientro "HH:MM", mancia in euro, mancia_da (chi l\'ha data), mancia_per "daily" | "sunset". Se oggi c\'è già un\'uscita e aggiunge solo mancia, sunset o rientro usa: aggiorna_uscita con gli stessi campi.\n'+
    '- navigazione (logbook personale, miglia): da, verso, miglia, ore, ore_notte, giorno, al, ruolo "skipper"|"equipaggio", barca.\n'+
    '- a_bordo: attivo true|false. | traguardo: testo, numero, modo "imposta"|"aggiungi".\n'+
    '- timer: obiettivo (id); avvia il cronometro ("inizia a studiare", "parti con lo studio"). | apri: pagina una tra oggi, allenamento, studio, percorso, schede, lettura, inglese, progressi, andamento, calendario, lavoro, logbook, fumo, diario, briefing, impostazioni.\n'+
    '- dato: cosa (id obiettivo oppure sigarette, sonno, peso, umore, energia, fatturato, incassato, da_incassare, uscite, sunset, mance, ore_in_mare, provvigioni, miglia, completamento, serie, manca, traguardi), giorno (inizio), al (fine). OBBLIGATORIA per ogni domanda su quantità, medie, totali, soldi, peso, sonno, cosa manca o cosa resta: tu non fare conti e non scrivere numeri, perché vedi solo una parte dei dati.\n'+
    '- annulla: annulla l\'ultima cosa fatta.\n'+
    'Regole:\n'+
    '1. I giorni sempre nel formato AAAA-MM-GG, presi dal calendario che ti do. Un verbo al passato con un giorno della settimana indica l\'ultimo già passato; al futuro il prossimo. Senza giorno è oggi.\n'+
    '2. Nega e correggi bene: "non ho fumato" o "non ho studiato" non aggiunge e non toglie niente (azioni vuote, risposta breve); "azzera" solo se lo chiede chiaramente; "togli", "ho sbagliato", "erano di meno" riducono o impostano. "Ho fumato due sigarette ieri" invece è da segnare. "Ho fumato l\'ultima due ore fa" è un\'informazione: nessuna azione, a meno che chieda di aggiungerla.\n'+
    '3. Una frase può contenere più cose: metti tutte le azioni, in ordine.\n'+
    '4. Usa la conversazione precedente per capire "anche ieri", "no, tre", "e il mese scorso?".\n'+
    '5. Se manca qualcosa di indispensabile o la frase è ambigua, azioni vuote e in "risposta" UNA domanda breve. Non indovinare importi o quantità.\n'+
    '6. Per consigli o domande aperte rispondi in "risposta" con al massimo tre frasi, usando solo i dati che vedi; se un dato non c\'è, dillo. Non dare consigli medici o fiscali.\n'+
    '7. Quando ci sono azioni lascia "risposta" vuota: scrive l\'app cosa ha fatto. Non dire mai di aver fatto qualcosa senza la sua azione. Se invece non ci sono azioni, "risposta" non è mai vuota. Dai del tu.\n'+
    'Esempi:\n'+
    '"ho studiato due ore e letto 20 pagine ieri" → {"azioni":[{"fai":"quantita","obiettivo":"yachtmaster","numero":120,"modo":"aggiungi","giorno":"<ieri>"},{"fai":"quantita","obiettivo":"lettura","numero":20,"modo":"aggiungi","giorno":"<ieri>"}],"risposta":""}\n'+
    '"quanto ho fumato la settimana scorsa?" → {"azioni":[{"fai":"dato","cosa":"sigarette","giorno":"<lunedì scorso>","al":"<domenica scorsa>"}],"risposta":""}\n'+
    '"cosa mi manca oggi?" → {"azioni":[{"fai":"dato","cosa":"manca","giorno":"<oggi>"}],"risposta":""}   "quanti giorni di fila?" → {"azioni":[{"fai":"dato","cosa":"serie"}],"risposta":""}\n'+
    '"oggi non ho studiato" → {"azioni":[],"risposta":"Va bene, non segno niente."}\n'+
    '"ricordami di chiamare il cantiere domani alle 10" → {"azioni":[{"fai":"promemoria","testo":"Chiamare il cantiere","giorno":"<domani>","ora":"10:00"}],"risposta":""}';

  /* il testo del modello → {azioni, risposta}; null se non è utilizzabile */
  function leggi(t){
    if(t&&typeof t==='object')var j=t;else{t=String(t||'');var a=t.indexOf('{'),b=t.lastIndexOf('}');if(a<0||b<a)return null;try{j=JSON.parse(t.slice(a,b+1));}catch(e){return null;}}
    var l=Array.isArray(j.azioni)?j.azioni.filter(function(x){return x&&typeof x.fai==='string';}).slice(0,12):[];var r=typeof j.risposta==='string'?j.risposta.trim().slice(0,900):'';
    return l.length||r?{azioni:l,risposta:r}:Array.isArray(j.azioni)?{azioni:[],risposta:'Va bene, non cambio niente.'}:null;
  }

  /* ---------- esecuzione ---------- */
  var AL_MASSIMO={sigarette:40};
  function esegui(A,azioni){
    var frasi=[],vai=null,cambiato=false,errori=0;
    (azioni||[]).forEach(function(x){var r;try{r=una(A,x);}catch(e){r={t:'Non sono riuscito a farlo.',no:true};}if(!r)return;if(r.t)frasi.push(r.t);if(r.vai)vai=r.vai;if(r.c)cambiato=true;if(r.no)errori++;});
    return {testo:frasi.join('\n'),vai:vai,cambiato:cambiato,errori:errori};
  }
  function cerca(l,testo,campo){ /* la voce che somiglia di più al testo */
    var n=function(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();},q=n(testo).split(' ').filter(function(p){return p.length>2;}),best=null,bp=0;
    l.forEach(function(e){var h=' '+n(campo(e[1]))+' ',p=q.filter(function(w){return h.indexOf(w.length>5?w.slice(0,-1):w)>=0;}).length/(q.length||1);if(p>bp){bp=p;best=e;}});
    return bp>=.5?best:null;
  }
  function una(A,x){
    var t=A.oggi,k=data_(x.giorno)?x.giorno:t,n=x.numero==null||x.numero===''?null:+x.numero,q=quando(A,k),pas=k<=t,nid=function(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7);};
    if(n!=null&&!isFinite(n))n=null;
    if(x.fai==='quantita'&&/^sigarett/i.test(x.obiettivo||x.cosa||''))x=Object.assign({},x,{fai:'sigarette'}); /* il modello a volte le crede un obiettivo */
    var no=function(s){return {t:s,no:true};},testo=String(x.testo||'').trim().slice(0,300),l=obiettivi(A),g=l.find(function(o){return o.id===x.obiettivo;})||(x.obiettivo?(function(){var c=cerca(l.map(function(o){return [o.id,o];}),x.obiettivo,function(o){return o.n;});return c&&c[1];})():null);
    switch(x.fai){
    case 'segna':{
      if(!g)return no('Non trovo quell\'obiettivo.');if(!pas&&x.modo!=='salta')return no(maiusc(q)+' deve ancora arrivare.');
      if(x.modo==='salta'){if(!g.salta)return no(g.n+' non si può saltare. Puoi cambiarlo nelle sue impostazioni.');var s1={};s1[g.id]=true;A.patch(k,{saltati:s1});return {t:g.n+' saltato '+q+'. La serie continua.',c:1};}
      if(g.legame==='briefing')return no('Il briefing si segna leggendo i capitoli.');
      if(g.legame==='diario'&&x.modo!=='da_fare')return A.get('diario',k)?{t:'Il diario di '+q+' c\'è già.'}:{t:'Dimmi com\'è andata e lo scrivo io, oppure aprilo.',vai:'#/diario'};
      if(x.modo==='da_fare'&&!valore(A,g,k)&&!((A.get('giorni',k)||{}).abitudini||{})[g.id])return {t:'Va bene, '+g.n+' resta da fare.'};
      var v=x.modo!=='da_fare',p={abitudini:{},saltati:{}};p.abitudini[g.id]=v;p.saltati[g.id]=null;if(g.obj){p.misure={};p.misure[g.id]=v?Math.max(valore(A,g,k),g.obj):0;}A.patch(k,p);return {t:g.n+(v?': fatto ':': da fare ')+q+'.',c:1};}
    case 'quantita':{
      if(!g)return no('Non trovo quell\'obiettivo.');if(!pas)return no(maiusc(q)+' deve ancora arrivare.');if(!g.obj)return una(A,Object.assign({},x,{fai:'segna',modo:'fatto'}));if(n==null||n<0)return no('Quanto? Dimmi un numero.');
      var ora=valore(A,g,k),nu=Math.max(0,Math.round(x.modo==='imposta'?n:x.modo==='togli'?ora-n:ora+n));if(nu===ora)return {t:g.n+' '+q+': resta a '+(g.u==='min'?minuti(ora):num(ora)+' '+(g.u||''))+'.'};if(g.u==='min'&&nu>1440)return no('Sono più di 24 ore: ricontrolla il numero.');
      var p2={misure:{},abitudini:{}};p2.misure[g.id]=nu;p2.abitudini[g.id]=nu>=g.obj;A.patch(k,p2);
      if(g.legame==='lettura'&&k===t&&x.modo!=='imposta'){var lb=libro(A);if(lb)A.put('libri',lb[0],Object.assign({},lb[1],{pagina:Math.max(0,Math.min(lb[1].pagine||99999,(lb[1].pagina||0)+nu-ora)),agg:Date.now()}));}
      return {t:g.n+' '+q+': '+(g.u==='min'?minuti(nu)+' su '+minuti(g.obj):num(nu)+' di '+g.obj+' '+(g.u||''))+(nu>=g.obj&&ora<g.obj?'. Obiettivo raggiunto!':'.'),c:1};}
    case 'pagina':{var b=libro(A);if(!b)return no('Non hai un libro in lettura. Aggiungilo in Studio.');if(n==null)return no('A che pagina sei?');var vec=b[1].pagina||0,pg=Math.max(0,Math.min(b[1].pagine||99999,Math.round(n)));A.put('libri',b[0],Object.assign({},b[1],{pagina:pg,agg:Date.now()}));
      var le=l.find(function(o){return o.legame==='lettura';});if(le&&le.obj&&pg!==vec){var to=Math.max(0,valore(A,le,t)+pg-vec),p3={misure:{},abitudini:{}};p3.misure[le.id]=to;p3.abitudini[le.id]=to>=le.obj;A.patch(t,p3);}
      return {t:'«'+b[1].titolo+'»: pagina '+pg+(pg>vec?', '+(pg-vec)+' in più.':'.'),c:1};}
    case 'sigarette':{if(!pas)return no(maiusc(q)+' deve ancora arrivare.');if(x.modo==='azzera'){n=0;x=Object.assign({},x,{modo:'imposta'});}else if(x.modo==='imposta'&&n===0&&fumoN(A,k))return no(maiusc(q)+' hai segnato '+sig(fumoN(A,k))+'. Se vuoi toglierle tutte dimmi «azzera le sigarette di '+q+'».');if(n==null)n=1;n=Math.round(n);if(n<0||n>AL_MASSIMO.sigarette)return no('Mi sembra un numero strano: quante sigarette?');
      var voci=R.FUMO.voci(A.get('fumo',k)),c0=voci.length,diff=x.modo==='imposta'?n-c0:x.modo==='togli'?-Math.min(n,c0):n,i;
      if(diff>0)for(i=0;i<diff;i++)A.fumo(k,'s:'+nid()+i,k===t?A.ora:'12:00');else for(i=0;i<-diff;i++)A.fumo(k,'s:'+voci[voci.length-1-i][0],null);
      var tot=c0+diff;if(!diff)return {t:maiusc(q)+' sei a '+sig(tot)+': non cambio niente.'};return {t:(diff>0?'Segnate '+diff:'Tolte '+-diff).replace(/^Segnate 1$/,'Segnata una').replace(/^Tolte 1$/,'Tolta una')+': '+q+' '+sig(tot)+(fumoLib(A,k)?'.':' su '+fumoLim(A,k)+'.'),c:1};}
    case 'limite_sigarette':{if(n==null||n<0||n>99)return no('Che limite vuoi?');var im=Object.assign({limite:fumoLim(A,t),liberi:[]},A.get('impostazioni','fumo')),ie=piu(t,-1);if(!(im.prima||[]).some(function(z){return z.fino===ie;}))im.prima=(im.prima||[]).concat({fino:ie,limite:im.limite,liberi:im.liberi,calo:im.calo});im.limite=Math.round(n);delete im.calo;A.put('impostazioni','fumo',im);return {t:'Da oggi il limite è '+sig(im.limite)+' al giorno.',c:1};}
    case 'giorno_senza_limite':{var at=x.attivo!==false;A.fumo(k,'libero',at);return {t:maiusc(q)+(at?' è senza limite.':' vale il limite.'),c:1};}
    case 'sposta_allenamento':{var a=x.a_giorno;if(!data_(a))return no('A quale giorno lo sposto?');var da=data_(x.giorno)?x.giorno:null,se=null,j;if(da)se=A.sessione(da);else for(j=0;j<14&&!se;j++){da=piu(t,j);se=A.sessione(da);}if(!se)return no('Non trovo un allenamento da spostare.');if(a<t)return no('Non posso spostarlo nel passato.');if(a===da)return {t:se.n+' è già '+quando(A,a)+'.'};
      var al=A.sessione(a),imp=Object.assign({},A.get('impostazioni','allenamento')),mv=Object.assign({},imp.spostamenti);mv[se.k]=a;if(al)mv[al.k]=da;imp.spostamenti=mv;A.put('impostazioni','allenamento',imp);return {t:se.n+' spostato a '+quando(A,a)+(al?', scambiato con '+al.n:'')+'.',c:1};}
    case 'scadenza':{if(!testo)return no('Che cosa scade?');A.put('scadenze',nid(),{titolo:maiusc(testo),data:k,fatto:false});return {t:'Scadenza aggiunta: '+maiusc(testo)+', '+q+'.',c:1};}
    case 'scadenza_fatta':{var sc=cerca(Object.entries(A.all('scadenze')).filter(function(z){return !z[1].fatto;}),testo,function(z){return z.titolo;});if(!sc)return no('Non trovo quella scadenza.');A.put('scadenze',sc[0],Object.assign({},sc[1],{fatto:true}));return {t:sc[1].titolo+': fatta.',c:1};}
    case 'promemoria':{if(!testo)return no('Che cosa ti ricordo?');var h=/^([01]?\d|2[0-3]):[0-5]\d$/.test(x.ora||'')?('0'+x.ora).slice(-5):'09:00';if(k<t||(k===t&&h<=A.ora))return no('Le '+h+' di '+q+' sono già passate: quando ti avviso?');A.put('promemoria',nid(),{titolo:maiusc(testo),data:k,ora:h,fatto:false});return {t:'Ti avviso '+q+' alle '+h+': '+maiusc(testo)+'.',c:1,avvisi:1};}
    case 'fattura':{var im2=+x.importo;if(!(im2>0))return no('Di che importo è la fattura?');var inc=x.incassata===true,f={data:k,importo:im2,nota:maiusc(testo),incassata:inc};if(inc)f.incasso=k;A.put('fatture',nid(),f);return {t:'Fattura aggiunta: '+(testo?maiusc(testo)+', ':'')+euro(im2)+', '+(inc?'già incassata.':'da incassare.'),c:1};}
    case 'incasso':{var ap=Object.entries(A.all('fatture')).filter(function(z){return z[1].incassata===false;}),ff=testo?cerca(ap,testo,function(z){return (z.nota||z.cliente||'')+' '+z.importo;}):ap.length===1?ap[0]:null;if(!ff)return no(ap.length?'Quale fattura? Da incassare: '+ap.map(function(z){return (z[1].nota||'senza nome')+' '+euro(z[1].importo);}).join(', ')+'.':'Non ci sono fatture da incassare.');A.put('fatture',ff[0],Object.assign({},ff[1],{incassata:true,incasso:k}));return {t:(ff[1].nota||'Fattura')+': '+euro(ff[1].importo)+' incassati '+q+'.',c:1};}
    case 'diario':{if(!pas)return no(maiusc(q)+' deve ancora arrivare.');var um=x.umore>=1&&x.umore<=5?Math.round(x.umore):null;if(!testo&&!um)return no('Che cosa scrivo?');var d=Object.assign({umore:null,energia:null,righe:['','',''],gratitudine:''},A.get('diario',k)),ri=[].concat(d.righe||[]);while(ri.length<3)ri.push('');if(testo){var z0=maiusc(testo);if(!ri[0])ri[0]=z0;else ri[0]=ri[0]+' '+z0;}d.righe=ri;if(um)d.umore=um;A.put('diario',k,d);return {t:'Scritto nel diario di '+q+'.'+(um?' Umore '+um+' su 5.':''),c:1};}
    case 'navigazione':{var mi=+x.miglia||0;if(!mi&&!x.da&&!x.verso)return no('Da dove a dove, e quante miglia?');var ult=Object.values(A.all('navigazioni')).sort(function(a,c){return a.inizio<c.inizio?1:-1;})[0]||{},fi=data_(x.al)&&x.al>=k?x.al:k;A.put('navigazioni',nid(),{barca:String(x.barca||ult.barca||''),da:maiusc(String(x.da||'')),a:maiusc(String(x.verso||'')),inizio:k,fine:fi,miglia:mi,ore:+x.ore||0,notte:+x.ore_notte||0,ruolo:x.ruolo==='skipper'?'skipper':'equipaggio',marea:false,nota:testo});return {t:'Aggiunta al logbook: '+[x.da,x.verso].filter(Boolean).map(function(z){return maiusc(String(z));}).join(' – ')+(mi?', '+num(mi)+' miglia':'')+'.',c:1};}
    case 'uscita':{var ge=x.genere||'daily',N=Math.round(+x.giorni)||0,SU=x.sunset===true?1:Math.round(+x.sunset)||0;if(N>1)ge='multi';if(k>t&&ge==='libero')return no(maiusc(q)+' deve ancora arrivare.');
      var us={data:k,tipo:ge==='libero'||ge==='altro'?ge:'uscita',giorni:ge==='multi'?Math.min(30,Math.max(2,N)):ge==='daily'?1:0,sunset:ge==='sunset'?Math.max(1,SU):ge==='libero'||ge==='altro'?0:SU,cliente:testo?maiusc(testo):''};if(['esclusiva','condivisa','trasferimento'].indexOf(x.formula)>=0)us.formula=x.formula;if(x.barca)us.barca=maiusc(String(x.barca).slice(0,40));
      ['ora','rientro'].forEach(function(z){if(/^\d{1,2}:\d\d$/.test(x[z]||''))us[z==='ora'?'partenza':'rientro']=('0'+x[z]).slice(-5);});if(testo&&us.tipo==='uscita'){us.clienti=[{id:nid(),n:maiusc(testo)}];us.cliente='';}var man=mancia(x,us);if(man)us.mance=[man];if(!us.cliente)delete us.cliente;A.put('uscite',nid(),us);
      var tot=ST.somma(ST.uscite(A,+k.slice(0,4)));return {t:(ge==='libero'?'Giorno libero segnato ':ge==='altro'?'Lavoro segnato ':({daily:'Daily',sunset:'Sunset',multi:'Uscita di '+us.giorni+' giorni'}[ge])+(ge!=='sunset'&&us.sunset?(us.sunset>1?' con '+us.sunset+' sunset':' con sunset'):'')+(ge==='sunset'?' segnato ':' segnata '))+(ge==='multi'?(k===t?'da oggi':'a partire '+(/^il /.test(q)?'dal'+q.slice(2):'da '+q)):q)+'.'+(us.tipo==='uscita'?' Nel '+k.slice(0,4)+' sono '+tot.uscite+(tot.uscite===1?' uscita':' uscite')+' e '+tot.sunset+' sunset.':''),c:1};}
    case 'aggiorna_uscita':{var lu=ST.uscite(A,+k.slice(0,4)).filter(function(z){return z.tipo==='uscita'&&z.data<=k&&k<=ST.fine(z);}).pop();if(!lu)return no('Non c\'è un\'uscita segnata '+q+'. Dimmi com\'è andata e la aggiungo.');var id=lu.id,nu2=Object.assign({},A.get('uscite',id)),fatto=[];
      if(+x.mancia>0){nu2.mance=ST.mance(nu2).concat(mancia(x,nu2));delete nu2.mancia;fatto.push('mancia di '+euro(+x.mancia)+(x.mancia_da?' da '+x.mancia_da:'')+(nu2.mance.length>1?', in tutto '+euro(ST.totMance(nu2)):''));}if(x.sunset){nu2.sunset=(+nu2.sunset||0)+(x.sunset===true?1:Math.round(+x.sunset)||0);fatto.push(nu2.sunset+' sunset');}if(testo){nu2.clienti=(nu2.clienti||[]).concat({id:nid(),n:maiusc(testo)});fatto.push(maiusc(testo));}['ora','rientro'].forEach(function(z){if(/^\d{1,2}:\d\d$/.test(x[z]||'')){nu2[z==='ora'?'partenza':'rientro']=('0'+x[z]).slice(-5);fatto.push((z==='ora'?'partenza ':'rientro ')+x[z]);}});if(x.barca){nu2.barca=maiusc(String(x.barca));fatto.push(nu2.barca);}
      if(!fatto.length)return no('Che cosa aggiungo all\'uscita?');A.put('uscite',id,nu2);return {t:'Uscita di '+q+' aggiornata: '+fatto.join(', ')+'.',c:1};}
    case 'a_bordo':{var on=x.attivo!==false,pe=((A.get('impostazioni','bordo')||{}).periodi||[]).map(function(z){return Object.assign({},z);}),gia=R.aBordo({periodi:pe},t);if(on===gia)return {t:on?'Sei già a bordo.':'Sei già a terra.'};A.put('impostazioni','bordo',{periodi:bordo(pe,on,t)});return {t:on?'Modalità a bordo attiva. Buon vento!':'Bentornato a terra.',c:1};}
    case 'traguardo':{var tr=cerca(Object.entries(A.all('traguardi')),testo,function(z){return z.titolo;});if(!tr||n==null)return no('Non trovo quel traguardo.');var nv=x.modo==='aggiungi'?(+tr[1].attuale||0)+n:n;A.put('traguardi',tr[0],Object.assign({},tr[1],{attuale:nv}));return {t:tr[1].titolo+': '+num(nv)+' di '+num(tr[1].obiettivo)+' '+(tr[1].unita||'')+'.',c:1};}
    case 'timer':{var gt=g&&g.tipo==='timer'?g:l.find(function(o){return o.tipo==='timer';});return gt?{vai:'timer:'+gt.id,t:''}:no('Non hai obiettivi con il timer.');}
    case 'apri':{var P={oggi:'#/',allenamento:'#/allenamento',studio:'#/studio',percorso:'#/studio/percorso',schede:'#/studio/schede',lettura:'#/studio/lettura',inglese:'#/studio/inglese',progressi:'#/progressi',andamento:'#/progressi/andamento',calendario:'#/progressi/calendario',lavoro:'#/lavoro',logbook:'#/studio/logbook',fumo:'#/fumo',diario:'#/diario',briefing:'/briefing/',impostazioni:'#/impostazioni'}[x.pagina];return P?{vai:P,t:''}:no('Non conosco quella pagina.');}
    case 'dato':return dato(A,x,g);
    case 'annulla':return A.annulla?(A.annulla()?{t:'Annullato.',c:1}:no('Non c\'è niente da annullare.')):no('Qui non posso annullare.');
    }
    return no('Questo non lo so ancora fare.');
  }
  function mancia(x,u){if(!(+x.mancia>0))return null;var m={id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),importo:+x.mancia,da:x.mancia_da?maiusc(String(x.mancia_da).slice(0,60)):(u.clienti||[]).length===1?u.clienti[0].n:''};if((x.mancia_per==='daily'||x.mancia_per==='sunset')&&+u.sunset&&+u.giorni===1)m.parte=x.mancia_per;return m;}
  function bordo(pe,on,t){if(on){var u=pe[pe.length-1];if(u&&(u.a===t||u.a===piu(t,-1)))delete u.a;else pe.push({da:t});return pe;}return pe.filter(function(z){if(z.a)return true;if(z.da===t)return false;z.a=piu(t,-1);return true;});}
  function periodo(A,da,a){
    var t=A.oggi,g=dow(t),ws=piu(t,-((g+6)%7)),m=t.slice(0,8)+'01';if(da===a)return quando(A,da);
    if(da===ws&&a>=t)return 'questa settimana';if(da===piu(ws,-7)&&a===piu(ws,-1))return 'la settimana scorsa';if(da===m&&a>=t)return 'questo mese';if(da===t.slice(0,4)+'-01-01'&&a>=t)return 'quest\'anno';
    var pm=piu(m,-1);if(da===pm.slice(0,8)+'01'&&a===pm)return 'il mese scorso';
    var f=function(k){return (+k.slice(8))+' '+MESI[+k.slice(5,7)-1];};return 'dal '+f(da)+' al '+f(a);
  }
  function dato(A,x,g){
    var t=A.oggi,da=data_(x.giorno)?x.giorno:t,a=data_(x.al)?x.al:da,c=x.cosa||x.obiettivo||'';if(a<da){var s=a;a=da;da=s;}
    var P=maiusc(periodo(A,da,a)),fin=a>t?t:a,gg=[],k;if(da>t)return {t:'Quel periodo deve ancora arrivare.'};for(k=da;k<=fin&&gg.length<800;k=piu(k,1))gg.push(k);var uno=gg.length===1;
    var nel=function(z){return z&&z>=da&&z<=a;},som=function(l){return l.reduce(function(p,q){return p+q;},0);};
    if(c==='manca'){var m=A.giornata(da).voci.filter(function(v){return !v.fatto&&!v.saltato;}).map(function(v){return v.g.n+(v.g.ora?' alle '+v.g.ora:'');});return {t:m.length?(da===t?'Ti '+(m.length===1?'manca ':'mancano '):P+': ')+m.join(', ')+'.':P+' è tutto fatto.'};}
    if(c==='traguardi'){var tg=Object.values(A.all('traguardi'));return {t:tg.length?tg.map(function(z){var m=(+z.obiettivo||0)-(+z.attuale||0);return z.titolo+': '+num(z.attuale)+' di '+num(z.obiettivo)+' '+(z.unita||'')+(m>0?', ne mancano '+num(m):', raggiunto');}).join('\n')+'.':'Non hai ancora traguardi.'};}
    if(c==='serie'){var se=R.serie(function(d){return A.giornata(d);},t);return {t:se===1?'Un giorno di fila.':se+' giorni di fila.'};}
    if(c==='sigarette'){var prim=Object.keys(A.all('fumo')).filter(function(z){return R.FUMO.quante(A.get('fumo',z));}).sort()[0];var fg=gg.filter(function(z){return prim&&z>=prim;});if(!fg.length)return {t:'Non ci sono sigarette segnate in quel periodo.'};var tot=som(fg.map(function(z){return fumoN(A,z);})),ult=uno&&R.FUMO.orari(A.get('fumo',da)).pop();return {t:P+': '+sig(tot)+(uno?(fumoLib(A,da)?'':' su '+fumoLim(A,da))+(ult&&tot?', l\'ultima alle '+ult:''):', in media '+num(tot/fg.length)+' al giorno')+'.'};}
    if(['sonno','peso'].indexOf(c)>=0||['umore','energia'].indexOf(c)>=0){var col=c==='sonno'||c==='peso'?'salute':'diario',F={sonno:ore,peso:function(z){return num(z)+' kg';},umore:function(z){return num(z)+' su 5';},energia:function(z){return num(z)+' su 5';}}[c],l=gg.map(function(z){return [z,(A.get(col,z)||{})[c]];}).filter(function(z){return z[1];});
      if(!l.length){if(col==='salute')for(var i=1;i<90;i++){var y=(A.get(col,piu(da,-i))||{})[c];if(y)return {t:'L\'ultimo dato è '+F(y)+', '+quando(A,piu(da,-i))+'.'};}return {t:'Non ho dati su '+c+' per quel periodo.'};}
      return {t:c==='peso'&&l.length>1?P+': da '+F(l[0][1])+' a '+F(l[l.length-1][1])+'.':P+(l.length>1?', in media: ':': ')+F(som(l.map(function(z){return z[1];}))/l.length)+'.'};}
    if(['fatturato','incassato','da_incassare'].indexOf(c)>=0){var fa=Object.values(A.all('fatture'));if(c==='da_incassare'){fa=fa.filter(function(f){return f.incassata===false;});return {t:fa.length?'Devi incassare '+euro(som(fa.map(function(f){return +f.importo||0;})))+': '+fa.map(function(f){return (f.nota||f.cliente||'senza nome')+' '+euro(f.importo);}).join(', ')+'.':'Non hai fatture da incassare.'};}
      fa=fa.filter(function(f){return nel(c==='incassato'?incasso(f):f.data);});return {t:P+(c==='incassato'?' hai incassato ':' hai fatturato ')+euro(som(fa.map(function(f){return +f.importo||0;})))+(fa.length?', '+fa.length+(fa.length===1?' fattura.':' fatture.'):'.')};}
    if(['uscite','sunset','mance','ore_in_mare'].indexOf(c)>=0){var lz=[];for(var yy=+da.slice(0,4);yy<=+a.slice(0,4);yy++)lz=lz.concat(ST.uscite(A,yy));var sz=ST.somma(lz.filter(function(z){return nel(z.data);}));return {t:P+': '+({uscite:sz.uscite+(sz.uscite===1?' uscita':' uscite')+(sz.sunset?' e '+sz.sunset+' sunset':''),sunset:sz.sunset+' sunset',mance:euro(sz.mance)+' di mance'+(sz.conMancia?' in '+sz.conMancia+(sz.conMancia===1?' uscita':' uscite'):''),ore_in_mare:num(sz.ore)+' ore in mare'}[c])+'.'};}
    if(c==='provvigioni'){var pz=[];for(var y2=+da.slice(0,4);y2<=+a.slice(0,4);y2++)pz=pz.concat(ST.provvigioni(A,y2));pz=pz.filter(function(z){return nel(z.data);});return {t:P+': '+euro(som(pz.map(function(z){return z.vale;})))+' di provvigioni'+(pz.length?', '+pz.length+(pz.length===1?' vendita':' vendite'):'')+'.'};}
    if(c==='miglia'){var na=Object.values(A.all('navigazioni')).filter(function(z){return nel(z.inizio);});return {t:P+': '+num(som(na.map(function(z){return +z.miglia||0;})),0)+' miglia'+(na.length?' in '+na.length+(na.length===1?' navigazione.':' navigazioni.'):'.')};}
    if(c==='completamento'){var fr=[];gg.filter(function(z){return z>=R.INIZIO;}).forEach(function(z){A.giornata(z).voci.forEach(function(v){if(!v.saltato&&(z!==t||v.fatto||uno))fr.push(v.fraz);});});return {t:fr.length?P+' hai completato il '+Math.round(som(fr)/fr.length*100)+'% degli obiettivi.':'Non ho dati per quel periodo.'};}
    if(!g){var o=obiettivi(A);g=o.find(function(z){return z.id===c;})||(cerca(o.map(function(z){return [z.id,z];}),c,function(z){return z.n;})||[])[1];}
    if(!g)return {t:'Non ho questo dato.',no:true};
    if(g.obj){var su=som(gg.map(function(z){return valore(A,g,z);}));return {t:g.n+', '+P.charAt(0).toLowerCase()+P.slice(1)+': '+(g.u==='min'?minuti(su):num(su,0)+' '+(g.u||''))+(uno?' su '+(g.u==='min'?minuti(g.obj):g.obj):'')+'.'};}
    var ff=0,nn=0;gg.forEach(function(z){if(z<R.INIZIO)return;var v=A.giornata(z).voci.find(function(w){return w.id===g.id;});if(v&&!v.saltato){nn++;if(v.fatto)ff++;}});
    return {t:g.n+', '+P.charAt(0).toLowerCase()+P.slice(1)+': '+(uno?(ff?'fatto':nn?'non ancora':'non previsto'):ff+' volte su '+nn)+'.'};
  }
  /* ---- le frasi più comuni, senza intelligenza artificiale: subito, senza rete e senza consumare la quota. Nel dubbio null ---- */
  var NUM={un:1,uno:1,una:1,due:2,tre:3,quattro:4,cinque:5,sei:6,sette:7,otto:8,nove:9,dieci:10,quindici:15,venti:20,trenta:30,quaranta:40,quarantacinque:45,cinquanta:50,sessanta:60};
  var piatto=function(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’'`]/g,' ').replace(/[^a-z0-9%,. ]/g,' ').replace(/\s+/g,' ').trim().replace(/[ .,]+$/,'');};
  function semplice(A,frase){
    var t=piatto(frase),w=t.split(' '),nn=w.map(function(x){return /^\d+([.,]\d+)?$/.test(x)?parseFloat(x.replace(',','.')):NUM[x];}).filter(function(x){return x!=null;}),o=A.oggi,ws=piu(o,-((dow(o)+6)%7)),m1=o.slice(0,8)+'01',mp=piu(m1,-1);
    if(!t)return null;
    if(/^(che ora e|che ore sono)$/.test(t))return {azioni:[],risposta:'Sono le '+A.ora+'.'};
    if(/^(cosa|che cosa|quanto)?( mi)? ?(manca|resta)( da fare)?( per)?( oggi)?$/.test(t)||/^(cosa|che cosa) (devo|mi resta da) fare( oggi)?$/.test(t))return {azioni:[{fai:'dato',cosa:'manca',giorno:o}],risposta:''};
    if(/^annulla( tutto)?$/.test(t))return {azioni:[{fai:'annulla'}],risposta:''};
    var ap=/^(apri|aprimi|vai a|vai al|vai alla|mostrami)( il| la| lo| l| i| le| gli)? (allenamento|studio|percorso|schede|lettura|inglese|progressi|andamento|calendario|lavoro|logbook|fumo|diario|briefing|impostazioni)$/.exec(t);if(ap)return {azioni:[{fai:'apri',pagina:ap[3]}],risposta:''};
    /* domande su un periodo chiaro */
    if(/^(quant|qual e|quale)/.test(t)){
      var p=/\bieri$/.test(t)?[piu(o,-1),piu(o,-1)]:/\bquesta settimana$/.test(t)?[ws,o]:/\b(la )?(settimana scorsa|scorsa settimana)$/.test(t)?[piu(ws,-7),piu(ws,-1)]:/\b(questo mese)$/.test(t)?[m1,o]:/\b(il )?(mese scorso|scorso mese)$/.test(t)?[mp.slice(0,8)+'01',mp]:/\b(quest anno)$/.test(t)?[o.slice(0,4)+'-01-01',o]:/\boggi$/.test(t)?[o,o]:null;
      var q=t.replace(/ (ieri|oggi|(in media )?(questa settimana|questo mese|quest anno|(la |il )?(settimana scorsa|scorsa settimana|mese scorso|scorso mese)))$/,'').replace(/ in media$/,'').replace(/^in media /,''),c=null;
      if(/^(quanto ho fumato|quante( sigarette)?( ho fumato| ho fatto)?|quante sigarette)$/.test(q)&&/fumat|sigarett/.test(q))c='sigarette';
      else if(/^quant[oe]( ore)? ho dormito$/.test(q))c='sonno';else if(/^(quanto peso|qual e il mio peso)$/.test(q))c='peso';
      else if(/^quanto ho fatturato$/.test(q))c='fatturato';else if(/^quanto ho (incassato|guadagnato)$/.test(q))c='incassato';else if(/^quanto devo (ancora )?incassare$/.test(q))c='da_incassare';
      else if(/^quant[oe]( ore| minuti)? ho studiato$/.test(q))c='yachtmaster';else if(/^(quanto ho letto|quante pagine ho letto)$/.test(q)){var gl=obiettivi(A).find(function(z){return z.legame==='lettura';});c=gl&&gl.id;}
      else if(/^quante uscite( ho fatto)?$/.test(q))c='uscite';else if(/^quanti sunset( ho fatto)?$/.test(q))c='sunset';else if(/^quante mance( ho preso)?$/.test(q))c='mance';
      else if(/^quant[ie] giorni di fila( ho fatto)?$/.test(q))c='serie';
      if(!c)return null;if(!p)p=['fatturato','incassato','uscite','sunset','mance'].indexOf(c)>=0?[o.slice(0,4)+'-01-01',o]:[o,o];return {azioni:[{fai:'dato',cosa:c,giorno:p[0],al:p[1]}],risposta:''};
    }
    var us=/^(?:oggi |ieri )?(?:ho fatto |segna |aggiungi )?(?:una |un |la |il )?(daily|sunset|giorno libero|giornata libera)( (?:e|con|piu) (?:un |il )?sunset)?(?: oggi| ieri)?$/.exec(t);if(us)return {azioni:[{fai:'uscita',genere:us[1]==='daily'?'daily':us[1]==='sunset'?'sunset':'libero',sunset:us[1]==='sunset'||us[2]?1:0,giorno:/\bieri\b/.test(t)?piu(o,-1):o}],risposta:''};
    /* cose da segnare: una sola, oggi o ieri, senza negazioni né giri di parole */
    if(nn.length>2||/\b(non|no|niente|nessun|nessuna|fa|fino|ultima|ultimo|quando|perche|come|anzi|tranne|forse|quasi|circa|dopo|prima|se|che|domani|settimana|mese|anno|ricorda\w*|lunedi|martedi|mercoledi|giovedi|venerdi|sabato|domenica)\b/.test(t))return null;
    var g=/\bieri\b/.test(t)?piu(o,-1):o;t=t.replace(/ ?\b(oggi|ieri|adesso)\b/g,'').trim();
    var sg=/^(aggiungi|segna|metti|togli|ho fumato|fumat[ae])( altre| altra)?( (?!sigarett)[a-z]+| \d+)?( sigarett[ae])?$/.exec(t);
    if(sg&&/sigarett|fumat/.test(t)&&nn.length<=1&&(!sg[3]||NUM[sg[3].trim()]||/\d/.test(sg[3])))return {azioni:[{fai:'sigarette',numero:nn[0]||1,modo:/^togli/.test(t)?'togli':'aggiungi',giorno:g}],risposta:''};
    var l=obiettivi(A),st=/^ho studiato (.+)$/.exec(t),le=/^ho letto (.+?) pagin[ae]$/.exec(t);
    if(st){var z=st[1],mi=null,ho=/^(un ora|1 ora|(\w+) ore)( e mezza| e mezzo)?$/.exec(z),mn=/^(\w+) minuti$/.exec(z),nu=function(x){return /^\d+$/.test(x)?+x:NUM[x];};if(ho){var h=ho[2]?nu(ho[2]):1;if(h)mi=h*60+(ho[3]?30:0);}else if(/^mezz ora$/.test(z))mi=30;else if(mn)mi=nu(mn[1]);if(mi&&l.some(function(y){return y.id==='yachtmaster';}))return {azioni:[{fai:'quantita',obiettivo:'yachtmaster',numero:mi,modo:'aggiungi',giorno:g}],risposta:''};return null;}
    if(le){var np=/^\d+$/.test(le[1])?+le[1]:NUM[le[1]],ol=l.find(function(y){return y.legame==='lettura';});return np&&ol?{azioni:[{fai:'quantita',obiettivo:ol.id,numero:np,modo:'aggiungi',giorno:g}],risposta:''}:null;}
    if(/^mi sono allenato$/.test(t)&&l.some(function(y){return y.legame==='allenamento';}))return {azioni:[{fai:'segna',obiettivo:'allenamento',modo:'fatto',giorno:g}],risposta:''};
    var fa=/^(?:ho fatto|segna|fatto|fatta) (?:il |la |lo |l |un |una )?(.+?)(?: come fatt[oa])?$/.exec(t),of=fa&&l.find(function(y){return piatto(y.n)===fa[1];});
    if(of&&!of.obj)return {azioni:[{fai:'segna',obiettivo:of.id,modo:'fatto',giorno:g}],risposta:''};
    return null;
  }
  /* perché non risponde. La quota gratuita riparte a mezzanotte di Greenwich */
  function scusa(perche,fuso){
    var o='';if(perche==='quota'){try{var d=new Date();d.setUTCHours(24,0,0,0);o=d.toLocaleTimeString('it-IT',Object.assign({hour:'2-digit',minute:'2-digit'},fuso?{timeZone:fuso}:{}));}catch(e){}}
    return (perche==='quota'?'Per oggi l\'assistente ha finito le richieste gratuite'+(o?': torna alle '+o:'')+'.':perche==='rete'?'Senza rete l\'assistente non c\'è.':'L\'assistente adesso non risponde, riprova tra poco.')+' Intanto capisco frasi semplici, come «ho fumato due sigarette», «ho studiato un\'ora» o «quanto ho letto questa settimana».';
  }
  return {semplice:semplice,scusa:scusa,contesto:contesto,ISTRUZIONI:ISTRUZIONI,leggi:leggi,esegui:esegui,bordo:bordo,incasso:incasso,piu:piu};
})();
if(typeof module==='object'&&module.exports)module.exports=COMANDI;
