/* MyLife · Lavoro: la stagione in barca. Quattro pagine: Oggi, Uscite, Soldi, Numeri, sempre dell'anno scelto in alto.
   I conti stanno in stagione.js; ogni uscita, fattura e provvigione è un documento dell'archivio sul sito. */
'use strict';
const L_COL={daily:'#5CC0E6',sunset:'#FFB067',multi:'#B7A2FF',libero:'#4CC58C',altro:'#8FA3B5'},L_ICO={daily:'sailboat',sunset:'sunset',multi:'calendar-range',libero:'coffee',altro:'wrench'},L_NOME={daily:'Daily',sunset:'Sunset',multi:'Più giorni',libero:'Giorno libero',altro:'Altro lavoro'};
const FORMULE=[['','Non detto'],['esclusiva','Esclusiva'],['condivisa','Condivisa'],['trasferimento','Trasferimento']];
const M3=m=>maiusc(MESI[+m-1].slice(0,3)),eurP=n=>Math.abs(n%1)>.004?eur2(n):eur(n);
let lavAnno=null,lavMese=null,lavFiltro='',lavCerca='',lavMisura='uscite';
const annoBase=()=>STAGIONE.corrente(TODAY()),annoL=()=>lavAnno||annoBase();
const contiL=y=>STAGIONE.conti(DB,y||annoL());
const oreL=h=>{const m=Math.round(h*60);return Math.floor(m/60)+(m%60?':'+pad(m%60):'')+' h';};
const titoloU=u=>u.cliente||(u.tipo==='uscita'?L_NOME[STAGIONE.genere(u)]:L_NOME[u.tipo]);
const etiU=u=>{const g=STAGIONE.genere(u),n=+u.sunset||0;return g==='multi'?u.giorni+' giorni'+(n?' · '+n+' sunset':''):g==='daily'?'Daily'+(n?' + sunset':''):L_NOME[g];};
/* salva un'uscita e, se riguarda oggi, aggiorna anche i promemoria */
function salvaU(id,u){DB.put('uscite',id,u);}
function fuoriAnno(d){const y=+d.slice(0,4);if(y!==annoL())toast('Aggiunta alla stagione '+y);}

function vLavoro(){
  const tab=arg(1);
  if(tab==='logbook'){location.replace('#/studio/logbook');return;}
  if(tab==='provvigioni')return vProvvigioni();
  if(tab==='termini')return vTermini();
  const T=[['','Oggi'],['uscite','Uscite'],['soldi','Soldi'],['numeri','Numeri']],k=T.some(x=>x[0]===tab)?tab:'',y=annoL(),anni=STAGIONE.anni(DB,TODAY());
  const testa='<div class="bar lavt"><a class="back" href="#/altro" aria-label="Indietro">'+ico('chevron-left',22)+'</a><div class="anno"><button type="button" data-an="'+(y-1)+'" aria-label="Stagione '+(y-1)+'">'+ico('chevron-left',18)+'</button><button type="button" id="la_an" aria-label="Scegli la stagione"><small>Stagione</small><b>'+y+'</b></button><button type="button" data-an="'+(y+1)+'" aria-label="Stagione '+(y+1)+'"'+(y>=Math.max(...anni)?' disabled':'')+'>'+ico('chevron-right',18)+'</button></div><button type="button" class="ib pri" id="la_piu" aria-label="Aggiungi">'+ico('plus',22,2.4)+'</button></div>'+
    segmenti(T.map(([a,n])=>['#/lavoro'+(a?'/'+a:''),n]),'#/lavoro'+(k?'/'+k:''));
  app.innerHTML=testa+({'':lavOggi,uscite:lavUscite,soldi:lavSoldi,numeri:lavNumeri})[k](y);
  app.querySelectorAll('[data-an]').forEach(b=>b.onclick=()=>{lavAnno=+b.dataset.an;lavMese=null;render(true);});
  $('#la_an').onclick=anniSheet;$('#la_piu').onclick=()=>aggiungiSheet(k);
  legaLavoro();
}
/* tutti i tocchi delle pagine: data-u uscita, data-f fattura, data-p provvigione, data-vai pagina… */
function legaLavoro(){
  const on=(s,fn)=>app.querySelectorAll(s).forEach(b=>b.onclick=()=>fn(b));
  on('[data-u]',b=>uscitaSheet(b.dataset.u));on('[data-g]',b=>giornoSheet(b.dataset.g));on('[data-nuova]',b=>uscitaSheet(null,{tipo:b.dataset.nuova}));
  on('[data-f]',b=>fatturaSheet(b.dataset.f||null,b.dataset.m));on('[data-p]',b=>provvSheet(b.dataset.p||null));
  on('[data-mese]',b=>{lavMese=b.dataset.mese;if(arg(1)!=='uscite')location.hash='#/lavoro/uscite';else render(true);});
  on('[data-fil]',b=>{lavFiltro=lavFiltro===b.dataset.fil?'':b.dataset.fil;render(true);});
  on('[data-va]',b=>{const [a,x]=b.dataset.va.split(':');if(a==='uscite'){lavMese='tutti';lavFiltro=x||'';}if(a==='numeri')lavMisura=x;location.hash='#/lavoro/'+a;});
  on('[data-mis]',b=>{lavMisura=b.dataset.mis;render(true);});
  on('[data-fai]',b=>({parti:partiOra,rientra:rientraOra,sunset:()=>{const [id,u]=diOggi();salvaU(id,Object.assign({},u,{sunset:(+u.sunset||0)+1}));render(true);toast('Sunset aggiunto',()=>{salvaU(id,u);render(true);});},libero:()=>{const id=uid();salvaU(id,{data:TODAY(),tipo:'libero',giorni:0,sunset:0,cliente:''});render(true);toast('Giorno libero segnato',()=>{DB.del('uscite',id);render(true);});},incassi:incassiSheet,limite:limiteSheet,parte:()=>accantonaSheet()})[b.dataset.fai]());
  on('[data-sf]',b=>{const id=b.dataset.sf,s=DB.get('scadenze',id);DB.put('scadenze',id,Object.assign({},s,{fatto:!s.fatto}));render(true);toast(s.titolo+(s.fatto?': da fare':': fatta'),()=>{DB.put('scadenze',id,s);render(true);});});
  on('[data-sc]',b=>vocelavoro('scadenze',b.dataset.sc));
  const c=$('#la_c');if(c)c.oninput=()=>{lavCerca=c.value;const l=$('#la_l');l.innerHTML=listaUscite(annoL());legaLavoro();};
}

/* ================= Oggi: la giornata e la stagione in un colpo d'occhio ================= */
/* l'uscita di oggi, anche se è il terzo giorno di una da cinque */
function diOggi(){const t=TODAY();return Object.entries(DB.all('uscite')).filter(([,u])=>u.data<=t&&u.data>=addDays(t,-40)&&t<=(u.tipo==='uscita'?STAGIONE.fine(u):u.data)).sort((a,b)=>(a[1].tipo==='uscita'?0:1)-(b[1].tipo==='uscita'?0:1)||b[1].data.localeCompare(a[1].data))[0]||null;}
function rientroMancante(u){return u.tipo==='uscita'&&u.partenza&&!u.rientro&&(+u.giorni||0)<=1;}
function partiOra(){const id=uid();salvaU(id,{data:TODAY(),tipo:'uscita',giorni:adessoHM()>='17:00'?0:1,sunset:adessoHM()>='17:00'?1:0,cliente:'',formula:'',partenza:adessoHM(),rientro:'',mancia:0});render(true);toast('Buon vento!',()=>{DB.del('uscite',id);render(true);});}
function rientraOra(){const [id,u]=diOggi();salvaU(id,Object.assign({},u,{rientro:adessoHM()}));render(true);uscitaSheet(id,null,true);}
function cartaOggi(){
  const t=TODAY(),x=diOggi(),grande=(ic,su,h,p,dx)=>'<div class="su">'+ico(ic,18)+'<span>'+su+'</span></div><div class="ce" style="cursor:default"><span><h2>'+h+'</h2>'+(p?'<p>'+p+'</p>':'')+'</span>'+(dx||'')+'</div>';
  if(!x)return '<section class="hero" style="'+tinta('#5CC0E6')+'">'+grande('sailboat',esc(fmtLong(t)),'Com\'è andata oggi?','Un tocco e finisce nell\'archivio')+
    '<div class="scelte">'+['daily','sunset','multi','altro'].map(k=>'<button type="button" data-nuova="'+k+'" style="--c:'+L_COL[k]+'">'+ico(L_ICO[k],24)+'<span>'+L_NOME[k]+'</span></button>').join('')+'</div>'+
    '<div class="two" style="margin-top:10px"><button type="button" class="btn sec" data-fai="libero">Giorno libero</button><button type="button" class="btn" data-fai="parti">Parto adesso</button></div></section>';
  const [id,u]=x,g=STAGIONE.genere(u),n=Math.round((dateOf(t)-dateOf(u.data))/864e5)+1;
  if(rientroMancante(u)&&u.data===t)return '<section class="hero" style="'+tinta(L_COL.daily)+'">'+grande('navigation','In mare dalle '+u.partenza,'<span data-mare="'+u.partenza+'">'+tempoMare(u.partenza)+'</span>',esc(u.cliente||'Tocca Dettagli per dire con chi sei'))+'<div class="two"><button type="button" class="btn sec" data-u="'+id+'">Dettagli</button><button type="button" class="btn" data-fai="rientra">Sono rientrato</button></div></section>';
  const sub=[u.tipo==='uscita'&&g==='multi'?'Giorno '+n+' di '+u.giorni:u.tipo==='uscita'?etiU(u):'',u.partenza&&u.rientro?u.partenza+' – '+u.rientro:'',u.mancia?'mancia '+eurP(+u.mancia):''].filter(Boolean).join(' · ');
  return '<section class="hero'+(u.tipo==='libero'?' finita':'')+'" style="'+tinta(u.tipo==='libero'?'verde':L_COL[g])+'">'+grande(L_ICO[g],'Oggi',esc(titoloU(u)),sub)+(u.tipo==='uscita'?'<div class="two"><button type="button" class="btn sec" data-u="'+id+'">Modifica</button>'+(g==='multi'||!u.sunset?'<button type="button" class="btn" data-fai="sunset">Aggiungi un sunset</button>':'<button type="button" class="btn" data-nuova="daily">Altra uscita</button>')+'</div>':'<div class="two"><button type="button" class="btn sec" data-u="'+id+'">Modifica</button><button type="button" class="btn" data-nuova="daily">Aggiungi un\'uscita</button></div>')+'</section>';
}
const tempoMare=p=>{const n=new Date(),m=(n.getHours()*60+n.getMinutes()-(+p.slice(0,2)*60+ +p.slice(3))+1440)%1440;return m<60?m+' minuti':Math.floor(m/60)+' h '+pad(m%60);};
setInterval(()=>document.querySelectorAll('[data-mare]').forEach(e=>{e.textContent=tempoMare(e.dataset.mare);}),20000);
function lavOggi(y){
  const t=TODAY(),C=contiL(y),c=C.termini.contratto,viva=y>=+t.slice(0,4),P=contiL(y-1),vuota=!C.lista.length;
  /* a che punto era la stagione prima, alla stessa data */
  const pari=(y-1)+t.slice(4),prima=P.lista.length&&+t.slice(0,4)===y?STAGIONE.somma(P.lista.filter(u=>u.data<=pari)).uscite:null;
  const box=(k,va,n,s,ic)=>'<button type="button" class="lbox" data-va="'+va+'" style="--c:'+k+'">'+ico(ic,20)+'<b>'+n+'</b><span>'+s+'</span></button>';
  const ult=C.lista.filter(u=>u.tipo==='uscita').slice(-3).reverse();
  const daFare=lavDaFare(C,y);
  return (viva?cartaOggi():'')+
    '<button type="button" class="card lring" data-va="uscite:"><span class="lr">'+ringSvg(c.incluse?C.uscite/c.incluse:C.uscite?1:0,104,10,C.extra?'var(--ok)':'var(--prog)')+'<span><b>'+C.uscite+'</b></span></span><span class="t"><b>'+(C.uscite===1?'Uscita':'Uscite')+' nel '+y+'</b><small>'+
      (c.incluse==null?'Imposta i termini del contratto per vedere quante ne mancano':C.extra?C.extra+' oltre le '+c.incluse+' del contratto':C.uscite?'Ne mancano '+(c.incluse-C.uscite)+' alle '+c.incluse+' del contratto':'Il contratto ne prevede '+c.incluse)+(prima!=null?'<br>'+(C.uscite===prima?'Come':Math.abs(C.uscite-prima)+(C.uscite>prima?' in più':' in meno')+' rispetto al')+' '+(y-1)+' a oggi':vuota&&P.uscite?'<br>Nel '+(y-1)+' sono state '+P.uscite:'')+'</small></span></button>'+
    '<div class="lgrid">'+box(L_COL.sunset,'uscite:sunset',C.sunset,'sunset','sunset')+box(L_COL.multi,'uscite:multi',C.multi,'da più giorni','calendar-range')+box('#F3B52F','numeri:ore',Math.round(C.ore),'ore in mare','clock')+box('#F28DB2','numeri:mance',eur(C.mance),'di mance','hand-coins')+'</div>'+
    (daFare?'<div class="lab">Da sistemare</div><div class="g">'+daFare+'</div>':'')+
    '<div class="lab">'+(vuota?'La stagione':'Giorno per giorno')+'</div>'+mappaStagione(C,y)+
    (ult.length?'<div class="lab">Ultime uscite<button type="button" data-va="uscite:">Tutte</button></div><div class="g">'+ult.map(rigaU).join('')+'</div>':'')+
    (vuota&&viva?'<div class="lab">Prima di cominciare</div><div class="g">'+riga({ic:gi('file-text',SABBIA),t:'Termini del '+y,s:C.termini.daC&&C.termini.daC!==y?'Per ora quelli del '+C.termini.daC+': tocca per cambiarli':C.termini.daC?'Impostati':'Compensi, uscite incluse, tasse',href:'#/lavoro/termini'})+(C.fatturato?riga({ic:gi('wallet',SABBIA),t:'Previsione',s:'Compenso fisso, prima di extra e provvigioni',v:eur(C.fatturato),href:'#/lavoro/soldi'}):'')+'</div>':'');
}
/* fatture da emettere o da incassare, soldi da mettere da parte */
function lavDaFare(C,y){
  const t=TODAY(),o=[];
  C.righe.forEach(r=>{const k=y+'-'+r.m;if(!r.fatture.length&&r.prevista&&k<t.slice(0,7))o.push(riga({ic:gi('receipt-euro',SABBIA),t:'Fattura di '+MESI[+r.m-1],s:'Da emettere',v:eurP(r.prevista),attr:'data-f data-m="'+r.m+'"'}));
    r.fatture.filter(f=>f.incassata===false).forEach(f=>o.push(riga({ic:gi('clock',SABBIA),t:'Fattura di '+MESI[+r.m-1],s:f.senzaData?'Conferma le date di emissione e incasso':'Non risulta incassata'+(ritardo(f)?', da '+ritardo(f)+' giorni':''),v:eurP(+f.importo),attr:'data-f="'+f.id+'"'})));});
  if(C.emesso&&C.pronto&&C.manca>1)o.push(riga({ic:gi('piggy-bank',SABBIA),t:'Da mettere da parte',s:'Accantonati '+eur(C.accantonato)+' di '+eur(C.daParte),v:eur(C.manca),attr:'data-fai="parte"'}));
  return o.join('');
}
/* tutta la stagione in una mappa: una riga per mese, un quadratino per giorno */
function mesiStagione(C){const s=new Set(['04','05','06','07','08','09','10']);C.lista.forEach(u=>s.add(u.data.slice(5,7)));const l=[...s].sort(),o=[];for(let m=+l[0];m<=+l[l.length-1];m++)o.push(pad(m));return o;}
function generi(l){const g=l.map(STAGIONE.genere),s=l.some(u=>+u.sunset);return {k:g.includes('multi')?'multi':g.includes('daily')?'daily':g.includes('sunset')?'sunset':g[0],s};}
function mappaStagione(C,y){
  const G=STAGIONE.perGiorno(C.lista),t=TODAY();
  return '<div class="card mappa">'+mesiStagione(C).map(m=>{const n=new Date(y,+m,0).getDate(),q=C.lista.filter(u=>u.data.slice(5,7)===m),tot=STAGIONE.somma(q).uscite;let h='';
    for(let d=1;d<=31;d++){const k=y+'-'+m+'-'+pad(d);if(d>n){h+='<i class="no"></i>';continue;}const l=G[k],e=l&&generi(l);h+='<i class="'+(k===t?'og':'')+'"'+(e?' style="background:'+(e.s&&e.k!=='sunset'?'linear-gradient(135deg,'+L_COL[e.k]+' 50%,'+L_COL.sunset+' 50%)':L_COL[e.k])+'"':'')+'></i>';}
    return '<button type="button" data-mese="'+m+'" aria-label="'+MESI[+m-1]+', '+tot+' uscite"><em>'+M3(m)+'</em><span>'+h+'</span><b>'+(tot||'')+'</b></button>';}).join('')+
    '<div class="leg">'+['daily','sunset','multi','libero','altro'].map(k=>'<span><i style="background:'+L_COL[k]+'"></i>'+L_NOME[k].replace('Giorno libero','Libero').replace('Altro lavoro','Altro')+'</span>').join('')+'</div></div>';
}
function rigaU(u){
  const g=STAGIONE.genere(u),f=STAGIONE.fine(u),d=dateOf(u.data);
  return '<button type="button" class="r" data-u="'+u.id+'"><span class="dd" style="--c:'+L_COL[g]+'"><b>'+d.getDate()+'</b><small>'+(g==='multi'?'– '+dateOf(f).getDate():GNOMI[d.getDay()].slice(0,3))+'</small></span><span class="t"><b>'+esc(titoloU(u))+'</b><small>'+esc([u.cliente||u.tipo!=='uscita'?(u.tipo==='uscita'?etiU(u):u.cliente&&!/^giorno libero/i.test(u.cliente)?L_NOME[g]:''):+u.sunset&&g!=='sunset'?'+ sunset':'',u.barca,u.partenza&&u.rientro?oreL(STAGIONE.ore(u)):''].filter(Boolean).join(' · '))+'</small></span>'+(+u.mancia?'<span class="v">+'+eurP(+u.mancia)+'</span>':'')+'</button>';
}

/* ================= Uscite: calendario e registro ================= */
const FILTRI=[['daily','Daily'],['sunset','Sunset'],['multi','Più giorni'],['esclusiva','Esclusive'],['condivisa','Condivise'],['mancia','Con mancia'],['libero','Liberi'],['altro','Altro']];
const passa=(u,f)=>!f||(f==='sunset'?+u.sunset>0:f==='mancia'?+u.mancia>0:['esclusiva','condivisa'].includes(f)?u.formula===f:STAGIONE.genere(u)===f);
function lavUscite(y){
  const C=contiL(y),mm=mesiStagione(C),t=TODAY();
  if(!lavMese||(lavMese!=='tutti'&&!mm.includes(lavMese)))lavMese=+t.slice(0,4)===y&&mm.includes(t.slice(5,7))?t.slice(5,7):C.lista.length?'tutti':mm[0];
  const n=m=>STAGIONE.somma(C.lista.filter(u=>u.data.slice(5,7)===m)).uscite;
  return '<div class="chips" role="tablist"><button type="button" data-mese="tutti" class="'+(lavMese==='tutti'?'on':'')+'">Tutta<small>'+C.uscite+'</small></button>'+mm.map(m=>'<button type="button" data-mese="'+m+'" class="'+(m===lavMese?'on':'')+'">'+M3(m)+'<small>'+(n(m)||'–')+'</small></button>').join('')+'</div>'+
    (lavMese==='tutti'?'<input class="t" id="la_c" type="search" placeholder="Cerca cliente, barca o nota" value="'+esc(lavCerca)+'" aria-label="Cerca nel registro">':calMese(C,y,lavMese))+
    '<div class="chips fil">'+FILTRI.filter(([k])=>k===lavFiltro||C.lista.some(u=>(lavMese==='tutti'||u.data.slice(5,7)===lavMese)&&passa(u,k))).map(([k,s])=>'<button type="button" data-fil="'+k+'" class="'+(k===lavFiltro?'on':'')+'" aria-pressed="'+(k===lavFiltro)+'">'+s+'</button>').join('')+'</div><div id="la_l">'+listaUscite(y)+'</div>';
}
function listaUscite(y){
  const q=lavMese==='tutti'?piattoL(lavCerca):'',l=contiL(y).lista.filter(u=>(lavMese==='tutti'||u.data.slice(5,7)===lavMese)&&passa(u,lavFiltro)&&(!q||piattoL([u.cliente,u.barca,u.nota,u.formula].join(' ')).includes(q)));
  if(!l.length)return vuoto(lavFiltro||q?'Nessuna giornata corrisponde.':'Nessuna uscita segnata. Aggiungi la prima con +, anche di giorni passati.');
  const g={};l.forEach(u=>{(g[u.data.slice(5,7)]=g[u.data.slice(5,7)]||[]).push(u);});
  return Object.keys(g).sort().reverse().map(m=>{const s=STAGIONE.somma(g[m]);return '<div class="lab">'+maiusc(MESI[+m-1])+'<span>'+[s.uscite+(s.uscite===1?' uscita':' uscite'),s.sunset?s.sunset+' sunset':'',s.mance?eurP(s.mance):''].filter(Boolean).join(' · ')+'</span></div><div class="g">'+g[m].slice().reverse().map(rigaU).join('')+'</div>';}).join('');
}
const piattoL=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
function calMese(C,y,m){
  const G=STAGIONE.perGiorno(C.lista),t=TODAY(),off=(new Date(y,+m-1,1).getDay()+6)%7,n=new Date(y,+m,0).getDate();let h='';
  for(let i=0;i<off;i++)h+='<div></div>';
  for(let d=1;d<=n;d++){const k=y+'-'+m+'-'+pad(d),l=G[k],e=l&&generi(l);h+='<button type="button" data-g="'+k+'" class="lg'+(k===t?' og':'')+(e?' p':'')+'"'+(e?' style="--c:'+L_COL[e.k]+'"':'')+' aria-label="'+d+' '+MESI[+m-1]+(l?', '+esc(l.map(titoloU).join(', ')):'')+'">'+d+(e&&e.s?'<u></u>':'')+'</button>';}
  return '<div class="card"><div class="cal lcal">'+['L','M','M','G','V','S','D'].map(d=>'<div class="dw">'+d+'</div>').join('')+h+'</div></div>';
}
function giornoSheet(k){
  const l=contiL(+k.slice(0,4)).lista.filter(u=>u.data<=k&&k<=(u.tipo==='uscita'?STAGIONE.fine(u):u.data));
  if(!l.length)return uscitaSheet(null,{data:k});if(l.length===1)return uscitaSheet(l[0].id);
  foglio('Giornata',f=>{f.el.innerHTML='<div class="man"></div><div class="shh"><h2>'+esc(fmtLong(k))+'</h2>'+chiudiX+'</div><div class="g" style="margin-top:16px">'+l.map(rigaU).join('')+'</div><button type="button" class="btn sec full" data-n style="margin-top:14px">Aggiungi un\'altra uscita</button>';
    f.qq('[data-u]').forEach(b=>b.onclick=()=>{f.chiudi();uscitaSheet(b.dataset.u);});f.q('[data-n]').onclick=()=>{f.chiudi();uscitaSheet(null,{data:k});};});
}

/* ================= scheda di un'uscita ================= */
function uscitaSheet(id,pre,fine){
  const nuova=!id,u=nuova?Object.assign({data:TODAY(),tipo:'uscita',giorni:1,sunset:0,cliente:'',formula:'',barca:'',partenza:'',rientro:'',mancia:0,nota:''},{data:(pre&&pre.data)||(+TODAY().slice(0,4)===annoL()||annoL()===annoBase()?TODAY():annoL()+'-06-01')}):Object.assign({giorni:0,sunset:0},DB.get('uscite',id));
  let m=nuova?(pre&&pre.tipo)||'daily':STAGIONE.genere(u);
  const imposta=k=>{const p=m;m=k;if(k==='libero'||k==='altro'){u.tipo=k;u.giorni=0;u.sunset=0;return;}u.tipo='uscita';if(k==='daily'){u.giorni=1;u.sunset=p==='multi'?0:Math.min(1,u.sunset);}if(k==='sunset'){u.giorni=0;u.sunset=1;}if(k==='multi'){u.giorni=Math.max(2,+u.giorni||0);u.sunset=p==='multi'?u.sunset:0;}};
  if(nuova)imposta(m);
  const barche=[...new Set(Object.values(DB.all('uscite')).slice().sort((a,b)=>b.data.localeCompare(a.data)).map(x=>x.barca).filter(Boolean))].slice(0,6);
  foglio(nuova?'Nuova giornata':'Giornata',f=>{
    const lav=m!=='libero',mare=u.tipo==='uscita',passo=(k,v,min,max,n)=>'<div class="r"><span class="t"><b>'+n+'</b></span><span class="lpas"><button type="button" class="ib" data-pm="'+k+':-1" aria-label="Meno"'+(v<=min?' disabled':'')+'>'+ico('minus',18)+'</button><b>'+v+'</b><button type="button" class="ib" data-pm="'+k+':1" aria-label="Più"'+(v>=max?' disabled':'')+'>'+ico('plus',18)+'</button></span></div>';
    f.el.innerHTML='<div class="man"></div><div class="shh"><h2>'+(fine?'Bentornato':nuova?'Nuova giornata':'Giornata')+'</h2>'+chiudiX+'</div>'+
      '<div class="scelte sc5">'+['daily','sunset','multi','libero','altro'].map(k=>'<button type="button" data-k="'+k+'" class="'+(k===m?'on':'')+'" aria-pressed="'+(k===m)+'" style="--c:'+L_COL[k]+'">'+ico(L_ICO[k],22)+'<span>'+L_NOME[k].replace('Giorno libero','Libero').replace('Altro lavoro','Altro')+'</span></button>').join('')+'</div>'+
      '<div class="g" style="margin-top:14px"><label class="r"><span class="t"><b>'+(m==='multi'?'Dal':'Data')+'</b></span><input type="date" class="ora" data-c="data" value="'+esc(u.data)+'"></label>'+
        (m==='multi'?passo('giorni',+u.giorni,2,30,'Giorni')+'<div class="r bassa"><span class="t"><b style="font-weight:500">Fino al</b></span><span class="v">'+esc(fmtShort(STAGIONE.fine(u)))+'</span></div>'+passo('sunset',+u.sunset,0,+u.giorni,'Sunset compresi'):'')+
        (m==='daily'?'<label class="r"><span class="t"><b>Anche il sunset</b><small>La stessa giornata, dopo la daily</small></span><input type="checkbox" class="tg" data-sun'+(+u.sunset?' checked':'')+'></label>':'')+'</div>'+
      '<label class="f" for="u_c">'+(mare?'Con chi':m==='altro'?'Che cosa hai fatto':'Nota')+'</label><input class="t" id="u_c" data-c="cliente" value="'+esc(u.cliente)+'" placeholder="'+(mare?'Cliente o gruppo':m==='altro'?'Es. sistemazione barca':'Facoltativa')+'" autocomplete="off">'+
      (mare?'<div class="chips" style="margin-top:10px">'+FORMULE.slice(1).map(([k,n])=>'<button type="button" data-fo="'+k+'" class="'+(u.formula===k?'on':'')+'" aria-pressed="'+(u.formula===k)+'">'+n+'</button>').join('')+'</div>'+
        '<label class="f" for="u_b">Barca</label><input class="t" id="u_b" data-c="barca" value="'+esc(u.barca)+'" placeholder="Nome della barca" autocomplete="off">'+(barche.length?'<div class="chips" style="margin-top:8px">'+barche.map(b=>'<button type="button" data-ba="'+esc(b)+'" class="'+(b===u.barca?'on':'')+'">'+esc(b)+'</button>').join('')+'</div>':''):'')+
      (lav?'<div class="g" style="margin-top:14px">'+(m!=='multi'?'<label class="r bassa"><span class="t"><b>Partenza</b></span><input type="time" class="ora" data-c="partenza" value="'+esc(u.partenza)+'"></label><label class="r bassa"><span class="t"><b>Rientro</b>'+(u.partenza&&u.rientro?'<small>'+oreL(STAGIONE.ore(u))+'</small>':'')+'</span><input type="time" class="ora" data-c="rientro" value="'+esc(u.rientro)+'"></label>':'')+
        (mare?'<label class="r"><span class="t"><b>Mancia</b></span><input class="num2" style="width:92px" type="number" inputmode="decimal" step="any" min="0" data-c="mancia" value="'+(+u.mancia||'')+'" placeholder="0"><span class="v">€</span></label>':'')+'</div>'+
        (m==='daily'&&!u.partenza&&!u.rientro?'<button type="button" class="testo" data-solito>Orario solito, 9 – 17</button>':''):'')+
      (lav?'<label class="f" for="u_n">Nota</label><input class="t" id="u_n" data-c="nota" value="'+esc(u.nota)+'" placeholder="Facoltativa">':'')+
      '<button type="button" class="btn full" data-ok style="margin-top:18px">'+(nuova?'Aggiungi alla stagione':'Salva')+'</button>'+
      (nuova?'':(mare?'<button type="button" class="testo" data-log>Porta nel logbook</button>':'')+'<button type="button" class="testo" data-via style="color:var(--red)">Elimina</button>');
    const leggi=()=>f.qq('[data-c]').forEach(i=>{const k=i.dataset.c;u[k]=k==='mancia'?Math.max(0,+i.value||0):i.value.trim();}),poi=fn=>()=>{leggi();fn();f.ridisegna();};
    f.qq('[data-k]').forEach(b=>b.onclick=poi(()=>imposta(b.dataset.k)));f.qq('[data-pm]').forEach(b=>b.onclick=poi(()=>{const [k,d]=b.dataset.pm.split(':');u[k]=(+u[k]||0)+ +d;if(+u.sunset>+u.giorni)u.sunset=u.giorni;}));
    f.qq('[data-fo]').forEach(b=>b.onclick=poi(()=>{u.formula=u.formula===b.dataset.fo?'':b.dataset.fo;}));f.qq('[data-ba]').forEach(b=>b.onclick=poi(()=>{u.barca=b.dataset.ba;}));
    f.qq('input[type=date],input[type=time]').forEach(i=>i.onchange=poi(()=>{}));const s=f.q('[data-sun]');if(s)s.onchange=poi(()=>{u.sunset=s.checked?1:0;});
    const so=f.q('[data-solito]');if(so)so.onclick=poi(()=>{u.partenza='09:00';u.rientro='17:00';});
    f.q('[data-ok]').onclick=()=>{leggi();if(!u.data){toast('Scegli la data');return;}const x=Object.assign({},u);delete x.id;if(m==='multi'){x.partenza='';x.rientro='';}['barca','nota','formula','partenza','rientro'].forEach(k=>{if(!x[k])delete x[k];});if(!x.mancia)delete x.mancia;
      const k=id||uid(),old=id&&DB.get('uscite',id);salvaU(k,x);f.chiudi();render(true);toast(nuova?'Aggiunta: '+etiU(x).toLowerCase():'Salvata',()=>{if(old)DB.put('uscite',k,old);else DB.del('uscite',k);render(true);});if(+x.data.slice(0,4)!==annoL())setTimeout(()=>fuoriAnno(x.data),60);};
    const v=f.q('[data-via]');if(v)v.onclick=()=>{const old=DB.get('uscite',id);DB.del('uscite',id);f.chiudi();render(true);toast('Eliminata',()=>{DB.put('uscite',id,old);render(true);});};
    const lo=f.q('[data-log]');if(lo)lo.onclick=()=>{f.chiudi();navSheet(null,{inizio:u.data,fine:STAGIONE.fine(u),ore:STAGIONE.ore(u)?Math.round(STAGIONE.ore(u)*10)/10:'',nota:u.cliente,passaggio:false});};
  });
}

/* ================= Soldi ================= */
function lavSoldi(y){
  const C=contiL(y),c=C.termini.contratto,t=TODAY(),k=t.slice(0,7),inc=incassatoNel(y),lim=SETT().limite,p=lim?inc*100/lim:0,previsto=C.righe.some(r=>!r.fatture.length&&r.vale);
  const linea=(n,v,s,forte)=>'<div class="r bassa"><span class="t"><b'+(forte?'':' style="font-weight:500"')+'>'+n+'</b>'+(s?'<small>'+s+'</small>':'')+'</span><span class="v"'+(forte?' style="color:var(--ink);font-weight:700"':'')+'>'+v+'</span></div>';
  const sc=Object.entries(DB.all('scadenze')).filter(([,s])=>s.data).sort((a,b)=>a[1].data.localeCompare(b[1].data)),ap=sc.filter(([,s])=>!s.fatto);
  return '<div class="gran"><div><b>'+eur(C.utile)+'</b><small>Ti restano'+(previsto?', secondo le previsioni,':'')+' su '+eur(C.fatturato)+(previsto?' di compensi':' fatturati')+'</small></div></div>'+
    (C.pronto?'<div class="quote" role="img" aria-label="Ripartizione del fatturato">'+[['var(--ok)',C.utile],['#5CC0E6',C.inps],['#B7A2FF',C.imposta],['#D9C3A0',C.comm+C.impr]].map(([q,v])=>v>0?'<i style="flex:'+v+';background:'+q+'"></i>':'').join('')+'</div><div class="leg"><span><i style="background:var(--ok)"></i>Netto</span><span><i style="background:#5CC0E6"></i>INPS</span><span><i style="background:#B7A2FF"></i>Imposta</span><span><i style="background:#D9C3A0"></i>Altri costi</span></div>':'<div class="g" style="margin-top:14px">'+riga({ic:gi('percent',SABBIA),t:'Imposta tasse e contratto',s:'Servono per calcolare quanto ti resta',href:'#/lavoro/termini'})+'</div>')+
    '<div class="lab">Fatture<button type="button" data-f>Aggiungi</button></div>'+(C.righe.length?'<div class="g">'+C.righe.map(r=>(r.fatture.length?r.fatture:[null]).map(f=>riga({ic:gi(f?(f.incassata===false?'clock':'check'):'receipt-euro',f?(f.incassata===false?SABBIA:'#4CC58C'):'#8FA3B5'),t:maiusc(MESI[+r.m-1]),s:f?(f.senzaData?'<span style="color:var(--scad)">Date da confermare</span>':f.incassata===false?(ritardo(f)?'<span style="color:var(--scad)">Non pagata da '+ritardo(f)+' giorni</span>':'<span style="color:var(--scad)">Da incassare</span>'):'Incassata'+(f.incasso?' '+dataLunga(f.incasso):''))+(f.numero?' · n. '+esc(f.numero):''):y+'-'+r.m<k?'<span style="color:var(--scad)">Da emettere</span>':'Prevista'+(r.provv?', con '+eurP(r.provv)+' di provvigioni':''),v:'<span style="color:var('+(f?'--ink':'--sec')+');font-weight:600">'+eurP(f?+f.importo:r.prevista)+'</span>',attr:f?'data-f="'+f.id+'"':'data-f data-m="'+r.m+'"',dx:''})).join('')).join('')+'</div>':vuoto('Nessuna fattura e nessun compenso previsto per il '+y+'.'))+
    '<div class="lab">Contratto<a href="#/lavoro/termini">Termini</a></div><div class="g">'+(c.incluse!=null?linea('Uscite extra',eurP(C.impExtra),C.extra+' × '+eurP(+c.extra)):'')+linea('Sunset',eurP(C.impSunset),C.sunset+' × '+eurP(+c.sunset))+(c.inFattura?'<div class="r bassa"><span class="t"><small>Compresi nell\'ultima fattura della stagione</small></span></div>':riga({ic:'',t:C.contanti?'Già ricevuti':'Segna quanto ricevi',s:C.resta>0.5?'<span style="color:var(--scad)">Ne restano '+eurP(C.resta)+'</span>':C.impExtra+C.impSunset?'Saldato':'',v:eurP(C.contanti),attr:'data-fai="incassi"'}))+'</div>'+
    '<div class="lab">In più</div><div class="g">'+riga({ic:gi('percent',SABBIA),t:'Provvigioni',s:C.provv.length?C.provv.length+(C.provv.length===1?' vendita':' vendite')+', nette '+eurP(C.provvNetta):'Il '+num1(c.percento)+'% delle tue vendite',v:eurP(C.provvTot),href:'#/lavoro/provvigioni'})+riga({ic:gi('hand-coins',SABBIA),t:'Mance',s:C.conMancia?'Da '+C.conMancia+' uscite, in media '+eur(C.mance/C.conMancia):'Le segni nelle uscite',v:eurP(C.mance),attr:'data-va="uscite:mancia"'})+'</div>'+
    (C.pronto?'<div class="lab">Da mettere da parte</div><div class="card"><div class="hrow"><span class="muted">Accantonati '+eur(C.accantonato)+'</span><b>'+eur(C.daParte)+'</b></div><div class="meter" style="margin:10px 0 12px"><i style="width:'+(C.daParte?Math.min(100,C.accantonato*100/C.daParte):0)+'%'+(C.manca<1?';background:var(--ok)':'')+'"></i></div><button type="button" class="btn sec full" data-fai="parte">'+(C.manca>1?'Mancano '+eur(C.manca):'Tutto accantonato')+'</button></div>':'')+
    '<div class="lab">Limite del forfettario</div><button type="button" class="card" data-fai="limite" style="width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer"><div class="hrow"><span class="muted">Incassati nel '+y+'</span><b>'+eur(inc)+'</b></div><div class="meter" style="margin:10px 0 0"><i style="width:'+Math.min(100,p)+'%'+(p>=90?';background:var(--scad)':'')+'"></i></div><div class="limite" style="margin-top:9px"><span>'+Math.round(p)+'% di '+eur(lim)+'</span><span>'+(inc<=lim?'Restano '+eur(lim-inc):'Superato di '+eur(inc-lim))+'</span></div></button>'+
    '<div class="lab">Scadenze<button type="button" onclick="vocelavoro(\'scadenze\')">Aggiungi</button></div>'+(ap.length?'<div class="g">'+ap.map(([id,s])=>{const n=giorniA(s.data);return '<div class="r"><button type="button" class="corpo" data-sc="'+id+'">'+gi('calendar-clock',SABBIA)+'<span class="t"><b>'+esc(s.titolo)+'</b><small>'+dataLunga(s.data)+'</small></span><span class="v" style="'+(n<0?'color:var(--red);font-weight:600':n<=30?'color:var(--scad);font-weight:600':'')+'">'+traQuanto(s.data)+'</span></button><button type="button" class="sp" data-sf="'+id+'" aria-label="'+esc(s.titolo)+': segna come fatta"><span class="o"></span></button></div>';}).join('')+'</div>':vuoto('Nessuna scadenza in vista.'))+
    '<p class="hint">Le tasse sono una stima sulle fatture della stagione. I contanti restano segnati a parte: come dichiararli lo decide il commercialista.</p>';
}
const num1=x=>nIt(+x||0,2);
/* per il forfettario conta l'anno in cui i soldi arrivano, non quello della fattura */
const incassatoNel=y=>Object.values(DB.all('fatture')).reduce((s,f)=>{const d=COMANDI.incasso(f);return s+(d&&d.slice(0,4)===String(y)?+f.importo||0:0);},0);
const ritardo=f=>{const g=f.incassata===false?-giorniA(f.data):0;return g>30?g:0;};
function fatturaSheet(id,mese){
  const y=annoL(),C=contiL(y),r=mese&&C.righe.find(x=>x.m===mese),ultimo=Object.values(DB.all('fatture')).filter(f=>STAGIONE.comp(f).slice(0,4)===String(y)).length,t=TODAY();
  const x=id?Object.assign({},DB.get('fatture',id)):{data:t,competenza:y+'-'+(mese||(+t.slice(0,4)===y?t.slice(5,7):'06')),importo:r?r.prevista:'',nota:(Object.values(DB.all('fatture')).sort((a,b)=>(b.data||'').localeCompare(a.data||''))[0]||{}).nota||'',numero:ultimo+1,incassata:false,accantonato:''};
  foglio('Fattura',f=>{const cm=STAGIONE.comp(x),riga_=contiL(+cm.slice(0,4)).righe.find(q=>q.m===cm.slice(5)),imp=+x.importo||0,CC=contiL(+cm.slice(0,4)),quota=CC.pronto&&CC.fatturato?CC.daParte/CC.fatturato:0;
    f.el.innerHTML='<div class="man"></div><div class="shh"><h2>'+(id?'Fattura':'Nuova fattura')+'</h2>'+chiudiX+'</div><div class="two"><div><label class="f" for="f_i">Importo (€)</label><input class="t" id="f_i" type="number" inputmode="decimal" step="any" value="'+esc(x.importo)+'"></div><div><label class="f" for="f_n">Numero</label><input class="t" id="f_n" value="'+esc(x.numero)+'"></div></div>'+
      '<label class="f" for="f_c">Cliente</label><input class="t" id="f_c" value="'+esc(x.nota||x.cliente)+'"><div class="g" style="margin-top:14px"><label class="r"><span class="t"><b>Mese di lavoro</b></span><input type="month" class="ora" id="f_m" value="'+esc(cm)+'"></label><label class="r"><span class="t"><b>Emessa il</b></span><input type="date" class="ora" id="f_d" value="'+esc(x.data)+'"></label><label class="r"><span class="t"><b>Incassata</b></span><input type="checkbox" class="tg" id="f_s"'+(x.incassata===false?'':' checked')+'></label>'+(x.incassata===false?'':'<label class="r"><span class="t"><b>Incassata il</b><small>Conta per il limite di quell\'anno</small></span><input type="date" class="ora" id="f_q" value="'+esc(x.incasso||x.data)+'"></label>')+'<label class="r"><span class="t"><b>Messi da parte</b><small>'+(quota&&imp?'Consigliati '+eur(imp*quota):'Per tasse e contributi')+'</small></span><input class="num2" style="width:92px" type="number" inputmode="decimal" step="any" min="0" id="f_a" value="'+(x.accantonato||'')+'" placeholder="0"><span class="v">€</span></label></div>'+
      (riga_&&Math.abs(riga_.prevista-imp)>.5&&imp?'<p class="hint">Prevista '+eurP(riga_.prevista)+': '+eurP(Math.abs(imp-riga_.prevista))+(imp>riga_.prevista?' in più.':' in meno.')+'</p>':'')+
      '<button type="button" class="btn full" data-ok style="margin-top:18px">'+(id?'Salva':'Aggiungi')+'</button>'+(id?'<button type="button" class="testo" data-via style="color:var(--red)">Elimina</button>':'');
    const leggi=()=>{const v=s=>{const e=f.q(s);return e?e.value.trim():null;};x.importo=+v('#f_i')||'';x.numero=v('#f_n');x.nota=v('#f_c');delete x.cliente;x.competenza=v('#f_m')||cm;x.data=v('#f_d')||x.data;x.accantonato=+v('#f_a')||0;x.incassata=f.q('#f_s').checked;if(x.incassata)x.incasso=v('#f_q')||x.incasso||t;else delete x.incasso;delete x.senzaData;};
    ['#f_s','#f_m','#f_i'].forEach(s=>{f.q(s).onchange=()=>{leggi();f.ridisegna();};});
    f.q('[data-ok]').onclick=()=>{leggi();if(!x.importo){toast('Scrivi l\'importo');return;}DB.put('fatture',id||uid(),x);f.chiudi();render(true);toast(id?'Salvata':'Fattura aggiunta');};
    const d=f.q('[data-via]');if(d)d.onclick=()=>{const old=DB.get('fatture',id);DB.del('fatture',id);f.chiudi();render(true);toast('Fattura eliminata',()=>{DB.put('fatture',id,old);render(true);});};});
}
/* quanto è già messo da parte, fattura per fattura */
function accantonaSheet(){
  foglio('Accantonamenti',f=>{const C=contiL(),l=C.righe.flatMap(r=>r.fatture.map(x=>[r,x]));
    f.el.innerHTML='<div class="man"></div><div class="shh"><div><h2>Da parte</h2><p class="muted">'+(C.manca>1?'Mancano '+eur(C.manca)+' su '+eur(C.daParte):'Hai accantonato tutto')+'</p></div>'+chiudiX+'</div><div class="g" style="margin-top:16px">'+l.map(([r,x])=>'<label class="r"><span class="t"><b>'+maiusc(MESI[+r.m-1])+'</b><small>Consigliati '+eur(r.vale?r.daParte*x.importo/r.vale:0)+'</small></span><input class="num2" style="width:92px" type="number" inputmode="decimal" step="any" min="0" data-a="'+x.id+'" value="'+(x.accantonato||'')+'" placeholder="0" aria-label="Accantonati per '+MESI[+r.m-1]+'"><span class="v">€</span></label>').join('')+'</div>'+(l.length?'':vuoto('Prima aggiungi una fattura.'))+
      '<div class="lab">Come si arriva a '+eur(C.daParte)+'</div><div class="g">'+[['Contributi INPS',C.inps],['Imposta sostitutiva',C.imposta],['Commercialista',C.comm],['Imprevisti',C.impr]].map(([n,v])=>'<div class="r bassa"><span class="t"><b style="font-weight:500">'+n+'</b></span><span class="v">'+eur2(v)+'</span></div>').join('')+'</div><button type="button" class="btn full" data-ok style="margin-top:16px">Salva</button>';
    f.q('[data-ok]').onclick=()=>{f.qq('[data-a]').forEach(i=>{const x=DB.get('fatture',i.dataset.a),v=Math.max(0,+i.value||0);if((+x.accantonato||0)!==v)DB.put('fatture',i.dataset.a,Object.assign({},x,{accantonato:v}));});f.chiudi();render(true);};});
}
/* ciò che arriva per extra e sunset fuori fattura */
function incassiSheet(){
  const y=annoL();foglio('Extra e sunset',f=>{const C=contiL(y),l=C.termini.incassi;
    const salva=n=>{DB.put('stagioni',String(y),Object.assign({},DB.get('stagioni',String(y)),{incassi:n}));f.ridisegna();render(true);};
    f.el.innerHTML='<div class="man"></div><div class="shh"><div><h2>Extra e sunset</h2><p class="muted">Maturati '+eurP(C.impExtra+C.impSunset)+', '+(C.resta>0.5?'restano '+eurP(C.resta):'saldati')+'</p></div>'+chiudiX+'</div>'+(l.length?'<div class="g" style="margin-top:16px">'+l.map((x,i)=>'<div class="r"><span class="t"><b>'+eurP(+x.importo)+'</b><small>'+esc([dataLunga(x.data),x.nota].filter(Boolean).join(' · '))+'</small></span><button type="button" class="sp" data-x="'+i+'" aria-label="Elimina">'+ico('trash-2',18)+'</button></div>').join('')+'</div>':'')+
      '<div class="lab">Nuovo pagamento</div><div class="two"><input class="t" id="c_i" type="number" inputmode="decimal" step="any" min="0" placeholder="Importo in €" aria-label="Importo"><input class="t" id="c_d" type="date" value="'+(+TODAY().slice(0,4)===y?TODAY():y+'-09-30')+'" aria-label="Data"></div><input class="t" id="c_n" style="margin-top:8px" placeholder="Nota, facoltativa" aria-label="Nota"><button type="button" class="btn full" data-ok style="margin-top:14px">Aggiungi</button>';
    f.q('[data-ok]').onclick=()=>{const i=+f.q('#c_i').value;if(!(i>0)){toast('Scrivi l\'importo');return;}salva(l.concat({importo:i,data:f.q('#c_d').value||TODAY(),nota:f.q('#c_n').value.trim()}));};
    f.qq('[data-x]').forEach(b=>b.onclick=()=>{const old=l.slice();salva(l.filter((_,i)=>i!==+b.dataset.x));toast('Eliminato',()=>salva(old));});});
}
function limiteSheet(){foglio('Limite',f=>{f.el.innerHTML='<div class="man"></div><div class="shh"><h2>Limite del forfettario</h2>'+chiudiX+'</div><label class="f" for="l_v">Quanto puoi incassare in un anno, in euro</label><input class="t" id="l_v" type="number" inputmode="numeric" value="'+esc(SETT().limite)+'"><button type="button" class="btn full" style="margin-top:16px" data-ok>Salva</button>';
  f.q('[data-ok]').onclick=()=>{const v=+f.q('#l_v').value;if(!v){toast('Scrivi un numero');return;}DB.put('impostazioni','generali',Object.assign({},DB.get('impostazioni','generali'),{limite:v}));f.chiudi();render(true);};});}

/* ---- provvigioni ---- */
function vProvvigioni(){
  const y=annoL(),C=contiL(y),l=C.provv.slice().reverse(),v=l.reduce((s,p)=>s+(+p.prezzo||0),0);
  app.innerHTML=bar('Provvigioni '+y,'lavoro/soldi').replace(/<\/div>$/,'<button type="button" class="ib pri" data-p aria-label="Nuova vendita">'+ico('plus',22,2.4)+'</button></div>')+
    '<div class="stats"><div class="stat"><b>'+eur(C.provvTot)+'</b><span>provvigioni</span></div><div class="stat"><b>'+eur(C.provvNetta)+'</b><span>al netto delle tasse</span></div><div class="stat"><b>'+eur(v)+'</b><span>venduti</span></div></div>'+
    (l.length?'<div class="g" style="margin-top:16px">'+l.map(p=>riga({ic:gi(p.modo==='cash'?'wallet':'receipt-euro',SABBIA),t:esc(p.cliente||'Vendita'),s:dataLunga(p.data)+' · '+eur(p.prezzo)+(+p.costi?' − '+eur(p.costi)+' di costi':'')+(p.modo==='cash'?' · contanti':''),v:'<span style="color:var(--ink);font-weight:600">'+eurP(p.vale)+'</span>',attr:'data-p="'+p.id+'"',dx:''})).join('')+'</div>':vuoto('Quando vendi un\'uscita a un tuo cliente aggiungila con +: la provvigione si calcola da sola.'))+
    '<p class="hint">Il '+num1(C.termini.contratto.percento)+'% del prezzo, tolti i costi. Quelle in fattura si aggiungono alla fattura del mese. La percentuale si cambia nei termini.</p>';
  legaLavoro();
}
function provvSheet(id){
  const y=annoL(),x=id?Object.assign({},DB.get('provvigioni',id)):{data:+TODAY().slice(0,4)===y?TODAY():y+'-07-01',cliente:'',prezzo:'',costi:'',dettaglio:'',modo:'fattura'};
  foglio('Provvigione',f=>{const p=STAGIONE.provv(x,STAGIONE.termini(DB,+x.data.slice(0,4)).contratto.percento),c=(k,n,t,ph)=>'<div><label class="f" for="p_'+k+'">'+n+'</label><input class="t" id="p_'+k+'" data-c="'+k+'" type="'+t+'"'+(t==='number'?' inputmode="decimal" step="any" min="0"':'')+' value="'+esc(x[k])+'" placeholder="'+(ph||'')+'"></div>';
    f.el.innerHTML='<div class="man"></div><div class="shh"><div><h2>'+(id?'Provvigione':'Nuova vendita')+'</h2><p class="muted" id="p_t">'+eurP(p.vale)+' per te</p></div>'+chiudiX+'</div>'+c('cliente','Cliente','text')+'<div class="two">'+c('prezzo','Prezzo (€)','number')+c('costi','Costi da scalare (€)','number','0')+'</div>'+c('dettaglio','Quali costi','text','Es. skipper 290, hostess 150')+'<div class="two">'+c('data','Data uscita','date')+c('effettiva','Provvigione diversa (€)','number',num1(p.calcolata))+'</div>'+
      '<div class="lab">Come te la pagano</div><div class="seg" style="margin:0">'+[['fattura','In fattura'],['cash','Contanti']].map(([k,n])=>'<button type="button" data-mo="'+k+'" class="'+(x.modo===k?'on':'')+'">'+n+'</button>').join('')+'</div><button type="button" class="btn full" data-ok style="margin-top:18px">'+(id?'Salva':'Aggiungi')+'</button>'+(id?'<button type="button" class="testo" data-via style="color:var(--red)">Elimina</button>':'');
    const leggi=()=>f.qq('[data-c]').forEach(i=>{const k=i.dataset.c,v=i.value.trim();if(['prezzo','costi'].includes(k))x[k]=+v||0;else if(k==='effettiva'){if(v==='')delete x.effettiva;else x.effettiva=+v;}else x[k]=v;});
    f.qq('[data-c]').forEach(i=>i.oninput=()=>{leggi();if(x.data)f.q('#p_t').textContent=eurP(STAGIONE.provv(x,STAGIONE.termini(DB,+x.data.slice(0,4)).contratto.percento).vale)+' per te';});
    f.qq('[data-mo]').forEach(b=>b.onclick=()=>{leggi();x.modo=b.dataset.mo;f.ridisegna();});
    f.q('[data-ok]').onclick=()=>{leggi();if(!x.data||(!x.prezzo&&x.effettiva==null)){toast('Servono data e prezzo');return;}DB.put('provvigioni',id||uid(),x);f.chiudi();render(true);};
    const d=f.q('[data-via]');if(d)d.onclick=()=>{const old=DB.get('provvigioni',id);DB.del('provvigioni',id);f.chiudi();render(true);toast('Eliminata',()=>{DB.put('provvigioni',id,old);render(true);});};});
}

/* ---- termini della stagione: contratto e tasse ---- */
function vTermini(){
  const y=annoL(),T=STAGIONE.termini(DB,y),c=T.contratto,s=T.fisco,mesi=[...new Set(['04','05','06','07','08','09','10'].concat(Object.keys(c.mesi||{})))].sort();
  const n=(g,k,t,sub,u,v)=>'<label class="r"><span class="t"><b>'+t+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span><input class="num2" style="width:88px" type="number" inputmode="decimal" step="any" min="0" data-t="'+g+'.'+k+'" value="'+(v==null?'':v)+'" aria-label="'+t+'"><span class="v">'+u+'</span></label>';
  app.innerHTML=bar('Termini '+y,'lavoro')+(T.daC&&T.daC!==y||T.daF&&T.daF!==y?'<div class="card">Per ora valgono quelli del '+(T.daC||T.daF)+'. Se cambi qualcosa vale solo dal '+y+', il '+(T.daC||T.daF)+' resta com\'è.</div>':'')+
    '<div class="lab">Contratto</div><div class="g">'+n('contratto','incluse','Uscite incluse','Oltre queste sono extra','',c.incluse)+n('contratto','extra','Ogni uscita extra','','€',c.extra)+n('contratto','sunset','Ogni sunset','','€',c.sunset)+n('contratto','percento','Provvigione','Sulle tue vendite, tolti i costi','%',c.percento)+'<label class="r"><span class="t"><b>Extra e sunset in fattura</b><small>Si aggiungono all\'ultima della stagione</small></span><input type="checkbox" class="tg" id="te_f"'+(c.inFattura?' checked':'')+'></label></div>'+
    '<div class="lab">Compenso fisso<span>'+eur(Object.values(c.mesi||{}).reduce((a,b)=>a+(+b||0),0))+'</span></div><div class="g">'+mesi.map(m=>n('mesi',m,maiusc(MESI[+m-1]),'','€',(c.mesi||{})[m]||null)).join('')+'</div>'+
    '<div class="lab">Tasse e costi</div><div class="g">'+n('fisco','coeff','Coefficiente di redditività','Dipende dal codice ATECO','%',s.coeff)+n('fisco','inps','Gestione separata INPS','','%',s.inps)+n('fisco','imposta','Imposta sostitutiva','15%, oppure 5% nei primi cinque anni','%',s.imposta)+n('fisco','commercialista','Commercialista','Costo annuo','€',s.commercialista)+n('fisco','imprevisti','Imprevisti e sanzioni','','€',s.imprevisti)+n('fisco','acconto','Acconto dell\'anno dopo','Su imposte e contributi','%',s.acconto)+'</div>'+
    '<p class="hint">Si salva da solo. È una stima per organizzarti: i numeri giusti li ha il commercialista.</p>';
  const salva=()=>{const C=Object.assign({},c,{mesi:Object.assign({},c.mesi),inFattura:$('#te_f').checked}),S=Object.assign({},s);app.querySelectorAll('[data-t]').forEach(i=>{const [g,k]=i.dataset.t.split('.'),v=i.value===''?null:Math.max(0,+i.value);if(g==='mesi'){if(v)C.mesi[k]=v;else delete C.mesi[k];}else (g==='contratto'?C:S)[k]=v;});
    DB.put('stagioni',String(y),Object.assign({},DB.get('stagioni',String(y)),{contratto:C,fisco:S}));toast('Salvato per il '+y);};
  app.querySelectorAll('[data-t]').forEach(i=>i.onchange=()=>{salva();render(true);});$('#te_f').onchange=()=>{salva();render(true);};
}

/* ================= Numeri: mesi, confronto tra gli anni, conto completo ================= */
const MISURE=[['uscite','Uscite',x=>nIt(x,0)],['sunset','Sunset',x=>nIt(x,0)],['ore','Ore',x=>nIt(x,0)],['mance','Mance',x=>eur(x)],['fatturato','Fatturato',x=>eur(x)],['utile','Netto',x=>eur(x)]];
function lavNumeri(y){
  const C=contiL(y),M=STAGIONE.mensile(DB,y),mi=MISURE.find(x=>x[0]===lavMisura)||MISURE[0],k=mi[0],mx=Math.max(1,...M.map(m=>m[k])),tot=M.reduce((s,m)=>s+m[k],0),anni=STAGIONE.anni(DB,TODAY()).slice().reverse().map(a=>[a,contiL(a)]).filter(([a,c])=>c.lista.length||c.emesso||a===y);
  const val={uscite:c=>c.uscite,sunset:c=>c.sunset,ore:c=>c.ore,mance:c=>c.mance,fatturato:c=>c.fatturato,utile:c=>c.utile}[k],am=Math.max(1,...anni.map(([,c])=>val(c)));
  const tab=(t,r)=>'<div class="lab">'+t+'</div><div class="g">'+r.map(([n,v,s,f])=>'<div class="r bassa"><span class="t"><b'+(f?'':' style="font-weight:500"')+'>'+n+'</b>'+(s?'<small>'+s+'</small>':'')+'</span><span class="v"'+(f?' style="color:var(--ink);font-weight:700"':'')+'>'+v+'</span></div>').join('')+'</div>';
  const mare=C.lista.filter(u=>u.tipo==='uscita'),conta=f=>mare.filter(u=>u.formula===f).reduce((s,u)=>s+(+u.giorni||0),0);
  return '<div class="chips">'+MISURE.map(([a,n])=>'<button type="button" data-mis="'+a+'" class="'+(a===k?'on':'')+'" aria-pressed="'+(a===k)+'">'+n+'</button>').join('')+'</div>'+
    '<div class="card"><div class="hrow"><span class="muted">'+mi[1]+' nel '+y+'</span><b style="font-size:24px">'+mi[2](tot)+'</b></div>'+(M.length?'<div class="lbar" role="img" aria-label="'+M.map(m=>MESI[+m.m-1]+' '+mi[2](m[k])).join(', ')+'">'+M.map(m=>'<button type="button" data-mese="'+m.m+'"><b>'+(m[k]?mi[2](m[k]):'')+'</b><i style="height:'+Math.max(3,Math.round(m[k]/mx*120))+'px'+(m[k]===mx?';background:var(--prog)':'')+'"></i><em>'+M3(m.m)+'</em></button>').join('')+'</div>':'<div class="empty">Ancora nessun dato.</div>')+'</div>'+
    (anni.length>1?'<div class="lab">Anni a confronto</div><div class="card">'+anni.map(([a,c])=>'<button type="button" class="lanno" data-an="'+a+'"><span>'+a+'</span><i><u style="width:'+Math.max(1,val(c)*100/am)+'%'+(a===y?';background:var(--prog)':'')+'"></u></i><b>'+mi[2](val(c))+'</b></button>').join('')+'</div>':'')+
    (M.length?'<div class="lab">Mese per mese</div><div class="card ltab"><table><thead><tr><th>Mese</th><th>Usc.</th><th>Sun.</th><th>Ore</th><th>Mance</th><th>Fatt.</th><th>Netto</th></tr></thead><tbody>'+M.map(m=>'<tr><th>'+M3(m.m)+'</th>'+[m.uscite,m.sunset,m.ore,m.mance,m.fatturato,m.utile].map(v=>'<td>'+(v?nIt(v,0):'–')+'</td>').join('')+'</tr>').join('')+'</tbody><tfoot><tr><th>Totale</th>'+[C.uscite,C.sunset,C.ore,C.mance,C.fatturato,C.utile].map(v=>'<td>'+(v?nIt(v,0):'–')+'</td>').join('')+'</tr></tfoot></table></div>':'')+
    (mare.length?tab('Come lavori',[['Esclusive',conta('esclusiva')],['Condivise',conta('condivisa')],['Trasferimenti',conta('trasferimento')],['Uscite da più giorni',C.multi,mare.filter(u=>+u.giorni>1).reduce((s,u)=>s+ +u.giorni,0)+' giorni in tutto'],['Giorni liberi segnati',C.liberi],['Lavoro a terra',C.altri]].filter(r=>r[1])):'')+
    (C.pronto&&C.fatturato?tab('Dal fatturato al netto',[['Fatturato',eur2(C.fatturato),'',1],['Contributi INPS','− '+eur2(C.inps),nIt(C.termini.fisco.coeff,2)+'% × '+nIt(C.termini.fisco.inps,2)+'%'],['Imposta sostitutiva','− '+eur2(C.imposta),nIt(C.termini.fisco.imposta,2)+'% dell\'imponibile'],['Commercialista','− '+eur2(C.comm)],['Imprevisti','− '+eur2(C.impr)],['Netto',eur2(C.utile),'Trattieni il '+nIt(C.daParte*100/C.fatturato)+'% di ogni fattura',1],['Contanti ed extra ricevuti','+ '+eur2(C.contanti+C.provvCash)],['Disponibilità',eur2(C.disponibile),'Mance escluse',1]].filter(r=>!/ 0,00/.test(r[1])))+
      tab('Da versare nel '+(y+1),[['Saldo del '+y,eur2(C.tasse)],['Acconto del '+(y+1),eur2(C.acconto),nIt(C.termini.fisco.acconto,0)+'% del saldo'],['Totale imposte e contributi',eur2(C.versare),'',1],['Con gli altri costi',eur2(C.fabbisogno)]]):'');
}

/* ================= scegliere l'anno, aggiungere ================= */
function anniSheet(){foglio('Stagione',f=>{const l=STAGIONE.anni(DB,TODAY());f.el.innerHTML='<div class="man"></div><div class="shh"><h2>Stagione</h2>'+chiudiX+'</div><div class="g" style="margin-top:16px">'+l.map(a=>{const c=contiL(a);return '<button type="button" class="r" data-a="'+a+'"><span class="t"><b>'+a+'</b><small>'+(c.lista.length?c.uscite+' uscite, '+c.sunset+' sunset':a===annoBase()?'In arrivo':'Vuota')+'</small></span>'+(a===annoL()?fatIco():'')+'</button>';}).join('')+'</div><div class="g" style="margin-top:14px">'+riga({ic:gi('file-text',SABBIA),t:'Termini del '+annoL(),s:'Contratto, compensi e tasse',href:'#/lavoro/termini',attr:'data-chiudi'})+'</div>';
  f.qq('[data-a]').forEach(b=>b.onclick=()=>{lavAnno=+b.dataset.a;lavMese=null;f.chiudi();render(true);});});}
function aggiungiSheet(tab){
  if(tab!=='soldi')return uscitaSheet(null);
  foglio('Aggiungi',f=>{f.el.innerHTML='<div class="man"></div><div class="shh"><h2>Aggiungi</h2>'+chiudiX+'</div><div class="g" style="margin-top:16px">'+[['sailboat','Uscita',()=>uscitaSheet(null)],['receipt-euro','Fattura',()=>fatturaSheet(null)],['percent','Provvigione',()=>provvSheet(null)],['hand-coins','Pagamento di extra e sunset',incassiSheet],['calendar-clock','Scadenza',()=>vocelavoro('scadenze')],['list-checks','Scadenze del forfettario',scadenzeTipiche]].map(([i,n],k)=>riga({ic:gi(i,SABBIA),t:n,attr:'data-k="'+k+'"'})).join('')+'</div>';
    const A=[()=>uscitaSheet(null),()=>fatturaSheet(null),()=>provvSheet(null),incassiSheet,()=>vocelavoro('scadenze'),scadenzeTipiche];f.qq('[data-k]').forEach(b=>b.onclick=()=>{f.chiudi();A[+b.dataset.k]();});});
}
/* siamo nei mesi di lavoro del contratto? */
const inStagione=t=>{const m=Object.entries(STAGIONE.termini(DB,+t.slice(0,4)).contratto.mesi||{}).filter(x=>+x[1]).map(x=>x[0]).sort();return m.length>0&&t.slice(5,7)>=m[0]&&t.slice(5,7)<=m[m.length-1];};
