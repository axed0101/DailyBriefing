/* MyLife · le schermate nuove: Oggi, scheda e modifica di un obiettivo, Studio, Progressi, Lavoro, Impostazioni.
   Si carica PRIMA dello script di index.html e ne usa le funzioni comuni (DB, BR, $, esc, toast, date…).
   Le regole su cosa è previsto e quanto è fatto stanno in regole.js, le stesse del server; l'aspetto in tema.css. */
'use strict';

/* ================= obiettivi ================= */
const arg=i=>decodeURIComponent(location.hash.replace(/^#\/?/,'').split('/')[i]||'');
const perOrdine=(a,b)=>(a.ordine||0)-(b.ordine||0);
/* la raccolta "obiettivi"; finché è vuota (primo avvio, senza rete) quelli delle vecchie impostazioni */
function OB(){const e=Object.entries(DB.all('obiettivi'));
  return e.length?e.map(([id,g])=>Object.assign({},g,{id})).sort(perOrdine):REGOLE.daVecchie(DB.get('impostazioni','obiettivi'),DB.get('impostazioni','promemoria'));}
const obDi=id=>OB().find(g=>g.id===id);
function obSalva(g){const d=Object.assign({},g),id=d.id;delete d.id;
  if(!Object.keys(DB.all('obiettivi')).length)migraObiettivi();
  DB.put('obiettivi',id,d);applyObiettivi();}
function migraObiettivi(){OB().forEach(g=>{const d=Object.assign({},g);delete d.id;DB.put('obiettivi',g.id,d);});}
/* allenamento.js e le parti più vecchie usano ancora HABITS: si ricava dagli obiettivi */
function applyObiettivi(){
  HABITS.length=0;
  OB().filter(g=>g.legame!=='briefing').forEach(g=>HABITS.push({id:g.id,e:g.e||'✅',n:g.n,giorni:g.giorni||[],d:g.obj?g.obj+' '+(g.u||''):giorniTxt(g.giorni||[]),
    misura:g.obj?{u:g.u||'',obj:g.obj,passo:g.passo||1}:undefined,auto:g.legame==='diario'?'diario':undefined,custom:!g.legame&&g.id!=='yachtmaster'}));
}
const palestraIl=iso=>PIANO&&typeof gymIsDay==='function'&&gymWeekOf(iso)>=0?!!gymIsDay(iso):undefined;
const giornataDi=(iso,l)=>REGOLE.giornata(l||OB(),iso,{giorno:Object.assign({},dayDoc(iso),{capitoli:capsOf(iso)}),diario:!!DB.get('diario',iso),palestra:palestraIl(iso),bordo:aBordo(iso)});
const aBordo=iso=>REGOLE.aBordo(DB.get('impostazioni','bordo'),iso);
const serieOra=()=>{const l=OB();return REGOLE.serieDi(d=>giornataDi(d,l),TODAY());},streak=()=>serieOra().n;
/* medie di un periodo. Di oggi conta solo quello già fatto: la mattina la percentuale non crolla */
function media(da,a,id,l){
  const t=TODAY();l=l||OB();if(da<REGOLE.INIZIO)da=REGOLE.INIZIO;if(a>t)a=t;let s=0,n=0;
  for(let k=da;k<=a;k=addDays(k,1))giornataDi(k,l).voci.forEach(v=>{if(v.saltato||(id&&v.id!==id)||(k===t&&!v.fatto))return;s+=v.fraz;n++;});
  return n?Math.min(s>=n?100:99,Math.round(s*100/n)):null;
}
/* fatto / non fatto, con «Annulla» */
function segna(iso,g,v,zitto){
  const old=dayDoc(iso),caps=Object.assign({},capsOf(iso));
  if(g.legame==='briefing')setCaps(iso,CAPS.map(c=>c.g),v);
  else if(g.obj)setMeasure(iso,g.id,v?Math.max(REGOLE.valore(g,old),g.obj):0);
  else setHabit(iso,g.id,v);
  if(v&&isSkipped(iso,g.id))setSkip(iso,g.id,false);
  if(!zitto)toast(v?g.n+': fatto':g.n+': da fare',()=>{if(g.legame==='briefing')CAPS.forEach(c=>BR.setCap(iso,c.g,!!caps[c.g]));DB.put('giorni',iso,old);render(true);});
}
function setCaps(iso,quali,v){quali.forEach(c=>BR.setCap(iso,c,v));syncCaps();}

/* ================= pezzi comuni ================= */
const GNOMI=['domenica','lunedì','martedì','mercoledì','giovedì','venerdì','sabato'],LUNDOM=[1,2,3,4,5,6,0],INIZ=['D','L','M','M','G','V','S'];
const maiusc=s=>s.charAt(0).toUpperCase()+s.slice(1);
const minTxt=m=>{const h=Math.floor(m/60),r=m%60;return h?h+' h'+(r?' '+r+' min':''):r+' min';};
const giorniTxt=g=>{const s=LUNDOM.filter(x=>g.includes(x));if(s.length===7)return 'Ogni giorno';if(!s.length)return 'Nessun giorno';if(s.join()==='1,2,3,4,5')return 'Dal lunedì al venerdì';if(s.join()==='6,0')return 'Nel fine settimana';return maiusc(s.map(x=>GNOMI[x].slice(0,3)).join(', '));};
const icoOb=(g,s)=>'<span class="gi" style="--c:'+esc(g.col||REGOLE.COLORI[0])+'">'+(g.ic&&ICONE[g.ic]?ico(g.ic,s||22):esc(g.e||'✅'))+'</span>';
const gi=(n,c)=>'<span class="gi"'+(c?' style="--c:'+c+'"':'')+'>'+ico(n)+'</span>';
/* lo sfondo di ogni colore: fondo scuro uguale per tutti e una luce nell'angolo (progetto/DESIGN.md). Il giallo del briefing è «Sole» */
const LUCE={'#5CC0E6':'#2F9FD0AA','#FF8F6B':'#E46F4CAA','#B7A2FF':'#8B76E6AA','#F28DB2':'#DB6B9FAA','#5CD0C0':'#35ADA0AA','#9CCB6B':'#7DAA4FAA','#8FA3B5':'#8FA9C299',verde:'#2FA673BB'};
const tinta=c=>'--c:'+esc(c)+';--gr:'+(c==='#F3B52F'?'radial-gradient(75% 130% at 100% 0%,#F0A93A 0%,#A8622F66 38%,transparent 72%),#18263C':'radial-gradient(120% 150% at 100% 0%,'+(LUCE[c]||LUCE['#5CC0E6'])+' 0%,transparent 62%),#1A2533');
const SABBIA='#D9C3A0';
const fatIco=()=>'<span class="okk">'+ico('check',16,3)+'</span>';
const pallino=v=>v.fatto?fatIco():v.fraz>0?ringSvg(v.fraz,27,4,'var(--prog)'):'<span class="o"></span>';
/* riga di elenco: {ic,t,s,v,href,attr,cls,dx} */
const riga=o=>'<'+(o.href?'a href="'+o.href+'"':'button type="button"')+' class="r'+(o.cls?' '+o.cls:'')+'" '+(o.attr||'')+'>'+(o.ic||'')+'<span class="t"><b>'+o.t+'</b>'+(o.s?'<small>'+o.s+'</small>':'')+'</span>'+(o.v!=null?'<span class="v">'+o.v+'</span>':'')+(o.dx!=null?o.dx:'<span class="go">'+ico('chevron-right',18)+'</span>')+'</'+(o.href?'a':'button')+'>';
const testata=(t,dx)=>'<div class="bar top"><h1>'+esc(t)+'</h1>'+(dx||'')+'</div>';
const segmenti=(voci,cur)=>'<nav class="seg">'+voci.map(([h,n])=>'<a href="'+h+'"'+(h===cur?' class="on" aria-current="page"':'')+'>'+esc(n)+'</a>').join('')+'</nav>';
const vuoto=t=>'<div class="card empty" style="padding:16px">'+t+'</div>';

/* foglio dal basso: disegna(f) riempie f.el; f.chiudi() lo chiude. Si chiude anche toccando fuori o trascinando giù */
function foglio(nome,disegna,dopo){
  const v=document.createElement('div');v.className='sheet';
  v.innerHTML='<div class="sheetin" role="dialog" aria-modal="true" aria-label="'+esc(nome)+'" tabindex="-1"></div>';
  const el=v.firstChild,prima=document.activeElement;let chiuso=false;
  const f={el,q:s=>el.querySelector(s),qq:s=>[...el.querySelectorAll(s)],ridisegna:()=>{const y=el.scrollTop;disegna(f);el.scrollTop=y;},
    chiudi:()=>{if(chiuso)return;chiuso=true;v.classList.remove('on');document.removeEventListener('keydown',esc_);setTimeout(()=>v.remove(),200);if(prima&&prima.focus)prima.focus({preventScroll:true});dopo&&dopo();}};
  const esc_=e=>{if(e.key==='Escape')f.chiudi();};
  document.body.appendChild(v);disegna(f);document.addEventListener('keydown',esc_);
  requestAnimationFrame(()=>{v.classList.add('on');el.focus({preventScroll:true});});
  v.addEventListener('click',e=>{if(e.target===v||(e.target.closest&&e.target.closest('[data-chiudi]')))f.chiudi();});
  let y0=null,dy=0;
  el.addEventListener('touchstart',e=>{y0=el.scrollTop<=0&&!e.target.closest('input,textarea,select')?e.touches[0].clientY:null;dy=0;},{passive:true});
  el.addEventListener('touchmove',e=>{if(y0===null)return;dy=e.touches[0].clientY-y0;if(el.scrollTop>0)dy=0;el.style.transition='none';el.style.transform=dy>0?'translateY('+dy+'px)':'';},{passive:true});
  el.addEventListener('touchend',()=>{el.style.transition='';if(y0!==null&&dy>90)f.chiudi();else el.style.transform='';y0=null;});
  return f;
}
const chiudiX='<button type="button" class="ib" data-chiudi aria-label="Chiudi">'+ico('x',20)+'</button>';

/* ================= Oggi ================= */
let oggiIso=null,heroId=null,heroUltimo=null,fattoAperto=null,scorri=0;
const adessoHM=()=>{const d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes());};
const sessioneIl=iso=>{if(!PIANO||typeof gymSessOf!=='function')return null;const g=gymSessOf(iso);return g.gi>=0?sessione(g.w,g.gi):null;};
const briefingUscito=iso=>BR.iso===iso||Object.values(capsOf(iso)).some(Boolean);
/* cosa c'è da sapere di un obiettivo, in poche parole */
function dettaglio(v,iso){
  const g=v.g;
  if(g.legame==='briefing'){const c=capsOf(iso),n=CAPS.filter(k=>c[k.g]).length;return n===5?'5 capitoli':n?n+' di 5 capitoli':briefingUscito(iso)?'5 capitoli':'Non ancora uscito';}
  if(g.legame==='allenamento'){const s=sessioneIl(iso);return s?titoloSess(s)+', '+s.esercizi.length+' esercizi':'';}
  if(g.obj)return v.fatto&&v.val>=g.obj?v.val+' '+(g.u||''):v.val+' di '+g.obj+' '+(g.u||'');
  return '';
}
/* il pulsante giallo: cosa si fa davvero per questo obiettivo */
function azione(g,v,iso){
  const P=pomoState();
  if(g.legame==='briefing')return briefingUscito(iso)?{t:v.fraz?'Riprendi':'Leggi',href:'/briefing/'}:{t:'Esce ogni mattina',off:true};
  if(g.legame==='allenamento'){const s=sessioneIl(iso);if(s)return {t:'Inizia',href:'#/allenamento'};}
  if(g.legame==='lettura')return {t:'Aggiorna la pagina',href:'#/studio/lettura'};
  if(g.legame==='diario')return {t:'Scrivi',fai:()=>diarioSheet(iso)};
  if(g.tipo==='timer')return P&&P.id===g.id?{t:'Apri il timer',href:rottaTimer(g)}:{t:'Inizia '+POMO().studio+' min',fai:()=>{pomoInizia(g.id);location.hash=rottaTimer(g);}};
  if(g.tipo==='quantita'){const p=g.passo||1;return {t:'Aggiungi '+p,fai:()=>{const n=REGOLE.valore(g,dayDoc(iso))+p;setMeasure(iso,g.id,n);if(n>=g.obj)toast(g.n+': fatto');render(true);}};}
  return {t:'Segna come fatto',fai:()=>{segna(iso,g,true);render(true);}};
}
function vHome(){
  const t=TODAY();if(!oggiIso||oggiIso>t)oggiIso=t;
  const iso=oggiIso,oggi=iso===t,l=OB(),G=giornataDi(iso,l),st=streak(),ora=adessoHM();
  const fare=G.voci.filter(v=>!v.fatto&&!v.saltato),fatti=G.voci.filter(v=>v.fatto),salt=G.voci.filter(v=>v.saltato);
  /* settimana */
  const ws=weekStart(iso);
  const sett='<div class="sett">'+[0,1,2,3,4,5,6].map(i=>{const k=addDays(ws,i),fut=k>t,x=fut||k<REGOLE.INIZIO?null:giornataDi(k,l),p=x?(x.piena?1:x.pct/100):0;
    return '<button type="button" data-g="'+k+'" class="'+(k===t?'oggi ':'')+(fut?'fut ':'')+(k===iso&&!oggi?'sel':'')+'"'+(fut?' disabled':'')+' aria-label="'+esc(fmtLong(k))+(x?', '+x.pct+'%':'')+'">'+INIZ[dow(k)]+'<span class="c">'+ringSvg(p,40,4,x&&x.piena?'var(--ok)':'var(--prog)')+'<span>'+dateOf(k).getDate()+'</span></span></button>';}).join('')+'</div>';
  /* riquadro grande */
  let hero='',h=null;
  if(oggi&&fare.length){
    h=fare.find(v=>v.id===heroId)||fare[0];const g=h.g,A=azione(g,h,iso),P=pomoState(),corre=P&&P.id===g.id;
    let sub=dettaglio(h,iso);
    if(g.legame==='briefing'&&briefingUscito(iso)){const c=capsOf(iso),n=CAPS.find(k=>!c[k.g]);sub=(h.fraz?'Prossimo capitolo: ':'Si comincia da: ')+n.n;}
    if(g.legame==='lettura'){const b=libroAttuale();if(b)sub=esc(b.b.titolo)+' · '+sub;}
    if(corre)sub='<span data-mm>'+mmssP(P)+'</span> '+(P.pausa?'in pausa':P.fase==='pausa'?'di pausa':'di studio');
    const vis=g.legame==='briefing'?'<div class="tacche">'+CAPS.map(k=>'<i class="'+(capsOf(iso)[k.g]?'on':'')+'"></i>').join('')+'</div>':g.obj?ringSvg(h.fraz,50,6,'var(--prog)'):'';
    hero='<section class="hero'+(heroUltimo!==h.id?' entra'+(scorri<0?' dasx':scorri>0?' dadx':''):'')+'" id="hero" style="'+tinta(g.col)+'"><div class="su">'+ico(g.ic||'star',18)+'<span>'+(g.ora&&g.ora>ora&&!h.fraz&&!corre?'Alle '+g.ora:'Adesso')+'</span></div>'+
      '<button type="button" class="ce" data-ob="'+esc(g.id)+'"><span><h2>'+esc(g.n)+'</h2>'+(sub?'<p>'+(g.legame==='lettura'||corre?sub:esc(sub))+'</p>':'')+'</span>'+vis+'</button>'+
      (A.href?'<a class="btn" href="'+A.href+'">'+esc(A.t)+'</a>':'<button class="btn" type="button" id="h_go"'+(A.off?' disabled':'')+'>'+esc(A.t)+'</button>')+
      (fare.length>1?'<div class="punti" aria-hidden="true">'+fare.map(v=>'<i class="'+(v===h?'on':'')+'"></i>').join('')+'</div>':'')+'</section>';
  }else if(G.totale&&!fare.length){
    const d=addDays(iso,1),D=giornataDi(d,l).voci,p=D[0];
    hero='<section class="hero finita'+(heroUltimo!=='fine'?' entra':'')+'" style="'+tinta('verde')+'"><div class="su">'+ico('circle-check-big',18)+'<span>'+(oggi?'Per oggi hai finito':'Giornata completa')+'</span></div><div class="ce"><span><h2>'+(oggi?(st>1?st+' giorni di fila':'Tutto fatto'):'Tutto fatto')+'</h2>'+
      (oggi&&p?'<p>Domani: '+esc(p.g.n)+(p.g.ora?' alle '+p.g.ora:'')+(D.length>1?' e '+(D.length===2?'un\'altra cosa':'altre '+(D.length-1)+' cose'):'')+'</p>':'')+'</span></div></section>';
  }else if(!G.voci.length||!G.totale)hero=vuoto(iso<REGOLE.INIZIO?'MyLife conta dal 21 dicembre 2026.':'Niente in programma'+(oggi?' per oggi.':'.'));
  const aperto=fattoAperto===null?!oggi||!fare.length:fattoAperto;
  heroUltimo=h?h.id:G.totale&&!fare.length?'fine':null;scorri=0;
  const voce=v=>{const s=[v.fatto?'':v.g.ora,dettaglio(v,iso)].filter(Boolean);
    return '<div class="r'+(v.fatto?' fatta bassa':'')+'"><button type="button" class="corpo" data-ob="'+esc(v.id)+'">'+icoOb(v.g)+'<span class="t"><b>'+esc(v.g.n)+'</b>'+(v.fatto||!s.length?'':'<small>'+esc(s.join(' · '))+'</small>')+'</span>'+(v.fatto&&s.length?'<span class="v">'+esc(v.g.legame==='allenamento'?titoloSess(sessioneIl(iso)||{titolo:''}):s[0])+'</span>':'')+'</button>'+
      '<button type="button" class="sp" data-tic="'+esc(v.id)+'" aria-label="'+esc(v.g.n)+(v.fatto?': fatto, togli la spunta':': segna come fatto')+'">'+pallino(v)+'</button></div>';};
  const resto=fare.filter(v=>v!==h),focus=oggi?((DB.get('revisioni',addDays(weekStart(t),-7))||{}).focus||''):''; /* scritto nella revisione di domenica */
  /* scadenze vicine e revisione della domenica */
  const lim=addDays(t,7),scad=oggi?Object.entries(DB.all('scadenze')).filter(([,s])=>!s.fatto&&s.data<=lim).sort((a,b)=>a[1].data.localeCompare(b[1].data)):[];
  const extra=scad.map(([,s])=>riga({ic:gi('calendar-clock',SABBIA),t:esc(s.titolo),s:'Scadenza',v:'<span style="color:var(--scad)">'+traQuanto(s.data)+'</span>',href:'#/lavoro',dx:''})).join('')+
    (oggi&&dow(t)===0&&!DB.get('revisioni',ws)?riga({ic:gi('clipboard-check','#4CC58C'),t:'Revisione settimanale',s:'Com\'è andata la settimana',href:'#/progressi/revisione'}):'');
  app.innerHTML='<header class="testa"><div><p>'+(oggi?esc(fmtLong(iso)):'<a href="#/" id="h_oggi">Torna a oggi</a>')+'</p><h1>'+(oggi?'Oggi':iso===addDays(t,-1)?'Ieri':esc(maiusc(GNOMI[dow(iso)])+' '+dateOf(iso).getDate()))+'</h1></div><div class="dx"><span class="fuoco'+(st?'':' zero')+'" aria-label="'+st+' giorni di fila">'+ico('flame',21)+st+'</span><button type="button" class="ib" id="h_chiedi" aria-label="Chiedi">'+ico('sparkles',20)+'</button><a class="ib" href="#/impostazioni" aria-label="Impostazioni">'+ico('settings',21)+'</a></div></header>'+
    sett+(focus?'<a class="focus" href="#/progressi/revisione">'+ico('target',17)+'<span>'+esc(focus)+'</span></a>':'')+hero+
    (resto.length?'<div class="lab">'+(h?'Più tardi':'Non fatto')+'<span>'+resto.length+(resto.length===1?' cosa':' cose')+'</span></div><div class="g">'+resto.map(voce).join('')+'</div>':'')+
    (extra?'<div class="lab">Da ricordare</div><div class="g">'+extra+'</div>':'')+
    (fatti.length?'<div class="lab">Fatto<button type="button" id="h_fatto" aria-expanded="'+aperto+'">'+fatti.length+' '+ico(aperto?'chevron-up':'chevron-down',18)+'</button></div>'+(aperto?'<div class="g">'+fatti.map(voce).join('')+'</div>':''):'')+
    (salt.length?'<div class="lab">Saltato</div><div class="g">'+salt.map(v=>'<div class="r fatta bassa">'+icoOb(v.g)+'<span class="t"><b>'+esc(v.g.n)+'</b></span><button type="button" class="btnp sec" data-desalta="'+esc(v.id)+'">Annulla</button></div>').join('')+'</div>':'')+
    (oggi?'<button type="button" class="testo" id="h_nuovo" style="margin-top:14px">Nuovo obiettivo</button>':'');
  /* gesti */
  const trova=id=>G.voci.find(v=>v.id===id);
  app.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{oggiIso=b.dataset.g;heroId=null;render(true);});
  app.querySelectorAll('[data-ob]').forEach(b=>b.onclick=()=>obSheet(b.dataset.ob,iso));
  app.querySelectorAll('[data-tic]').forEach(b=>b.onclick=()=>{const v=trova(b.dataset.tic),g=v.g;
    if(v.fatto){if(g.legame==='diario'&&DB.get('diario',iso))return diarioSheet(iso);segna(iso,g,false);return render(true);}
    if(g.legame==='diario')return diarioSheet(iso);
    if(g.obj||g.legame==='briefing')return obSheet(g.id,iso);
    segna(iso,g,true);render(true);});
  app.querySelectorAll('[data-desalta]').forEach(b=>b.onclick=()=>{setSkip(iso,b.dataset.desalta,false);render(true);});
  const on=(s,f)=>{const e=$(s);if(e)e.onclick=f;};
  if(h)on('#h_go',()=>azione(h.g,h,iso).fai());
  on('#h_oggi',e=>{e.preventDefault();oggiIso=null;render(false);});
  on('#h_fatto',()=>{fattoAperto=!aperto;render(true);});
  on('#h_nuovo',()=>obEditor(null));on('#h_chiedi',()=>chiediSheet());
  /* scorrere il riquadro di lato passa a un'altra cosa */
  const he=$('#hero');if(he&&fare.length>1){let x0=null,y0,dx=0;
    he.addEventListener('touchstart',e=>{x0=e.touches[0].clientX;y0=e.touches[0].clientY;dx=0;},{passive:true});
    he.addEventListener('touchmove',e=>{if(x0===null)return;const a=e.touches[0].clientX-x0;if(Math.abs(e.touches[0].clientY-y0)>Math.abs(a)&&!dx){x0=null;return;}dx=a;he.style.transform='translateX('+a*.6+'px)';},{passive:true});
    he.addEventListener('touchend',()=>{he.style.transform='';if(x0===null||Math.abs(dx)<50)return;const i=fare.indexOf(h);scorri=dx<0?1:-1;heroId=fare[(i+scorri+fare.length)%fare.length].id;render(true);});}
}
/* il diario dalla notifica o dal widget: Oggi con il foglio aperto. Lo stesso per un obiettivo */
function vDiarioOggi(){history.replaceState(null,'','#/');oggiIso=null;vHome();diarioSheet(TODAY());}
function vObiettivo(){const id=arg(1);history.replaceState(null,'','#/');oggiIso=null;vHome();if(obDi(id))obSheet(id,TODAY());}

/* ================= scheda di un obiettivo ================= */
function obSheet(id,iso){
  if(!obDi(id))return;
  foglio(obDi(id).n,f=>{
    const g=obDi(id),G=giornataDi(iso),v=G.voci.find(x=>x.id===id)||{g,id,fraz:REGOLE.frazione(g,dayDoc(iso),!!DB.get('diario',iso)),val:REGOLE.valore(g,dayDoc(iso)),nonPrevisto:true};
    v.fatto=v.fraz>=1;const oggi=iso===TODAY(),salt=isSkipped(iso,id)&&!v.fatto,caps=capsOf(iso),b=g.legame==='lettura'&&libroAttuale();
    const sotto=b?b.b.titolo:g.obj?'':dettaglio(v,iso),quando=oggi?'':fmtLong(iso);
    const link=g.legame==='briefing'?briefingUscito(iso)&&['newspaper','Apri il briefing','/briefing/']:g.legame==='allenamento'?['dumbbell','Apri la scheda','#/allenamento']:g.legame==='lettura'?['library','Apri la libreria','#/studio/lettura']:g.tipo==='timer'?['timer','Apri il timer',rottaTimer(g)]:null;
    f.el.innerHTML='<div class="shtop" style="'+tinta(g.col)+'"><div class="man"></div><div class="shh"><div><h2>'+esc(g.n)+'</h2>'+(sotto||quando||v.nonPrevisto?'<p>'+esc([quando,sotto,v.nonPrevisto?'non previsto '+(oggi?'oggi':'quel giorno'):''].filter(Boolean).join(' · '))+'</p>':'')+'</div>'+chiudiX+'</div>'+
      (g.obj?'<div class="pas"><button type="button" class="ib" data-d="-1" aria-label="Meno">'+ico('minus',24)+'</button><div><input type="number" inputmode="numeric" min="0" value="'+v.val+'" aria-label="'+esc(g.n+' in '+(g.u||''))+'"><br>di '+g.obj+' '+esc(g.u||'')+'</div><button type="button" class="ib pri" data-d="1" aria-label="Più">'+ico('plus',24,2.4)+'</button></div>':'<div style="height:16px"></div>')+'</div>'+
      (g.legame==='briefing'?'<div class="g">'+CAPS.map(c=>'<button type="button" class="r bassa'+(caps[c.g]?' fatta':'')+'" data-cap="'+c.g+'"><span class="t"><b>'+esc(c.n)+'</b></span>'+(caps[c.g]?fatIco():'<span class="o"></span>')+'</button>').join('')+'</div><div style="height:14px"></div>':'')+
      (salt?'<button type="button" class="btn full sec" data-salta>Non saltarlo più</button>':
        g.legame==='diario'?'<button type="button" class="btn full" data-diario>'+(DB.get('diario',iso)?'Rileggi':'Scrivi')+'</button>':
        '<button type="button" class="btn full'+(v.fatto?' sec':'')+'" data-fatto>'+(v.fatto?'Togli la spunta':'Segna come fatto')+'</button>'+
        (g.salta&&!v.fatto&&!v.nonPrevisto?'<button type="button" class="testo" data-salta>'+(oggi?'Salta oggi':'Saltato quel giorno')+'</button>':''))+
      '<div class="lab">Come funziona</div><div class="g">'+
        (g.obj?riga({ic:gi('target'),t:'Obiettivo',v:g.obj+' '+esc(g.u||''),attr:'data-mod'}):'')+
        riga({ic:gi('calendar-days'),t:'Giorni',v:g.legame==='allenamento'&&palestraIl(iso)!==undefined?'Dal programma':giorniTxt(g.giorni||[]),attr:'data-mod'})+
        riga({ic:gi('bell'),t:'Promemoria',v:(g.promemoria||[]).join(', ')||'No',attr:'data-mod'})+'</div>'+
      (link?'<div class="g" style="margin-top:12px">'+riga({ic:gi(link[0]),t:link[1],href:link[2],attr:'data-chiudi'})+'</div>':'');
    const metti=n=>{const p=REGOLE.valore(g,dayDoc(iso));n=Math.max(0,Math.round(n)||0);setMeasure(iso,id,n);if(p<g.obj&&n>=g.obj)toast(g.n+': fatto');f.ridisegna();render(true);};
    f.qq('[data-d]').forEach(x=>x.onclick=()=>metti(v.val+(+x.dataset.d)*(g.passo||1)));
    const i=f.q('.pas input');if(i){i.onfocus=()=>i.select();i.onchange=()=>metti(+i.value);i.onkeydown=e=>{if(e.key==='Enter')i.blur();};}
    f.qq('[data-cap]').forEach(x=>x.onclick=()=>{setCaps(iso,[x.dataset.cap],!caps[x.dataset.cap]);f.ridisegna();render(true);});
    const on=(s,fn)=>{const e=f.q(s);if(e)e.onclick=fn;};
    on('[data-fatto]',()=>{segna(iso,g,!v.fatto);f.chiudi();render(true);});
    on('[data-diario]',()=>{f.chiudi();diarioSheet(iso);});
    on('[data-salta]',()=>{setSkip(iso,id,!salt);f.chiudi();render(true);if(!salt)toast(g.n+': saltato, la serie continua',()=>{setSkip(iso,id,false);render(true);});});
    f.qq('[data-mod]').forEach(x=>x.onclick=()=>{f.chiudi();obEditor(id);});
  });
}

/* ================= nuovo obiettivo / modifica ================= */
function obEditor(id){
  const nuovo=!id,l=OB(),t=TODAY();
  const g=nuovo?{id:'c_'+uid(),n:'',ic:'star',col:REGOLE.COLORI[l.length%7],tipo:'spunta',giorni:[0,1,2,3,4,5,6],ora:'09:00',promemoria:[],salta:true,dal:t,ordine:Math.max(0,...l.map(x=>x.ordine||0))+1}:JSON.parse(JSON.stringify(obDi(id)));
  const vecchi=(g.giorni||[]).slice(),doveV=g.dove||'',fisso=!!g.legame,gym=g.legame==='allenamento'&&palestraIl(t)!==undefined;let icone=nuovo;
  g.promemoria=g.promemoria||[];
  foglio(nuovo?'Nuovo obiettivo':'Modifica '+g.n,f=>{
    const tog=(k,v)=>'<input type="checkbox" class="tg" data-t="'+k+'"'+(v?' checked':'')+'>';
    const rg=(ic,t2,dx,s)=>'<label class="r">'+gi(ic)+'<span class="t"><b>'+t2+'</b>'+(s?'<small>'+s+'</small>':'')+'</span>'+dx+'</label>';
    f.el.innerHTML='<div class="man"></div><div class="shh" style="align-items:center">'+chiudiX+'<b>'+(nuovo?'Nuovo obiettivo':'Modifica')+'</b><button type="button" class="btnp" data-ok>'+(nuovo?'Crea':'Salva')+'</button></div>'+
      '<div style="display:flex;gap:14px;align-items:center;margin-top:20px;--c:'+esc(g.col)+'"><button type="button" class="pia" data-icone aria-label="Cambia icona">'+ico(g.ic||'star',28)+'</button><input class="nome" maxlength="40" placeholder="Come si chiama?" value="'+esc(g.n)+'" aria-label="Nome"></div>'+
      '<div class="cols">'+REGOLE.COLORI.map((c,i)=>'<button type="button" style="background:'+c+'" data-col="'+c+'" class="'+(c===g.col?'on':'')+'" aria-label="Colore '+(i+1)+'"></button>').join('')+'</div>'+
      (icone?'<div class="icos">'+ICONE_OBIETTIVI.map(n=>'<button type="button" data-ic="'+n+'" class="'+(n===g.ic?'on':'')+'" aria-label="'+n+'">'+ico(n,22)+'</button>').join('')+'</div>':'')+
      (fisso?'':'<div class="lab">Come si misura</div><div class="seg" style="margin:0">'+[['spunta','Fatto o no'],['quantita','Quantità'],['timer','Timer']].map(([k,n])=>'<button type="button" data-tipo="'+k+'" class="'+(k===g.tipo?'on':'')+'">'+n+'</button>').join('')+'</div>')+
      '<div class="lab">Quando</div><div class="g">'+
        (g.tipo!=='spunta'?'<div class="r">'+gi('target')+'<span class="t"><b>Al giorno</b></span><input class="num2" type="number" inputmode="numeric" min="1" data-n="obj" value="'+(g.obj||'')+'" aria-label="Quanto">'+(g.tipo==='timer'||fisso?'<span class="v">'+esc(g.u||'min')+'</span>':'<input class="num2 unita" data-n="u" maxlength="14" placeholder="bicchieri" value="'+esc(g.u||'')+'" aria-label="Unità">')+'</div>':'')+
        (gym?'<div class="r">'+gi('calendar-days')+'<span class="t"><b>Giorni</b><small>Li decide il programma. Per spostare una sessione usa il calendario di Allenamento.</small></span></div>':
          '<div class="r unariga">'+gi('calendar-days')+'<span class="t" style="flex:1 0 auto"><b>Giorni</b></span><span class="gg">'+LUNDOM.map(d=>'<button type="button" data-gio="'+d+'" class="'+(g.giorni.includes(d)?'on':'')+'" aria-label="'+GNOMI[d]+'" aria-pressed="'+g.giorni.includes(d)+'">'+INIZ[d]+'</button>').join('')+'</span></div>')+
        rg('clock','Orario','<input type="time" class="ora" data-n="ora" value="'+esc(g.ora||'')+'">','Decide l\'ordine in Oggi')+
      '</div><div class="g" style="margin-top:12px">'+rg('bell','Promemoria',tog('pm',g.promemoria.length))+
        g.promemoria.map((o,i)=>'<div class="r bassa"><span class="gi"></span><span class="t"><b style="font-weight:500">'+(i?'Ancora alle':'Alle')+'</b></span><input type="time" class="ora" data-pm="'+i+'" value="'+esc(o)+'" aria-label="Orario del promemoria">'+(i?'<button type="button" class="sp" data-pmx="'+i+'" aria-label="Togli">'+ico('x',18)+'</button>':'')+'</div>').join('')+
        (g.promemoria.length&&g.promemoria.length<4?'<button type="button" class="r bassa" data-pmpiu><span class="gi">'+ico('plus',20)+'</span><span class="t"><b style="font-weight:500">Aggiungi un orario</b></span></button>':'')+'</div>'+
      '<div class="g" style="margin-top:12px">'+rg('skip-forward','Si può saltare',tog('salta',g.salta),'Un giorno saltato non rompe la serie')+
        (g.tipo==='timer'?rg('book-open','Mostra in Studio',tog('sezione',g.sezione==='studio')):'')+
        '<div class="r" style="flex-wrap:wrap">'+gi('anchor')+'<span class="t"><b>Dove vale</b></span><div class="seg" style="margin:0;width:100%">'+[['','Sempre'],['terra','A terra'],['bordo','A bordo']].map(([k,n])=>'<button type="button" data-dove="'+k+'" class="'+(k===(g.dove||'')?'on':'')+'">'+n+'</button>').join('')+'</div></div>'+(fisso?'':rg('flag','Ha una data di fine',tog('fine',g.fine))+(g.fine?'<label class="r bassa"><span class="gi"></span><span class="t"><b style="font-weight:500">Fino al</b></span><input type="date" class="ora" data-n="fine" value="'+esc(g.fine)+'"></label>':''))+'</div>'+
      (nuovo?'':'<button type="button" class="testo" data-arch>Archivia</button><p class="hint" style="text-align:center;margin-top:0">Sparisce da Oggi, i giorni già segnati restano.</p>');
    /* i campi scritti si leggono prima di ridisegnare */
    const leggi=()=>{g.n=f.q('.nome').value.trim();const n=k=>f.q('[data-n='+k+']');
      if(n('obj'))g.obj=Math.max(0,Math.round(+n('obj').value)||0);if(n('u'))g.u=n('u').value.trim();if(n('fine'))g.fine=n('fine').value;
      if(n('ora')&&n('ora').value){const p=g.ora;g.ora=n('ora').value;if(g.ora!==p&&g.promemoria[0]===p)g.promemoria[0]=g.ora;}
      f.qq('[data-pm]').forEach(i=>{if(i.value&&i.dataset.toccato)g.promemoria[+i.dataset.pm]=i.value;});};
    const poi=fn=>()=>{leggi();fn();f.ridisegna();};
    const tutti=(s,fn)=>f.qq(s).forEach(b=>b.onclick=poi(()=>fn(b)));
    f.qq('[data-pm]').forEach(i=>i.oninput=()=>{i.dataset.toccato=1;});
    tutti('[data-icone]',()=>{icone=!icone;});tutti('[data-col]',b=>{g.col=b.dataset.col;});tutti('[data-ic]',b=>{g.ic=b.dataset.ic;});
    tutti('[data-tipo]',b=>{const k=b.dataset.tipo;if(k===g.tipo)return;g.tipo=k;if(k==='spunta'){delete g.obj;delete g.u;delete g.passo;}else if(k==='timer'){g.obj=30;g.u='min';g.passo=5;}else{g.obj=8;g.u='';g.passo=1;}});
    tutti('[data-gio]',b=>{const d=+b.dataset.gio;g.giorni=g.giorni.includes(d)?g.giorni.filter(x=>x!==d):g.giorni.concat(d);});
    tutti('[data-dove]',b=>{if(b.dataset.dove)g.dove=b.dataset.dove;else delete g.dove;});
    tutti('[data-pmpiu]',()=>{const [h]=g.promemoria[g.promemoria.length-1].split(':');g.promemoria.push(pad((+h+2)%24)+':00');});
    tutti('[data-pmx]',b=>{g.promemoria.splice(+b.dataset.pmx,1);});
    f.qq('[data-t]').forEach(c=>c.onchange=poi(()=>{const k=c.dataset.t,v=c.checked;
      if(k==='pm')g.promemoria=v?[g.ora||'09:00']:[];else if(k==='salta')g.salta=v;else if(k==='sezione')g.sezione=v?'studio':'';else if(k==='fine'){if(v)g.fine=addDays(t,30);else delete g.fine;}}));
    f.q('[data-ok]').onclick=()=>{leggi();
      if(!g.n){toast('Scrivi un nome');f.q('.nome').focus();return;}
      if(g.tipo!=='spunta'&&!g.obj){toast('Scrivi quanto vuoi fare al giorno');return;}
      if(!gym&&!g.giorni.length){toast('Scegli almeno un giorno');return;}
      if(g.tipo==='quantita'&&!fisso)g.passo=g.obj>=2000?500:g.obj>=200?50:g.obj>=60?5:1;
      g.promemoria=[...new Set(g.promemoria)].sort();
      /* i giorni nuovi valgono da oggi: per il passato restano quelli di prima */
      const ieri=addDays(t,-1);
      if(!nuovo&&vecchi.slice().sort().join()!==g.giorni.slice().sort().join()&&ieri>=(g.dal||REGOLE.INIZIO)&&!(g.prima||[]).some(p=>p.fino===ieri))g.prima=(g.prima||[]).concat({fino:ieri,giorni:vecchi});
      if(!nuovo){const nd=g.dove||'';if(doveV)g.dove=doveV;else delete g.dove;obDove(g,nd);}
      obSalva(g);f.chiudi();render(true);toast(nuovo?g.n+' aggiunto':'Salvato');};
    const ar=f.q('[data-arch]');if(ar)ar.onclick=()=>{const old=obDi(id);obSalva(Object.assign({},old,{archiviato:t}));f.chiudi();render(true);toast(old.n+' archiviato',()=>{obSalva(old);render(true);});};
  });
}
/* togliere dall'archivio: i giorni passati in archivio non contano come mancati */
function obRiprendi(g){const t=TODAY(),ieri=addDays(t,-1),x=Object.assign({},g);
  if(g.archiviato<=ieri)x.prima=(g.prima||[]).filter(p=>p.fino<g.archiviato).concat({fino:addDays(g.archiviato,-1),giorni:g.giorni},{fino:ieri,giorni:[]});
  delete x.archiviato;obSalva(x);}
function vElenco(){
  const l=OB(),t=TODAY(),fin=g=>g.archiviato||(g.fine&&g.fine<t),att=l.filter(g=>!fin(g)).sort((a,b)=>(a.ora||'99').localeCompare(b.ora||'99')),arch=l.filter(fin),base=REGOLE.BASE.map(b=>b.id);
  app.innerHTML=bar('Obiettivi','impostazioni').replace(/<\/div>$/,'<button type="button" class="ib pri" id="e_piu" aria-label="Nuovo obiettivo">'+ico('plus',22,2.4)+'</button></div>')+
    '<div class="g">'+att.map(g=>riga({ic:icoOb(g),t:esc(g.n),s:esc([g.ora,g.legame==='allenamento'&&palestraIl(t)!==undefined?'Dal programma':giorniTxt(g.giorni||[]),g.obj?g.obj+' '+(g.u||''):''].filter(Boolean).join(' · ')),attr:'data-e="'+esc(g.id)+'"'})).join('')+'</div>'+
    (arch.length?'<div class="lab">Archivio</div><div class="g">'+arch.map(g=>'<div class="r fatta">'+icoOb(g)+'<span class="t"><b>'+esc(g.n)+'</b></span><button type="button" class="btnp sec" data-rip="'+esc(g.id)+'">Riprendi</button>'+(base.includes(g.id)?'':'<button type="button" class="sp" data-via="'+esc(g.id)+'" aria-label="Elimina '+esc(g.n)+'">'+ico('trash-2',19)+'</button>')+'</div>').join('')+'</div>':'');
  $('#e_piu').onclick=()=>obEditor(null);
  app.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>obEditor(b.dataset.e));
  app.querySelectorAll('[data-rip]').forEach(b=>b.onclick=()=>{const g=obDi(b.dataset.rip);if(g.fine&&g.fine<t)delete g.fine;if(g.archiviato)obRiprendi(g);else obSalva(g);render(true);});
  app.querySelectorAll('[data-via]').forEach(b=>b.onclick=()=>{const id=b.dataset.via,old=DB.get('obiettivi',id);if(!confirm('Elimino «'+old.n+'» per sempre? Sparisce anche dai progressi.'))return;DB.del('obiettivi',id);render(true);toast('Eliminato',()=>{DB.put('obiettivi',id,old);render(true);});});
}

/* ================= timer (pomodoro) =================
   stato nel telefono: {id, fase:'studio'|'pausa', fine:ms, durata:min, pausa:{resta:ms}|null}
   a fine sessione i minuti vanno nell'obiettivo di oggi. */
const POMO_K='mylife.pomo';
const POMO=()=>Object.assign({studio:25,pausa:5},(DB.get('impostazioni','obiettivi')||{}).pomodoro);
const pomoState=()=>{try{const p=JSON.parse(localStorage.getItem(POMO_K)||'null');if(p&&!p.id)p.id='yachtmaster';return p;}catch(e){return null;}};
const pomoSave=p=>{try{if(p)localStorage.setItem(POMO_K,JSON.stringify(p));else localStorage.removeItem(POMO_K);}catch(e){}
  /* nell'app: conto alla rovescia sulla schermata di blocco e avviso alla fine */
  if(APP)nativoApp(p&&!p.pausa?{tipo:'studio',nome:(obDi(p.id)||{}).n||'Studio',fase:p.fase,inizio:p.fine-p.durata*60000,fine:p.fine}:{tipo:'studio'}).catch(()=>{});};
const pomoLeft=P=>P?(P.pausa?P.pausa.resta:Math.max(0,P.fine-Date.now())):0;
const mmssP=P=>{const s=Math.ceil(pomoLeft(P)/1000);return Math.floor(s/60)+':'+pad(s%60);};
const rottaTimer=g=>g.sezione==='studio'?'#/studio/'+g.id:'#/timer/'+g.id;
const sessioniDi=(iso,id)=>{const d=dayDoc(iso);return (d.sessioni||{})[id]||(id==='yachtmaster'&&d.pomodori)||0;};
let audioCtx=null;
function beep(n){try{audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();for(let i=0;i<(n||0);i++){const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.frequency.value=880;o.connect(g);g.connect(audioCtx.destination);const t=audioCtx.currentTime+i*.35;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.3,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.25);o.start(t);o.stop(t+.3);}}catch(e){}if(n&&navigator.vibrate)navigator.vibrate([200,100,200]);}
function pomoInizia(id){const o=POMO();beep(0);pomoSave({id,fase:'studio',fine:Date.now()+o.studio*60000,durata:o.studio,pausa:null});}
/* i minuti vanno al giorno in cui è finita la sessione, anche se riapri l'app la mattina dopo */
function pomoAccredita(id,min,fine){
  const iso=fine?isoOf(new Date(fine)):TODAY(),g=obDi(id);if(!g||!g.obj)return;const p=REGOLE.valore(g,dayDoc(iso));setMeasure(iso,id,p+min);percMinuti(id,min);
  DB.put('giorni',iso,Object.assign({},dayDoc(iso),{sessioni:Object.assign({},dayDoc(iso).sessioni,{[id]:sessioniDi(iso,id)+1})}));
  if(p<g.obj&&p+min>=g.obj)setTimeout(()=>toast(g.n+': fatto'),1500);
}
function pomoTick(){
  const P=pomoState();if(!P||P.pausa)return;
  if(Date.now()<P.fine){document.querySelectorAll('[data-mm]').forEach(t=>{t.textContent=mmssP(P);});const r=$('#pomo_r');if(r)r.innerHTML=ringSvg(1-pomoLeft(P)/(P.durata*60000),226,11,'var(--prog)');return;}
  const o=POMO();
  if(P.fase==='studio'){pomoAccredita(P.id,P.durata,P.fine);beep(3);const fineP=P.fine+o.pausa*60000;
    if(Date.now()<fineP){pomoSave({id:P.id,fase:'pausa',fine:fineP,durata:o.pausa,pausa:null});toast('Sessione completata: '+o.pausa+' minuti di pausa');}
    else{pomoSave(null);toast('Sessione completata');}
  }else{pomoSave(null);beep(2);toast('Pausa finita');}
  if(['studio','timer',''].includes(lastView))render(true);
}
setInterval(pomoTick,1000);
function pannelloTimer(g){
  const iso=TODAY(),o=POMO(),P0=pomoState(),altro=P0&&P0.id!==g.id?obDi(P0.id):null,P=altro?null:P0,cur=REGOLE.valore(g,dayDoc(iso)),fatte=sessioniDi(iso,g.id),nSess=Math.max(Math.ceil(g.obj/o.studio),fatte);
  let sett=0;for(let k=weekStart(iso);k<=iso;k=addDays(k,1))sett+=REGOLE.valore(g,dayDoc(k));
  const cosa=!P?'Pronto':P.fase==='pausa'?'Pausa':P.pausa?'In pausa':'Concentrazione',b=(id,ic,t,c)=>'<button class="btn'+(c?' sec':'')+'" id="'+id+'" type="button">'+(ic?ico(ic,18,2.2):'')+t+'</button>';
  return '<section class="hero timer" style="'+tinta(g.col)+'"><div class="q"><span id="pomo_r">'+ringSvg(P?1-pomoLeft(P)/(P.durata*60000):0,226,11,'var(--prog)')+'</span><div><span>'+cosa+'</span><b'+(P?' data-mm':'')+'>'+(P?mmssP(P):o.studio+':00')+'</b><span>'+(P&&P.fase==='pausa'?fatte+' di '+nSess+' sessioni':(Math.min(fatte+1,nSess))+'ª sessione di '+nSess)+'</span></div></div>'+
    '<div class="due">'+(!P?b('po_go','play','Inizia'):(P.pausa?b('po_res','play','Riprendi'):b('po_pau','pause','Pausa'))+(P.fase==='studio'?b('po_stop','','Termina',1):b('po_skip','','Salta la pausa',1)))+'</div></section>'+
    (altro?'<p class="hint">C\'è già un timer in corso per '+esc(altro.n)+': se inizi qui, quello si ferma.</p>':'')+
    '<div class="lab">Oggi</div><div class="g"><button type="button" class="r" id="po_cor" style="flex-wrap:wrap"><span class="t"><b>'+cur+' di '+g.obj+' '+esc(g.u||'min')+'</b></span><span class="v">Correggi</span><span class="meter" style="width:100%;margin:0 0 6px"><i style="width:'+Math.min(100,cur*100/g.obj)+'%"></i></span></button>'+
    '<div class="r">'+gi('calendar-range')+'<span class="t"><b>Questa settimana</b></span><span class="v" style="color:var(--ink);font-weight:600">'+minTxt(sett)+'</span></div></div>';
}
function legaTimer(g){
  const on=(s,fn)=>{const e=$(s);if(e)e.onclick=()=>{fn();render(true);};};
  on('#po_go',()=>pomoInizia(g.id));on('#po_skip',()=>pomoSave(null));
  on('#po_pau',()=>{const p=pomoState();p.pausa={resta:pomoLeft(p)};pomoSave(p);});
  on('#po_res',()=>{const p=pomoState();p.fine=Date.now()+p.pausa.resta;p.pausa=null;pomoSave(p);});
  on('#po_stop',()=>{const p=pomoState(),m=Math.floor((p.durata*60000-pomoLeft(p))/60000);if(!confirm(m>=1?'Termino e conto '+m+(m===1?' minuto':' minuti')+'?':'Termino la sessione?'))return;pomoSave(null);if(m>=1)setMeasure(TODAY(),g.id,REGOLE.valore(g,dayDoc(TODAY()))+m);if(m>=1)percMinuti(g.id,m);});
  const c=$('#po_cor');if(c)c.onclick=()=>obSheet(g.id,TODAY());
}
function vTimer(){const g=obDi(arg(1));if(!g||!g.obj){location.replace('#/');return;}app.innerHTML=bar(g.n,'')+pannelloTimer(g);legaTimer(g);}

/* ================= Studio ================= */
const studioOb=()=>OB().filter(g=>g.sezione==='studio'&&g.legame!=='lettura'&&g.obj&&!g.archiviato&&!(g.fine&&g.fine<TODAY()));
const studioTesta=k=>{const v=studioOb().map(g=>['#/studio/'+g.id,g.n]).concat([['#/studio/lettura','Lettura'],['#/studio/inglese','Inglese']]);
  return testata('Studio','<button type="button" class="ib" id="st_imp" aria-label="Impostazioni di Studio">'+ico('settings-2',21)+'</button>')+segmenti(v,'#/studio/'+k);};
function vStudio(){
  const l=studioOb(),k=arg(1)||(l[0]?l[0].id:'lettura'),g=l.find(x=>x.id===k);
  if(k==='percorso')return vPercorso();if(k==='schede')return vSchede();
  if(k==='logbook'){app.innerHTML=bar('Logbook','studio').replace(/<\/div>$/,'<button type="button" class="ib pri" id="l_nav" aria-label="Nuova navigazione">'+ico('plus',22,2.4)+'</button></div>')+logbookHtml();return legaLogbook();}
  if(g){const y=g.id==='yachtmaster'||!l.some(x=>x.id==='yachtmaster');app.innerHTML=studioTesta(k)+pannelloTimer(g)+(y?versoEsame(g.id==='yachtmaster'):'');legaTimer(g);if(y)legaVerso();}
  else if(k==='inglese')vInglese();else vLettura();
  const b=$('#st_imp');if(b)b.onclick=studioImp;
}
function studioImp(){
  foglio('Impostazioni di Studio',f=>{const o=POMO(),n=(k,v)=>'<input class="num2" type="number" inputmode="numeric" min="1" data-n="'+k+'" value="'+v+'" aria-label="'+k+'"><span class="v">min</span>';
    f.el.innerHTML='<div class="man"></div><div class="shh"><h2>Studio</h2>'+chiudiX+'</div><div class="lab">Timer</div><div class="g"><label class="r">'+gi('timer')+'<span class="t"><b>Concentrazione</b></span>'+n('studio',o.studio)+'</label><label class="r">'+gi('coffee')+'<span class="t"><b>Pausa</b></span>'+n('pausa',o.pausa)+'</label></div>'+
      '<div class="lab">Obiettivi</div><div class="g">'+OB().filter(g=>g.sezione==='studio'&&!g.archiviato).map(g=>riga({ic:icoOb(g),t:esc(g.n),v:g.obj?g.obj+' '+esc(g.u||''):'',attr:'data-e="'+esc(g.id)+'"'})).join('')+'</div>';
    f.qq('[data-n]').forEach(i=>i.onchange=()=>{const v=Math.round(+i.value);if(!v||v<1||v>180){toast('Scrivi un numero da 1 a 180');return;}DB.put('impostazioni','obiettivi',Object.assign({},DB.get('impostazioni','obiettivi'),{pomodoro:Object.assign(POMO(),{[i.dataset.n]:v})}));render(true);});
    f.qq('[data-e]').forEach(b=>b.onclick=()=>{f.chiudi();obEditor(b.dataset.e);});});
}
/* ---- parole inglesi: le stesse del briefing, con lo stesso calendario di ripasso ---- */
const RIPASSO=[0,1,2,4,7,15,30];
let mazzo=null;
function vInglese(){
  const t=TODAY(),W=Object.entries(BR.read().words||{}).filter(([,w])=>w&&w.en&&w.it),due=W.filter(([,w])=>(w.due||'')<=t);
  const testa=studioTesta('inglese'),fine=mazzo&&mazzo.i>=mazzo.l.length;
  if(!mazzo||fine){
    app.innerHTML=testa+'<div class="gran"><div><b>'+W.length+'</b><small>'+(W.length===1?'parola nel tuo mazzo':'parole nel tuo mazzo')+'</small></div></div>'+
      (fine?'<div class="hero finita" style="'+tinta('verde')+';margin-top:20px"><div class="su">'+ico('circle-check-big',18)+'Ripasso finito</div><div class="ce"><span><h2>'+mazzo.ok+' su '+mazzo.l.length+' a memoria</h2></span></div></div>':'')+
      '<div class="lab">Ripasso</div><div class="g">'+(due.length?riga({ic:gi('rotate-ccw','#5CC0E6'),t:'Da ripassare oggi',v:due.length,attr:'data-mz="due"'}):'<div class="r">'+gi('check','#4CC58C')+'<span class="t"><b>Niente da ripassare oggi</b></span></div>')+
      (W.length?riga({ic:gi('layers','#5CC0E6'),t:'Dieci parole a caso',s:'Non cambia il calendario del ripasso',attr:'data-mz="caso"'}):'')+'</div>'+
      (W.length?'':'<p class="hint">Le parole arrivano dal capitolo Inglese del briefing, quando finisci il quiz.</p>');
    app.querySelectorAll('[data-mz]').forEach(b=>b.onclick=()=>{const c=b.dataset.mz==='caso',l=(c?W.slice():due.slice()).map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]).slice(0,c?10:30);mazzo={l,i:0,ok:0,gira:false,caso:c};render(false);});
  }else{
    const [k,w]=mazzo.l[mazzo.i];
    app.innerHTML=testa+'<div class="lab" style="margin-top:0">'+(mazzo.i+1)+' di '+mazzo.l.length+'<button type="button" id="mz_x">Chiudi</button></div>'+
      '<button type="button" class="hero flash" id="mz_g" style="'+tinta('#5CC0E6')+'"><b>'+esc(w.en)+'</b>'+(mazzo.gira?'<span style="font-size:19px">'+esc(w.it)+'</span>'+(w.sp?'<span style="opacity:.8;font-size:14.5px">'+esc(w.sp)+'</span>':''):'<span style="opacity:.75">Tocca per vedere la traduzione</span>')+'</button>'+
      '<div class="two" style="margin-top:14px"><button type="button" class="btn sec" data-so="0">Non ancora</button><button type="button" class="btn" data-so="1">La so</button></div>';
    $('#mz_x').onclick=()=>{mazzo=null;render(false);};$('#mz_g').onclick=()=>{mazzo.gira=!mazzo.gira;render(true);};
    app.querySelectorAll('[data-so]').forEach(b=>b.onclick=()=>{const so=b.dataset.so==='1';if(so)mazzo.ok++;
      if(!mazzo.caso){const j=BR.read(),p=(j.words||{})[k];if(p){const box=so?Math.min(6,(p.box||0)+1):1;j.words[k]=Object.assign({},p,{box,due:addDays(t,RIPASSO[box]),ultimo:t,errori:(p.errori||0)+(so?0:1)});BR.write(j);}}
      mazzo.i++;mazzo.gira=false;if(mazzo.i>=mazzo.l.length&&window.MLParole)MLParole.sync();render(true);});
  }
}

/* ================= Progressi ================= */
let progPer='settimana',progOff=0;
/* la serie perdona un giorno storto al mese */
function jollyTxt(){const s=serieOra(),j=s.jolly.filter(d=>d.slice(0,7)===TODAY().slice(0,7))[0];return '<p class="hint">Serie: '+(s.n===1?'1 giorno':s.n+' giorni')+'. '+(j?'Il jolly di questo mese ha coperto '+fmtShort(j)+'.':'Un giorno storto al mese non la interrompe.')+'</p>';}
function vProgressi(){
  const s=arg(1);
  if(s==='calendario'){app.innerHTML=bar('Calendario','progressi')+'<div class="card" id="cal"></div><p class="hint">Verde: giornata completa. Tinta: fatta in parte. Tocca un giorno per vederlo o correggerlo.</p>';return drawCal();}
  if(s==='traguardi'){return vTraguardi();}
  if(s==='revisione')return vRevisione();
  if(s==='diario')return vArchivio();
  if(s==='andamento')return vAndamento();
  if(s==='collegamenti')return vCollegamenti();
  const t=TODAY(),l=OB(),I=REGOLE.INIZIO,oggiD=dateOf(t);let da,a,nome,barre=[];
  if(progPer==='settimana'){da=addDays(weekStart(t),progOff*7);a=addDays(da,6);nome=intervallo(da,a);for(let i=0;i<7;i++){const k=addDays(da,i);barre.push([INIZ[dow(k)],k,k]);}}
  else if(progPer==='mese'){const d=new Date(oggiD.getFullYear(),oggiD.getMonth()+progOff,1);da=isoOf(d);a=isoOf(new Date(d.getFullYear(),d.getMonth()+1,0));nome=maiusc(MESI[d.getMonth()])+' '+d.getFullYear();
    for(let k=da;k<=a;k=addDays(k,7)){const e=addDays(k,6);barre.push([dateOf(k).getDate(),k,e>a?a:e]);}}
  else{const y=oggiD.getFullYear()+progOff;da=y+'-01-01';a=y+'-12-31';nome=String(y);for(let m=0;m<12;m++)barre.push([MESI[m][0].toUpperCase(),y+'-'+pad(m+1)+'-01',isoOf(new Date(y,m+1,0))]);}
  const dur=progPer==='settimana'?7:progPer==='mese'?31:366,p=media(da,a,null,l),pa=addDays(da,-1),pd=progPer==='settimana'?addDays(da,-7):progPer==='mese'?pa.slice(0,8)+'01':pa.slice(0,5)+'01-01',prec=pa>=I?media(pd,pa,null,l):null;
  const conf=p!==null&&prec!==null?(p===prec?'Come '+(progPer==='settimana'?'la settimana prima':progPer==='mese'?'il mese prima':'l\'anno prima'):(p>prec?'+':'−')+Math.abs(p-prec)+(progPer==='settimana'?' sulla settimana prima':progPer==='mese'?' sul mese prima':' sull\'anno prima')):'';
  const attivi=l.filter(g=>{for(let k=da<I?I:da,n=0;k<=a&&k<=t&&n<dur;k=addDays(k,1),n++)if(REGOLE.previsto(g,k,palestraIl(k),aBordo(k)))return true;return false;});
  const sett=progPer==='settimana'?[0,1,2,3,4,5,6].map(i=>{const k=addDays(da,i);return k>t||k<I?null:giornataDi(k,l);}):null;
  const righe=attivi.map(g=>{const m=media(da,a,g.id,l);
    const vis=sett?'<span class="cel">'+sett.map(G=>{const v=G&&G.voci.find(x=>x.id===g.id);return '<i class="'+(!v||v.saltato?'n':v.fatto?'f':v.fraz?'p':'')+'"></i>';}).join('')+'</span>':'<span class="meter" style="width:96px;margin:0"><i style="width:'+(m||0)+'%'+(m===100?';background:var(--ok)':'')+'"></i></span>';
    return '<div class="r bassa unariga">'+icoOb(g)+'<span class="t"><b>'+esc(g.n)+'</b></span>'+vis+'<span class="v pc">'+(m===null?'–':m+'%')+'</span></div>';}).join('');
  const trag=Object.values(DB.all('traguardi')).length,di=Object.keys(DB.all('diario')).length;
  app.innerHTML=testata('Progressi','<a class="ib" href="#/progressi/calendario" aria-label="Calendario">'+ico('calendar-days',21)+'</a>')+
    '<div class="seg">'+[['settimana','Settimana'],['mese','Mese'],['anno','Anno']].map(([k,n])=>'<button type="button" data-per="'+k+'" class="'+(k===progPer?'on':'')+'">'+n+'</button>').join('')+'</div>'+
    '<div class="gran"><div><b>'+(p===null?'–':p+'%')+'</b>'+(conf?'<small>'+conf+'</small>':'')+'</div><div class="barre'+(progPer==='anno'?' fitte':'')+'">'+barre.map(([n,x,y])=>{const v=x>t||y<I?0:x===y?giornataDi(x,l).pct:media(x,y,null,l)||0;return '<div><i style="height:'+Math.max(6,Math.round(v*.54))+'px'+(v?';background:var(--'+(v===100?'ok':'prog')+')':'')+'"></i>'+n+'</div>';}).join('')+'</div></div>'+
    '<div class="periodo"><button type="button" class="ib" id="pr_i" aria-label="Periodo precedente"'+(da<=I?' disabled':'')+'>'+ico('chevron-left',19)+'</button><span>'+esc(nome)+'</span><button type="button" class="ib" id="pr_a" aria-label="Periodo successivo"'+(progOff>=0?' disabled':'')+'>'+ico('chevron-right',19)+'</button></div>'+
    '<div class="lab">Per obiettivo</div>'+(righe?'<div class="g">'+righe+'</div>':vuoto('Niente in questo periodo.'))+
    '<div class="lab">Capire</div><div class="g">'+riga({ic:gi('chart-line','#5CC0E6'),t:'Andamento',s:'Peso, sonno, umore, sigarette',href:'#/progressi/andamento'})+riga({ic:gi('link','#F3B52F'),t:'Collegamenti',s:'Cosa succede insieme nelle tue giornate',href:'#/progressi/collegamenti'})+'</div>'+jollyTxt()+
    '<div class="lab">Riflettere</div><div class="g">'+riga({ic:gi('clipboard-check','#4CC58C'),t:'Revisione settimanale',s:'Domenica, 5 minuti',href:'#/progressi/revisione'})+riga({ic:gi('flag','#FF8F6B'),t:'Traguardi',s:trag?trag+' in corso':'Le mete a lungo termine',href:'#/progressi/traguardi'})+riga({ic:gi('notebook-text','#F28DB2'),t:'Archivio del diario',s:di?di+(di===1?' giorno scritto':' giorni scritti'):'Ancora vuoto',href:'#/progressi/diario'})+'</div>';
  app.querySelectorAll('[data-per]').forEach(b=>b.onclick=()=>{progPer=b.dataset.per;progOff=0;render(true);});
  $('#pr_i').onclick=()=>{progOff--;render(true);};$('#pr_a').onclick=()=>{progOff++;render(true);};
}
function vTraguardi(){
  const l=Object.entries(DB.all('traguardi')).sort((a,b)=>(a[1].scadenza||'9').localeCompare(b[1].scadenza||'9'));
  app.innerHTML=bar('Traguardi','progressi').replace(/<\/div>$/,'<button type="button" class="ib pri" id="t_piu" aria-label="Nuovo traguardo">'+ico('plus',22,2.4)+'</button></div>')+
    (l.length?'<div class="g">'+l.map(([id,g])=>{const p=g.obiettivo?Math.min(100,Math.round(g.attuale*100/g.obiettivo)):0;
      return '<button type="button" class="r" style="flex-wrap:wrap" data-tr="'+id+'"><span class="t"><b>'+esc(g.titolo)+'</b><small>'+esc([(g.unita==='%'?'':g.attuale+' di '+g.obiettivo+' '+(g.unita||'')).trim(),g.scadenza?'entro il '+dataLunga(g.scadenza):''].filter(Boolean).join(' · '))+'</small></span><span class="v">'+p+'%</span><span class="meter" style="width:100%;margin:0 0 6px"><i style="width:'+p+'%'+(p===100?';background:var(--ok)':'')+'"></i></span></button>';}).join('')+'</div>':vuoto('Le mete a lungo termine: un esame, le miglia, un risparmio. Aggiungi la prima con +.'));
  $('#t_piu').onclick=()=>traguardo();app.querySelectorAll('[data-tr]').forEach(b=>b.onclick=()=>traguardo(b.dataset.tr));
}
function traguardo(id){
  const x=id?DB.get('traguardi',id):{attuale:0};
  foglio('Traguardo',f=>{const c=(k,n,t,ph)=>'<div><label class="f" for="t_'+k+'">'+n+'</label><input class="t" id="t_'+k+'" type="'+t+'"'+(t==='number'?' inputmode="decimal" step="any"':'')+' value="'+esc(x[k])+'" placeholder="'+(ph||'')+'"></div>';
    f.el.innerHTML='<div class="man"></div><div class="shh"><h2>'+(id?'Traguardo':'Nuovo traguardo')+'</h2>'+chiudiX+'</div>'+c('titolo','Che cosa','text','Es. Esame Yachtmaster')+'<div class="two">'+c('attuale','Adesso','number')+c('obiettivo','Traguardo','number','100')+'</div><div class="two">'+c('unita','Unità','text','miglia, €, %')+c('scadenza','Entro il (facoltativo)','date')+'</div>'+
      '<button type="button" class="btn full" data-ok style="margin-top:18px">'+(id?'Salva':'Aggiungi')+'</button>'+(id?'<button type="button" class="testo" data-via style="color:var(--red)">Elimina</button>':'');
    f.q('[data-ok]').onclick=()=>{const v=k=>f.q('#t_'+k).value.trim();if(!v('titolo')||!+v('obiettivo')){toast('Servono nome e traguardo');return;}
      DB.put('traguardi',id||uid(),{titolo:v('titolo'),attuale:+v('attuale')||0,obiettivo:+v('obiettivo'),unita:v('unita'),scadenza:v('scadenza')});f.chiudi();render(true);};
    const e=f.q('[data-via]');if(e)e.onclick=()=>{DB.del('traguardi',id);f.chiudi();render(true);toast('Traguardo eliminato',()=>{DB.put('traguardi',id,x);render(true);});};});
}
const intervallo=(a,b)=>{const x=dateOf(a),y=dateOf(b);return x.getDate()+(x.getMonth()!==y.getMonth()?' '+MESI[x.getMonth()]:'')+' – '+y.getDate()+' '+MESI[y.getMonth()];};
const FACCE=['😞','😕','😐','🙂','😄'],righeDi=d=>[].concat(d.righe||[]).filter(Boolean);
let diarioCerca='';
function vArchivio(){
  const tutti=Object.entries(DB.all('diario')).sort((a,b)=>b[0].localeCompare(a[0]));
  app.innerHTML=bar('Diario','progressi')+(tutti.length?'<input class="t" id="d_c" type="search" placeholder="Cerca nel diario" value="'+esc(diarioCerca)+'" aria-label="Cerca nel diario"><div id="d_l" style="margin-top:14px"></div>':vuoto('Qui ritrovi i giorni che hai scritto.'));
  if(!tutti.length)return;
  const dis=()=>{const q=diarioCerca.trim().toLowerCase(),l=tutti.filter(([k,d])=>!q||(righeDi(d).join(' ')+' '+(d.gratitudine||'')+' '+fmtLong(k)).toLowerCase().includes(q)).slice(0,120);
    $('#d_l').innerHTML=l.length?'<div class="g">'+l.map(([k,d])=>riga({ic:'<span class="gi">'+(d.umore?FACCE[d.umore-1]:ico('notebook-text'))+'</span>',t:esc(maiusc(fmtShort(k))),s:esc(righeDi(d)[0]||d.gratitudine||''),attr:'data-dd="'+k+'"'})).join('')+'</div>':vuoto('Nessun giorno trovato.');
    app.querySelectorAll('[data-dd]').forEach(b=>b.onclick=()=>diarioSheet(b.dataset.dd));};
  $('#d_c').oninput=e=>{diarioCerca=e.target.value;dis();};dis();
}
let revWeek=null;
function vRevisione(){
  const t=TODAY(),l=OB();
  // fino a mercoledì si rivede la settimana appena finita, poi quella in corso
  if(!revWeek){const w=weekStart(t);revWeek=dow(t)>=1&&dow(t)<=3&&addDays(w,-1)>=REGOLE.INIZIO?addDays(w,-7):w;}
  const ws=revWeek,we=addDays(ws,6),gg=[];for(let k=ws<REGOLE.INIZIO?REGOLE.INIZIO:ws;k<=we&&k<=t;k=addDays(k,1))gg.push([k,giornataDi(k,l)]);
  const piene=gg.filter(([,G])=>G.piena).length,di=gg.map(([k])=>DB.get('diario',k)).filter(Boolean),um=di.map(d=>d.umore).filter(Boolean),p=media(ws,we,null,l);
  const manca=gg.filter(([k])=>k<t).map(([k,G])=>[k,G.voci.filter(v=>!v.fatto)]).filter(x=>x[1].length),bz=BOZZE.get('rev/'+ws),r=bz||DB.get('revisioni',ws)||{};
  const breve=inBreve(ws);
  const campo=(id,n,v)=>'<label class="f" for="'+id+'">'+n+'</label><textarea class="t" id="'+id+'">'+esc(v)+'</textarea>';
  app.innerHTML=bar('Revisione','progressi')+'<div class="periodo" style="margin-top:0"><button type="button" class="ib" id="rp" aria-label="Settimana precedente"'+(ws<=REGOLE.INIZIO?' disabled':'')+'>'+ico('chevron-left',19)+'</button><span>'+intervallo(ws,we)+'</span><button type="button" class="ib" id="rn" aria-label="Settimana successiva"'+(addDays(ws,7)>t?' disabled':'')+'>'+ico('chevron-right',19)+'</button></div>'+
    '<div class="stats" style="margin-top:16px"><div class="stat"><b>'+(p===null?'–':p+'%')+'</b><span>fatto</span></div><div class="stat"><b>'+piene+' su '+gg.length+'</b><span>giorni completi</span></div><div class="stat"><b>'+(um.length?FACCE[Math.round(um.reduce((a,b)=>a+b,0)/um.length)-1]:'–')+'</b><span>umore medio</span></div></div>'+
    (breve.length?'<div class="lab">In breve</div><div class="g">'+breve.map(([i,c,x])=>'<div class="r bassa">'+gi(i,c)+'<span class="t"><b style="font-weight:500">'+esc(x)+'</b></span></div>').join('')+'</div>':'')+
    (manca.length?'<details class="more"><summary>Rimasto indietro, '+manca.length+(manca.length===1?' giorno':' giorni')+'</summary><div class="g" style="margin-top:10px">'+manca.map(([k,v])=>'<button type="button" class="r bassa" data-vai="'+k+'"><span class="t"><b>'+esc(maiusc(fmtShort(k)))+'</b><small>'+esc(v.map(x=>x.g.n+(x.saltato?' (saltato)':'')).join(', '))+'</small></span><span class="go">'+ico('chevron-right',18)+'</span></button>').join('')+'</div></details>':'')+
    '<div class="lab">Le tue note'+(bz?'<span>bozza non salvata</span>':'')+'</div><div class="card">'+campo('r_1','Cosa è andato bene',r.bene).replace('class="f"','class="f" style="margin-top:0"')+(r.migliorare?campo('r_2','Cosa migliorare',r.migliorare):'')+campo('r_3','Focus della prossima settimana',r.focus)+'<button class="btn full" id="r_save" type="button" style="margin-top:14px">Salva</button></div>';
  $('#rp').onclick=()=>{revWeek=addDays(ws,-7);render(true);};$('#rn').onclick=()=>{revWeek=addDays(ws,7);render(true);};
  app.querySelectorAll('[data-vai]').forEach(b=>b.onclick=()=>{oggiIso=b.dataset.vai;location.hash='#/';});
  const note=()=>({bene:$('#r_1').value.trim(),migliorare:$('#r_2')?$('#r_2').value.trim():'',focus:$('#r_3').value.trim()});
  ['#r_1','#r_2','#r_3'].forEach(s=>{const e=$(s);if(e)e.oninput=()=>BOZZE.set('rev/'+ws,note());});
  $('#r_save').onclick=()=>{DB.put('revisioni',ws,note());BOZZE.set('rev/'+ws,null);document.activeElement&&document.activeElement.blur();toast('Revisione salvata');render(true);};
}

/* ================= Lavoro ================= */
const giorniA=d=>Math.round((dateOf(d)-dateOf(TODAY()))/864e5);
const traQuanto=d=>{const n=giorniA(d);return n<0?'Scaduta':n===0?'Oggi':n===1?'Domani':n<60?n+' giorni':Math.round(n/30.4)+' mesi';};
let fattureTutte=false;
function vLavoro(){
  if(arg(1)==='logbook'){location.replace('#/studio/logbook');return;} /* prima stava qui */
  const testa=bar('Lavoro','altro').replace(/<\/div>$/,'')+('<button type="button" class="ib pri" id="l_piu" aria-label="Aggiungi">'+ico('plus',22,2.4)+'</button>')+'</div>';
  const t=TODAY(),y=t.slice(0,4),lim=SETT().limite,fat=Object.entries(DB.all('fatture')).filter(([,f])=>f.data).sort((a,b)=>b[1].data.localeCompare(a[1].data)),anno=fat.filter(([,f])=>f.data.startsWith(y)),fatt=anno.reduce((s,[,f])=>s+(+f.importo||0),0),tot=incassatoNel(y),p=lim?tot*100/lim:0;
  const sc=Object.entries(DB.all('scadenze')).sort((a,b)=>a[1].data.localeCompare(b[1].data)),ap=sc.filter(([,s])=>!s.fatto),aperte=fat.filter(([,f])=>f.incassata===false),fatte=sc.filter(([,s])=>s.fatto).reverse().slice(0,10),mostra=fattureTutte?fat:aperte.concat(anno.filter(x=>!aperte.includes(x))).slice(0,Math.max(4,aperte.length));
  const rs=([id,s])=>{const n=giorniA(s.data);return '<div class="r'+(s.fatto?' fatta bassa':'')+'"><button type="button" class="corpo" data-sc="'+id+'">'+gi('calendar-clock',SABBIA)+'<span class="t"><b>'+esc(s.titolo)+'</b><small>'+dataLunga(s.data)+'</small></span>'+(s.fatto?'':'<span class="v" style="'+(n<0?'color:var(--red);font-weight:600':n<=30?'color:var(--scad);font-weight:600':'')+'">'+traQuanto(s.data)+'</span>')+'</button><button type="button" class="sp" data-sf="'+id+'" aria-label="'+esc(s.titolo)+(s.fatto?': fatta':': segna come fatta')+'">'+(s.fatto?fatIco():'<span class="o"></span>')+'</button></div>';};
  app.innerHTML=testa+'<div style="padding:0 4px"><span class="muted" style="font-size:15px">Incassato '+y+'</span><div style="font:700 42px/1.15 -apple-system,\'SF Pro Display\',Inter,sans-serif;letter-spacing:-.045em">'+eur(tot)+'</div><div class="meter" style="margin:12px 0 9px"><i style="width:'+Math.min(100,p)+'%'+(p>=90?';background:var(--scad)':'')+'"></i></div><button type="button" id="l_lim" class="limite"><span>'+Math.round(p)+'% del limite</span><span>'+(tot<=lim?'Restano '+eur(lim-tot):'Limite superato di '+eur(tot-lim))+'</span></button></div>'+
    ivaHtml(y,fatt)+
    '<div class="lab">Prossime scadenze</div>'+(ap.length?'<div class="g">'+ap.map(rs).join('')+'</div>':vuoto('Nessuna scadenza in vista.'))+
    '<div class="lab">Fatture'+(fat.length>mostra.length||fattureTutte?'<button type="button" id="l_tutte">'+(fattureTutte?'Mostra meno':'Tutte')+'</button>':'')+'</div>'+(mostra.length?'<div class="g">'+mostra.map(([id,f])=>riga({ic:gi('receipt-euro',SABBIA),t:esc(f.nota||f.cliente||'Fattura'),s:dataLunga(f.data)+(f.incassata===false?' · <span style="color:var(--scad)">'+(ritardo(f)?'non pagata da '+ritardo(f)+' giorni':'da incassare')+'</span>':f.incasso&&f.incasso!==f.data?' · incassata '+dataLunga(f.incasso):''),v:'<span style="color:var(--ink);font-weight:600">'+eur(f.importo)+'</span>',attr:'data-fa="'+id+'"',dx:''})).join('')+'</div>':vuoto('Nessuna fattura registrata quest\'anno.'))+
    (fatte.length?'<div class="lab">Scadenze fatte</div><div class="g">'+fatte.map(rs).join('')+'</div>':'');
  $('#l_piu').onclick=()=>foglio('Aggiungi',f=>{f.el.innerHTML='<div class="man"></div><div class="shh"><h2>Aggiungi</h2>'+chiudiX+'</div><div class="g" style="margin-top:16px">'+riga({ic:gi('receipt-euro',SABBIA),t:'Fattura',attr:'data-a="f"'})+riga({ic:gi('calendar-clock',SABBIA),t:'Scadenza',attr:'data-a="s"'})+riga({ic:gi('list-checks',SABBIA),t:'Scadenze del forfettario',s:'Imposta sostitutiva, fine giugno e fine novembre',attr:'data-a="std"'})+'</div><p class="hint">Le date dei contributi INPS dipendono dalla tua gestione: chiedile al commercialista.</p>';
    f.qq('[data-a]').forEach(b=>b.onclick=()=>{f.chiudi();({f:()=>vocelavoro('fatture'),s:()=>vocelavoro('scadenze'),std:scadenzeTipiche})[b.dataset.a]();});});
  $('#l_lim').onclick=()=>foglio('Limite',f=>{f.el.innerHTML='<div class="man"></div><div class="shh"><h2>Limite del forfettario</h2>'+chiudiX+'</div><label class="f" for="l_v">Quanto puoi incassare in un anno, in euro</label><input class="t" id="l_v" type="number" inputmode="numeric" value="'+esc(lim)+'"><button type="button" class="btn full" style="margin-top:16px" data-ok>Salva</button>';
    f.q('[data-ok]').onclick=()=>{const v=+f.q('#l_v').value;if(!v){toast('Scrivi un numero');return;}DB.put('impostazioni','generali',Object.assign({},DB.get('impostazioni','generali'),{limite:v}));f.chiudi();render(true);};});
  app.querySelectorAll('[data-iva]').forEach(b=>b.onclick=()=>ivaSheet(b.dataset.iva));
  const tt=$('#l_tutte');if(tt)tt.onclick=()=>{fattureTutte=!fattureTutte;render(true);};
  app.querySelectorAll('[data-sf]').forEach(b=>b.onclick=()=>{const id=b.dataset.sf,s=DB.get('scadenze',id);DB.put('scadenze',id,Object.assign({},s,{fatto:!s.fatto}));render(true);toast(s.titolo+(s.fatto?': da fare':': fatta'),()=>{DB.put('scadenze',id,s);render(true);});});
  app.querySelectorAll('[data-sc]').forEach(b=>b.onclick=()=>vocelavoro('scadenze',b.dataset.sc));app.querySelectorAll('[data-fa]').forEach(b=>b.onclick=()=>vocelavoro('fatture',b.dataset.fa));
}
const dataLunga=iso=>{const d=dateOf(iso);return d.getDate()+' '+MESI[d.getMonth()]+(iso.slice(0,4)!==TODAY().slice(0,4)?' '+d.getFullYear():'');};
/* fattura o scadenza: aggiungere, correggere, eliminare */
function vocelavoro(col,id){
  const F=col==='fatture',x=id?DB.get(col,id):{data:F?TODAY():''},nome=F?'fattura':'scadenza';
  foglio(nome,f=>{f.el.innerHTML='<div class="man"></div><div class="shh"><h2>'+(id?'Modifica '+nome:'Nuova '+nome)+'</h2>'+chiudiX+'</div>'+
      '<label class="f" for="v_t">'+(F?'Cliente o nota':'Che cosa scade')+'</label><input class="t" id="v_t" value="'+esc(F?x.nota||x.cliente:x.titolo)+'" placeholder="'+(F?'Es. charter luglio':'Es. Contributi INPS')+'">'+
      '<div class="'+(F?'two':'')+'"><div><label class="f" for="v_d">Data</label><input class="t" type="date" id="v_d" value="'+esc(x.data)+'"></div>'+(F?'<div><label class="f" for="v_i">Importo (€)</label><input class="t" id="v_i" type="number" inputmode="decimal" value="'+esc(x.importo)+'"></div>':'')+'</div>'+
      (F?'<div class="g" style="margin-top:14px"><label class="r">'+gi('euro',SABBIA)+'<span class="t"><b>Incassata</b></span><input type="checkbox" class="tg" id="v_inc"'+(id?(x.incassata===false?'':' checked'):'')+'></label><label class="r" id="v_ir"'+(id&&x.incassata!==false?'':' hidden')+'><span class="gi"></span><span class="t"><b style="font-weight:500">Il giorno</b><small>Conta per il limite e per le tasse dell\'anno</small></span><input type="date" class="ora" id="v_id" value="'+esc(x.incasso||(id&&x.incassata!==false?x.data:TODAY()))+'"></label></div>':'')+
      '<button type="button" class="btn full" data-ok style="margin-top:18px">'+(id?'Salva':'Aggiungi')+'</button>'+(id?'<button type="button" class="testo" data-via style="color:var(--red)">Elimina</button>':'');
    if(F)f.q('#v_inc').onchange=e=>{f.q('#v_ir').hidden=!e.target.checked;};
    f.q('[data-ok]').onclick=()=>{const t=f.q('#v_t').value.trim(),d=f.q('#v_d').value,i=F?+f.q('#v_i').value:1;if(!d||!i||(!F&&!t)){toast(F?'Servono data e importo':'Servono nome e data');return;}
      DB.put(col,id||uid(),Object.assign({},x,F?{data:d,importo:i,nota:t,incassata:f.q('#v_inc').checked,incasso:f.q('#v_inc').checked?f.q('#v_id').value||d:undefined}:{titolo:t,data:d,fatto:!!x.fatto}));f.chiudi();render(true);};
    const v=f.q('[data-via]');if(v)v.onclick=()=>{DB.del(col,id);f.chiudi();render(true);toast(maiusc(nome)+' eliminata',()=>{DB.put(col,id,x);render(true);});};});
}
/* per il forfettario conta l'anno in cui i soldi arrivano, non quello della fattura */
const incassatoNel=y=>Object.values(DB.all('fatture')).reduce((s,f)=>{const d=COMANDI.incasso(f);return s+(d&&d.slice(0,4)===String(y)?+f.importo||0:0);},0);
const ritardo=f=>{const g=f.incassata===false?-giorniA(f.data):0;return g>30?g:0;};
/* quanto mettere da parte: una stima, con i numeri che imposti tu */
const IVA=()=>Object.assign({coeff:null,imposta:15,contributi:null,parte:{}},DB.get('impostazioni','iva'));
function tasseDi(y){const s=IVA(),ok=s.coeff!=null&&s.contributi!=null,imp=incassatoNel(y)*(s.coeff||0)/100,co=imp*(s.contributi||0)/100,tx=(imp-co)*s.imposta/100;return {ok,co,tx,tot:co+tx,parte:+(s.parte||{})[y]||0};}
function ivaHtml(y,fatt){
  const da=Object.values(DB.all('fatture')).filter(f=>f.incassata===false),tot=da.reduce((a,f)=>a+(+f.importo||0),0),tardi=da.filter(ritardo).length;
  /* le tasse di un anno si pagano in quello dopo: fino a fine novembre restano visibili tutte e due */
  const anni=[+y];if(TODAY().slice(5)<='11-30'&&incassatoNel(y-1))anni.push(y-1);
  return '<div class="lab">Soldi e tasse</div><div class="g"><div class="r bassa">'+gi('receipt-euro',SABBIA)+'<span class="t"><b>Fatturato '+y+'</b></span><span class="v">'+eur(fatt)+'</span></div>'+(tot?'<div class="r bassa">'+gi('clock',SABBIA)+'<span class="t"><b>Da incassare</b>'+(tardi?'<small>'+(tardi===1?'Una fattura non pagata':tardi+' fatture non pagate')+' da oltre 30 giorni</small>':'')+'</span><span class="v" style="color:var(--scad)">'+eur(tot)+'</span></div>':'')+
    anni.map(a=>{const x=tasseDi(a),m=x.tot-x.parte;return riga({ic:gi('piggy-bank',SABBIA),t:'Tasse '+a,s:!x.ok?'Imposta le tue percentuali':m>0.5?(x.parte?'Accantonati '+eur(x.parte)+', mancano '+eur(m):'Stima di quanto mettere da parte'):'Accantonato tutto',v:x.ok?'<span style="color:var(--ink);font-weight:700">'+eur(x.tot)+'</span>':null,attr:'data-iva="'+a+'"'});}).join('')+'</div>';
}
function ivaSheet(anno){
  foglio('Tasse',f=>{const s=IVA(),x=tasseDi(anno),c=(k,n,h)=>'<label class="r">'+gi({coeff:'scale',imposta:'euro',contributi:'piggy-bank'}[k])+'<span class="t"><b>'+n+'</b><small>'+h+'</small></span><input class="num2" type="number" inputmode="decimal" step="any" min="0" max="100" id="i_'+k+'" value="'+(s[k]==null?'':s[k])+'" aria-label="'+n+'"><span class="v">%</span></label>';
    f.el.innerHTML='<div class="man"></div><div class="shh"><div><h2>Tasse '+anno+'</h2><p class="muted">Sull\'incassato di '+eur(incassatoNel(anno))+'</p></div>'+chiudiX+'</div>'+
      (x.ok?'<div class="g" style="margin-top:16px"><div class="r bassa"><span class="t"><b>Contributi</b></span><span class="v">'+eur(x.co)+'</span></div><div class="r bassa"><span class="t"><b>Imposta sostitutiva</b></span><span class="v">'+eur(x.tx)+'</span></div></div>':'')+
      '<div class="g" style="margin-top:16px"><label class="r">'+gi('piggy-bank',SABBIA)+'<span class="t"><b>Accantonato finora</b><small>Quanto hai già messo da parte</small></span><input class="num2" style="width:92px" type="number" inputmode="decimal" step="any" min="0" id="i_parte" value="'+(x.parte||'')+'" placeholder="0" aria-label="Accantonato"><span class="v">€</span></label></div>'+
      '<div class="lab">Le tue percentuali</div><div class="g">'+c('coeff','Coefficiente','Dipende dal codice ATECO')+c('contributi','Contributi','La percentuale della tua gestione INPS')+c('imposta','Imposta sostitutiva','15%, oppure 5% nei primi cinque anni')+'</div><p class="hint">È una stima: non considera minimi, contributi già versati, saldi e acconti. I numeri giusti li ha il commercialista.</p><button type="button" class="btn full" data-ok style="margin-top:16px">Salva</button>';
    f.q('[data-ok]').onclick=()=>{const v=k=>{const z=f.q('#i_'+k).value;return z===''?null:Math.max(0,Math.min(100,+z));};DB.put('impostazioni','iva',{coeff:v('coeff'),contributi:v('contributi'),imposta:v('imposta')==null?15:v('imposta'),parte:Object.assign({},s.parte,{[anno]:Math.max(0,+f.q('#i_parte').value||0)})});f.chiudi();render(true);};});
}
function scadenzeTipiche(){const t=TODAY(),y=+t.slice(0,4),gia=Object.values(DB.all('scadenze')).map(s=>s.titolo+s.data);let n=0;
  [y,y+1].forEach(a=>[['Imposta sostitutiva: saldo e 1° acconto','-06-30'],['Imposta sostitutiva: 2° acconto','-11-30']].forEach(([titolo,g])=>{const data=a+g;if(data>=t&&!gia.includes(titolo+data)){DB.put('scadenze',uid(),{titolo,data,fatto:false});n++;}}));
  render(true);toast(n?n+' scadenze aggiunte':'Ci sono già');}

/* ================= Impostazioni ================= */
function vImpostazioni(){
  const s=arg(1),ora=TEMI.find(x=>x[0]===temaOra())||TEMI[0];
  if(s==='aspetto')return vAspetto();
  if(s==='notifiche'){app.innerHTML=bar('Notifiche','impostazioni')+'<div id="notif"></div>';return drawNotifiche();}
  if(s==='copie'){app.innerHTML=bar('Copie di sicurezza','impostazioni')+'<div class="card" id="copie"><div class="muted">Leggo le copie…</div></div>';return drawCopie();}
  if(s==='siri')return vSiri();
  if(s==='sicurezza'){app.innerHTML=bar('Sicurezza','impostazioni')+'<div class="card" id="faceid"></div>';return drawFaceId();}
  const n=OB().filter(g=>!g.archiviato).length;
  app.innerHTML=bar('Impostazioni','')+
    '<div class="g">'+riga({ic:gi('target'),t:'Obiettivi',v:n,href:'#/elenco'})+riga({ic:gi('bell'),t:'Notifiche',href:'#/impostazioni/notifiche'})+riga({ic:gi('sparkles'),t:'Siri',href:'#/impostazioni/siri'})+riga({ic:gi('sun-moon'),t:'Aspetto',v:ora[1],href:'#/impostazioni/aspetto'})+'</div>'+
    '<div class="g" style="margin-top:14px">'+(APP?riga({ic:gi('lock'),t:'Blocco con Face ID',href:'#/impostazioni/sicurezza'}):'')+riga({ic:gi('check'),t:'Salvataggio',v:DB.queue.length?DB.queue.length+(DB.queue.length===1?' modifica in attesa':' modifiche in attesa'):'Tutto salvato',attr:'id="i_sal"',dx:''})+riga({ic:gi('database-backup'),t:'Copie di sicurezza',href:'#/impostazioni/copie'})+riga({ic:gi('download'),t:'Scarica i tuoi dati',attr:'id="i_exp"',dx:''})+'</div>'+
    '<div class="g" style="margin-top:14px">'+riga({ic:gi('log-out'),t:'Esci da MyLife',href:'/logout',dx:''})+'</div>';
  $('#i_sal').onclick=async()=>{const ok=await flushNow();toast(ok?'Tutto salvato':'Riprovo appena c\'è rete');render(true);};
  $('#i_exp').onclick=()=>{const b=new Blob([JSON.stringify({esportato:new Date().toISOString(),dati:DB.data,briefing:BR.read()},null,1)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='mylife-'+TODAY()+'.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);};
}
/* cosa dire a Siri. Le frasi sono in ios/App/Siri.swift */
async function vSiri(){
  const f=(t,s)=>'<div class="r"><span class="t"><b>«'+t+'»</b><small>'+s+'</small></span></div>';
  app.innerHTML=bar('Siri','impostazioni')+'<div id="si_s"></div><div class="lab" style="margin-top:0">Cosa dire</div><div class="g">'+f('Chiedi a MyLife','Siri risponde «Dimmi»: poi parla come vuoi, per esempio «ho studiato due ore e fumato una sigaretta»')+f('Aggiungi una sigaretta su MyLife','La segna subito, anche a telefono bloccato')+f('Cosa mi manca su MyLife','Ti legge cosa resta da fare oggi')+'</div>'+
    '<p class="hint">Siri deve essere in italiano, e il nome MyLife va sempre detto: senza, risponde un\'altra app. Se non le riconosce subito dopo un aggiornamento, apri MyLife una volta.</p><div class="lab">Una frase tutta tua</div><div class="g"><div class="r"><span class="t"><b style="font-weight:500">In Comandi Rapidi crea un comando con l\'azione «Aggiungi una sigaretta» di MyLife e chiamalo «Sigaretta». Poi basta dire «Ehi Siri, sigaretta».</b></span></div>'+(APP?riga({ic:gi('link'),t:'Apri Comandi Rapidi',href:'shortcuts://'}):'')+'</div>';
  if(!APP){$('#si_s').innerHTML='<p class="hint" style="margin-top:0">Funziona con l\'app per iPhone installata da TestFlight.</p>';return;}
  let r=null;try{r=await nativoApp({tipo:'siri'});}catch(e){}const e=$('#si_s');if(!e)return;
  if(!r)e.innerHTML='<div class="card">Aggiorna l\'app da TestFlight per usare Siri.</div><div style="height:16px"></div>';
}
/* ---- temi: i colori stanno in tema.css. Scelta in impostazioni/aspetto, copia in localStorage per applicarla prima di disegnare ---- */
const TEMI=[['segnali','Segnali'],['notte','Notte'],['ottone','Ottone'],['rotta','Rotta'],['alba','Alba'],['mare','Mare aperto'],['vela','Vela'],['tramonto','Tramonto'],['grafite','Grafite'],['oltremare','Oltremare']];
const ASP=()=>Object.assign({tema:'segnali',segui:false,giorno:'vela',sera:'segnali'},DB.get('impostazioni','aspetto'));
const chiaro=matchMedia('(prefers-color-scheme: light)');
const temaOra=()=>{const a=ASP();return a.segui?(chiaro.matches?a.giorno:a.sera):a.tema;};
function applicaTema(){const r=document.documentElement;r.dataset.tema=temaOra();try{localStorage.setItem('mylife.aspetto',JSON.stringify(ASP()));}catch(e){}
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=getComputedStyle(r).getPropertyValue('--b0').trim();}
chiaro.addEventListener('change',()=>{applicaTema();if(lastView==='impostazioni')render(true);});
function vAspetto(){
  const a=ASP(),griglia=(k,cur)=>'<div class="temi">'+TEMI.map(([id,n])=>'<button type="button" data-k="'+k+'" data-id="'+id+'" class="'+(id===cur?'on':'')+'" aria-pressed="'+(id===cur)+'"><div class="m" data-tema="'+id+'"><s></s><u></u><i></i><em><q></q><q></q><q></q></em></div>'+n+'</button>').join('')+'</div>';
  app.innerHTML=bar('Aspetto','impostazioni')+'<div class="g"><label class="r">'+gi('sun-moon')+'<span class="t"><b>Segui l\'iPhone</b><small>Un tema quando è chiaro, uno quando è scuro</small></span><input type="checkbox" class="tg" id="a_s"'+(a.segui?' checked':'')+'></label></div>'+
    (a.segui?'<div class="lab">Di giorno</div>'+griglia('giorno',a.giorno)+'<div class="lab">Di sera</div>'+griglia('sera',a.sera):'<div class="lab">Tema</div>'+griglia('tema',a.tema));
  const metti=v=>{DB.put('impostazioni','aspetto',Object.assign(ASP(),v));applicaTema();render(true);};
  $('#a_s').onchange=e=>metti({segui:e.target.checked});
  app.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>metti({[b.dataset.k]:b.dataset.id}));
}
