/* MyLife · Chiedi: comandi e domande a parole. Le frasi comuni si capiscono qui, senza rete e senza AI;
   il resto lo interpreta l'AI di Apple sul telefono (ios/App/Chiedi.swift), che restituisce solo la scelta:
   a cambiare i dati è sempre esegui(), con «Annulla». Niente di quello che scrivi esce dal telefono. */
'use strict';
const piatto=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,' ').replace(/[^a-z0-9%,. ]/g,' ').replace(/\s+/g,' ').trim();
const NUMERI={un:1,uno:1,una:1,due:2,tre:3,quattro:4,cinque:5,sei:6,sette:7,otto:8,nove:9,dieci:10,quindici:15,venti:20,trenta:30,quaranta:40,cinquanta:50,sessanta:60};
function numeroIn(t){const o=/(\d+(?:[.,]\d+)?)\s*or[ae]\b/.exec(t);if(o)return Math.round(parseFloat(o[1].replace(',','.'))*60);if(/un ora e mezz/.test(t))return 90;if(/mezz ora/.test(t))return 30;if(/\bun ora\b/.test(t))return 60;
  const m=/\d+(?:[.,]\d+)?/.exec(t);if(m)return parseFloat(m[0].replace(',','.'));for(const p of t.split(' '))if(NUMERI[p])return NUMERI[p];return null;}
function giornoIn(t){
  const o=TODAY();if(/dopodomani/.test(t))return addDays(o,2);if(/\bdomani\b/.test(t))return addDays(o,1);if(/\bieri\b/.test(t))return addDays(o,-1);if(/\b(oggi|adesso|ora|stasera|stamattina)\b/.test(t))return o;
  const m=/\b(\d{1,2}) (gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\b/.exec(t);
  if(m){const y=+o.slice(0,4),k=a=>a+'-'+pad(MESI.indexOf(m[2])+1)+'-'+pad(+m[1]);return k(y)>=o?k(y):k(y+1);}
  const i=GNOMI.map(piatto).findIndex(g=>new RegExp('\\b'+g+'\\b').test(t));if(i>=0){const d=(i-dow(o)+7)%7||7;return addDays(o,d);}
  return null;
}
function obIn(t){
  const l=OB().filter(g=>!g.archiviato),dir=l.find(g=>t.includes(piatto(g.n)));if(dir)return dir;
  const sin=[['lettura',/\b(let|legg|pagin|libro)/],['allenamento',/\b(allen|palestra|gym|workout)/],['diario',/\bdiario/],['briefing',/\b(briefing|notizie)/],['yachtmaster',/\b(studi|yacht)/]];
  const s=sin.find(x=>x[1].test(t));if(s)return l.find(g=>g.id===s[0])||null;
  return l.find(g=>piatto(g.n).split(' ').some(p=>p.length>3&&t.includes(p.slice(0,-1))))||null;
}
function periodoIn(t){
  const o=TODAY(),ws=weekStart(o),m1=o.slice(0,8)+'01',sc=/\b(scors|passat|precedent)/.test(t);
  if(/\bieri\b/.test(t))return {da:addDays(o,-1),a:addDays(o,-1),n:'ieri'};
  if(/\bsettiman/.test(t))return sc?{da:addDays(ws,-7),a:addDays(ws,-1),n:'la settimana scorsa'}:{da:ws,a:o,n:'questa settimana'};
  if(/\bmese\b/.test(t)){if(!sc)return {da:m1,a:o,n:'questo mese'};const f=addDays(m1,-1);return {da:f.slice(0,8)+'01',a:f,n:'il mese scorso'};}
  if(/\banno\b/.test(t))return {da:o.slice(0,4)+'-01-01',a:o,n:'quest\'anno'};
  return {da:o,a:o,n:'oggi'};
}
/* frase → {az, …}. null = non capita */
function capisci(testo){
  const t=piatto(testo),n=numeroIn(t),g=giornoIn(t);if(!t)return null;
  const dom=/^(quant|qual|come|quand|che |cosa|media|mostra)/.test(t)||/\?\s*$/.test(testo);
  if(dom){
    if(/\b(cosa|che cosa)\b.*\b(manca|devo|resta|fare)/.test(t)||/mi manca/.test(t))return {az:'manca'};
    const p=periodoIn(t);
    if(/sigarett|fumat|fumo/.test(t))return {az:'domanda',m:'sigarette',p};
    if(/dorm|sonno/.test(t))return {az:'domanda',m:'sonno',p};if(/\bpes[oa]/.test(t))return {az:'domanda',m:'peso',p};if(/umore/.test(t))return {az:'domanda',m:'umore',p};
    if(/fattur|guadagn|incass/.test(t))return {az:'domanda',m:'fatturato',p:/mese|settiman|ieri|oggi/.test(t)?p:periodoIn('anno')};if(/miglia|navigat/.test(t))return {az:'domanda',m:'miglia',p:/mese|settiman/.test(t)?p:periodoIn('anno')};
    const o=obIn(t);if(o)return {az:'domanda',m:'ob',ob:o.id,p};
    if(/obiettiv|percentual|andat|settiman|mese/.test(t))return {az:'domanda',m:'fatto',p};
    return null;
  }
  if(/^(non|no)\b/.test(t)&&!/\bbordo\b/.test(t))return null;
  if(/limite/.test(t)&&/sigarett|fumo/.test(t)&&n!=null)return {az:'limite',n};
  if(/sigarett|\bfumat/.test(t))return {az:'sigaretta',n:Math.min(20,n||1)};
  if(/\b(sposta|rimanda)\b/.test(t)&&/allen|palestra/.test(t)&&g)return {az:'sposta',g};
  const mm=/^(?:ricordami(?: di)?|aggiungi (?:una )?scadenza|scadenza)\s+(.+)$/i.exec(testo.trim());
  if(mm&&g){const nome=mm[1].replace(/\b(entro\s+)?(il|per|di|a|la|lo)?\s*(\d{1,2}\s+(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)|dopodomani|domani|oggi|luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabato|domenica)(?![a-zà-ù])/gi,'').replace(/\s+/g,' ').trim();const pul=nome.replace(/^(il|lo|la|le|gli|i|di)\s+|^l['’]/i,'');if(pul)return {az:'scadenza',testo:maiusc(pul),g};}
  if(/\b(a bordo|mi imbarco|imbarcat)/.test(t))return {az:'bordo',v:!/\b(non|sbarcat)/.test(t)};if(/sbarcat/.test(t))return {az:'bordo',v:false};
  const o=obIn(t);
  if(/\bsalt[ao]/.test(t)&&o)return {az:'salta',ob:o.id,g:g||TODAY()};
  if(/\b(inizia|avvia|parti|comincia)/.test(t)&&(o||/timer/.test(t))){const x=o&&o.tipo==='timer'?o:OB().find(y=>y.tipo==='timer'&&!y.archiviato);if(o&&o.legame==='allenamento')return {az:'apri',dove:'#/allenamento'};return x?{az:'timer',ob:x.id}:null;}
  const ap=/\b(apri|vai|portami)/.test(t);if(ap){const S=[[/allen|palestra/,'#/allenamento'],[/studio/,'#/studio'],[/progress/,'#/progressi'],[/andamento|grafic/,'#/progressi/andamento'],[/lavoro|fattur|partita/,'#/lavoro'],[/logbook|navigaz/,'#/lavoro/logbook'],[/fumo|sigar/,'#/fumo'],[/diario/,'#/progressi/diario'],[/impostaz/,'#/impostazioni'],[/libr|lettur/,'#/studio/lettura'],[/briefing/,'/briefing/'],[/calendario/,'#/progressi/calendario']].find(x=>x[0].test(t));if(S)return {az:'apri',dove:S[1]};}
  if(o&&(/\b(fatt|segna|complet|finit|ho |aggiungi)/.test(t)||t===piatto(o.n)))return {az:'fatto',ob:o.id,n:o.obj?n:null,g:g&&g<=TODAY()?g:TODAY()};
  return null;
}
/* fa la cosa e risponde. Le modifiche si annullano dal messaggio in basso */
function esegui(c){
  const t=TODAY(),q=k=>k===t?'oggi':k===addDays(t,1)?'domani':k===addDays(t,-1)?'ieri':fmtShort(k),vai=h=>{if(h[0]==='/')location.href=h;else location.hash=h;};
  if(c.az==='domanda')return {r:rispondi(c)};
  if(c.az==='manca'){const l=giornataDi(t).voci.filter(v=>!v.fatto&&!v.saltato).map(v=>v.g.n+(v.g.ora?' alle '+v.g.ora:''));return {r:l.length?'Ti '+(l.length===1?'manca ':'mancano ')+l.join(', ')+'.':'Niente: per oggi hai finito.'};}
  if(c.az==='sigaretta'){const ids=[];for(let i=0;i<c.n;i++)ids.push(fumoPiu(t));toast('Segnate',()=>{ids.forEach(i=>DB.voce('fumo',t,'s:'+i,null));render(true);});return {r:'Fatto: '+fumoN(t)+(fumoLibero(t)?' oggi, senza limite.':' di '+fumoLim(t)+' oggi.')};}
  if(c.az==='limite'){const v=Math.max(0,Math.min(99,Math.round(c.n))),old=DB.get('impostazioni','fumo');fumoSalva({limite:v,calo:undefined});toast('Limite '+v,()=>{if(old)DB.put('impostazioni','fumo',old);else DB.del('impostazioni','fumo');render(true);});return {r:'Il limite ora è '+sig(v)+' al giorno.'};}
  if(c.az==='sposta'){const s=gymSessOf(t),x=s.gi>=0?s:gymDefault();if(!x||x.gi<0||c.g<t)return {r:'Non trovo un allenamento da spostare.'};const nome=titoloSess(sessione(x.w,x.gi));location.hash='#/allenamento/calendario';setTimeout(()=>gymSposta(x.w,x.gi,c.g),350);return {r:nome+' spostato a '+q(c.g)+'.',chiudi:true};}
  if(c.az==='scadenza'){const id=uid();DB.put('scadenze',id,{titolo:c.testo,data:c.g,fatto:false});toast('Aggiunta',()=>{DB.del('scadenze',id);render(true);});return {r:'«'+c.testo+'» per '+(c.g===t||c.g===addDays(t,1)?q(c.g):'il '+dataLunga(c.g))+', in Lavoro.'};}
  if(c.az==='bordo'){bordoCambia(c.v);return {r:c.v?'Modalità a bordo attiva. Buon vento!':'Bentornato a terra.'};}
  if(c.az==='apri'){vai(c.dove);return {r:'',chiudi:true};}
  const g=obDi(c.ob);if(!g)return {r:'Non trovo quell\'obiettivo.'};
  if(c.az==='timer'){pomoInizia(g.id);vai(rottaTimer(g));return {r:'',chiudi:true};}
  if(c.az==='salta'){if(!g.salta)return {r:g.n+' non si può saltare. Puoi cambiarlo nelle sue impostazioni.'};setSkip(c.g,g.id,true);toast('Saltato',()=>{setSkip(c.g,g.id,false);render(true);});return {r:g.n+' saltato '+q(c.g)+'. La serie continua.'};}
  if(c.az==='fatto'){
    if(g.legame==='diario'&&!DB.get('diario',c.g)){setTimeout(()=>diarioSheet(c.g),250);return {r:'',chiudi:true};}
    if(g.obj&&c.n){const old=dayDoc(c.g),v=REGOLE.valore(g,old)+Math.round(c.n);setMeasure(c.g,g.id,v);toast('Segnato',()=>{DB.put('giorni',c.g,old);render(true);});return {r:g.n+': '+v+' di '+g.obj+' '+(g.u||'')+(v>=g.obj?'. Fatto!':'.')};}
    segna(c.g,g,true);return {r:g.n+': fatto'+(c.g===t?'.':' '+q(c.g)+'.')};}
  return {r:'Non ho capito.'};
}
function rispondi(c){
  const gg=[];for(let k=c.p.da;k<=c.p.a&&gg.length<400;k=addDays(k,1))gg.push(k);const uno=gg.length===1,P=c.p.n,val=f=>gg.map(f).filter(x=>x!=null);
  if(c.m==='sigarette'){const v=val(M_GIORNO.sigarette),s=v.reduce((a,b)=>a+b,0);return !v.length?'Non hai ancora segnato sigarette.':maiusc(P)+' '+sig(s)+(uno?(fumoLibero(gg[0])?'.':' su un limite di '+fumoLim(gg[0])+'.'):', in media '+nIt(s/v.length)+' al giorno.');}
  if(['sonno','umore','peso'].includes(c.m)){const v=val(M_GIORNO[c.m]);if(!v.length&&uno&&c.m!=='umore'){for(let k=addDays(TODAY(),-1),i=0;i<60;k=addDays(k,-1),i++){const x=M_GIORNO[c.m](k);if(x!=null)return 'L\'ultimo dato è '+(c.m==='peso'?nIt(x)+' kg':oreTxt(x))+', '+(i?'il '+dataLunga(k):'ieri')+'.';}}if(!v.length)return 'Non ho dati per '+P+'.';const F={sonno:oreTxt,umore:x=>nIt(x)+' su 5',peso:x=>nIt(x)+' kg'}[c.m];return c.m==='peso'&&!uno?'Ora '+F(v[v.length-1])+', '+P+' da '+F(v[0])+'.':maiusc(P)+(uno?': ':', in media: ')+F(mediaDi(v))+'.';}
  if(c.m==='fatturato'){const l=Object.values(DB.all('fatture')).filter(f=>f.data>=c.p.da&&f.data<=c.p.a),s=l.reduce((a,f)=>a+(+f.importo||0),0);return maiusc(P)+' hai fatturato '+eur(s)+(l.length?' con '+l.length+(l.length===1?' fattura.':' fatture.'):'.');}
  if(c.m==='miglia'){const s=Object.values(DB.all('navigazioni')).filter(n=>n.inizio>=c.p.da&&n.inizio<=c.p.a).reduce((a,n)=>a+(+n.miglia||0),0);return maiusc(P)+' '+nIt(s,0)+' miglia.';}
  if(c.m==='fatto'){const p=media(c.p.da,c.p.a);return p==null?'Non ho dati per '+P+'.':maiusc(P)+' hai completato il '+p+'% degli obiettivi.';}
  const g=obDi(c.ob);if(!g)return 'Non trovo quell\'obiettivo.';
  if(g.obj){const s=gg.reduce((a,k)=>a+REGOLE.valore(g,dayDoc(k)),0);return g.n+', '+P+': '+(g.u==='min'?minTxt(s):nIt(s,0)+' '+(g.u||''))+'.';}
  let f=0,n=0;gg.forEach(k=>{const v=giornataDi(k).voci.find(x=>x.id===g.id);if(v&&!v.saltato){n++;if(v.fatto)f++;}});return g.n+', '+P+': '+(uno?(f?'fatto.':n?'non ancora.':'non previsto.'):f+' volte su '+n+'.');
}
/* la scelta dell'AI diventa lo stesso comando: qui si controlla tutto, non ci si fida del testo */
function daAI(r){
  if(!r||!r.azione)return null;const ob=()=>obIn(piatto(r.soggetto||'')),g=giornoIn(piatto(r.giorno||''))||(/^\d{4}-\d\d-\d\d$/.test(r.giorno||'')?r.giorno:null),n=r.numero>0?+r.numero:null,p=periodoIn(piatto(r.periodo||''));
  const o=ob();
  switch(r.azione){
    case 'sigaretta':return {az:'sigaretta',n:Math.min(20,Math.round(n||1))};case 'limite':return n?{az:'limite',n}:null;case 'sposta_allenamento':return g?{az:'sposta',g}:null;
    case 'scadenza':return g&&r.testo?{az:'scadenza',testo:maiusc(String(r.testo).slice(0,80)),g}:null;case 'manca':return {az:'manca'};
    case 'salta':return o?{az:'salta',ob:o.id,g:g||TODAY()}:null;case 'timer':{const x=o&&o.tipo==='timer'?o:OB().find(y=>y.tipo==='timer'&&!y.archiviato);return x?{az:'timer',ob:x.id}:null;}
    case 'fatto':return o?{az:'fatto',ob:o.id,n:o.obj?n:null,g:g&&g<=TODAY()?g:TODAY()}:null;
    case 'domanda':{const m=piatto(r.soggetto||''),x=capisci('quanto '+m+' '+piatto(r.periodo||''));return x&&x.az==='domanda'?Object.assign(x,{p}):null;}
  }
  return null;
}
const ESEMPI=['Cosa mi manca oggi?','Ho letto 20 pagine','Quanto ho studiato questa settimana?','Aggiungi una sigaretta','Sposta l\'allenamento a domani','Ricordami la revisione auto il 15 marzo'];
function chiediSheet(){
  const dial=[];let pensa=false;
  const f=foglio('Chiedi',f=>{
    f.el.innerHTML='<div class="man"></div><div class="shh"><div><h2>Chiedi</h2><p class="muted">Scrivi o detta un comando o una domanda</p></div>'+chiudiX+'</div>'+
      '<div class="dial" role="log" aria-live="polite">'+dial.map(([c,x])=>'<p class="'+c+'">'+esc(x)+'</p>').join('')+(pensa?'<p class="r_">…</p>':'')+'</div>'+
      '<form class="chf"><input class="t" id="ch_i" autocomplete="off" enterkeyhint="send" placeholder="Es. ho studiato 45 minuti" aria-label="Scrivi a MyLife"><button type="submit" class="ib pri" aria-label="Invia">'+ico('send',19)+'</button></form>'+
      (dial.length?'':'<div class="esem">'+ESEMPI.map(e=>'<button type="button">'+esc(e)+'</button>').join('')+'</div>');
    f.q('.chf').onsubmit=e=>{e.preventDefault();manda(f.q('#ch_i').value);};
    f.qq('.esem button').forEach(b=>b.onclick=()=>manda(b.textContent));});
  const manda=async x=>{x=x.trim();if(!x||pensa)return;dial.push(['d_',x]);let c=capisci(x);
    if(!c&&APP){pensa=true;f.ridisegna();try{c=daAI(await nativoApp({tipo:'chiedi',testo:x.slice(0,300),obiettivi:OB().filter(g=>!g.archiviato).map(g=>g.n)}));}catch(e){}pensa=false;}
    if(!c)dial.push(['r_','Non ho capito. Prova con «'+ESEMPI[dial.length%ESEMPI.length]+'».']);
    else{const r=esegui(c);render(true);if(r.chiudi)return f.chiudi();dial.push(['r_',r.r]);}
    f.ridisegna();const d=f.q('.dial');d.scrollTop=d.scrollHeight;f.q('#ch_i').focus();};
  setTimeout(()=>f.q('#ch_i').focus(),260);
}
