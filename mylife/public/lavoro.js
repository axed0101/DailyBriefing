/* MyLife · Lavoro: la stagione in barca. Quattro pagine: Oggi, Uscite, Soldi, Numeri, sempre dell'anno scelto in alto.
   I conti stanno in stagione.js; ogni uscita, fattura e provvigione è un documento dell'archivio sul sito. */
'use strict';
const L_COL={daily:'#5CC0E6',sunset:'#FFB067',multi:'#B7A2FF',libero:'#4CC58C',altro:'#8FA3B5'},L_ICO={daily:'sailboat',sunset:'sunset',multi:'calendar-range',libero:'coffee',altro:'wrench'},L_NOME={daily:'Daily',sunset:'Sunset',multi:'Più giorni',libero:'Giorno libero',altro:'Altro lavoro'};
const FORMULE=[['','Non detto'],['esclusiva','Esclusiva'],['condivisa','Condivisa'],['trasferimento','Trasferimento']];
const M3=m=>maiusc(MESI[+m-1].slice(0,3)),eurP=n=>Math.abs(n%1)>.004?eur2(n):eur(n);
let lavDa='lavoro',lavAnno=null,lavMese=null,lavFiltro='',lavCerca='',lavMisura='uscite';
const annoBase=()=>STAGIONE.corrente(TODAY()),annoL=()=>lavAnno||annoBase();
const contiL=y=>STAGIONE.conti(DB,y||annoL());
const oreL=h=>{const m=Math.round(h*60);return Math.floor(m/60)+(m%60?':'+pad(m%60):'')+' h';};
const nomiU=u=>(u.clienti||[]).map(c=>c.n).filter(Boolean).join(', ');
const titoloU=u=>u.cliente||nomiU(u)||(u.tipo==='uscita'?L_NOME[STAGIONE.genere(u)]:L_NOME[u.tipo]);
const etiU=u=>{const g=STAGIONE.genere(u),n=+u.sunset||0;return g==='multi'?u.giorni+' giorni'+(n?' · '+n+' sunset':''):g==='daily'?'Daily'+(n?' + sunset':''):L_NOME[g];};
/* salva un'uscita e, se riguarda oggi, aggiorna anche i promemoria */
function salvaU(id,u){DB.put('uscite',id,u);}
const vaiU=id=>{location.hash='#/lavoro/uscita/'+id;};
/* un tocco e l'uscita esiste; tutto il resto si aggiunge nella sua pagina, quando si vuole */
function creaU(k,data,altro){
  const id=uid(),d=data||TODAY(),u=Object.assign({data:d,tipo:k==='libero'||k==='altro'?k:'uscita',giorni:k==='multi'?2:k==='daily'?1:0,sunset:k==='sunset'?1:0},altro);
  salvaU(id,u);if(+d.slice(0,4)!==annoL()){lavAnno=+d.slice(0,4);lavMese=null;}
  if(k==='libero')render(true);else vaiU(id);
  setTimeout(()=>toast(k==='libero'?'Giorno libero segnato':'Aggiunta alla stagione '+d.slice(0,4),()=>{DB.del('uscite',id);if(k!=='libero')location.hash='#/lavoro';render(true);}),60);
}
/* aggiungere: di che giorno, e che cosa */
function nuovaSheet(data){
  const y=annoL(),t=TODAY();foglio('Nuova giornata',f=>{const d=data||(+t.slice(0,4)===y?t:y+'-05-01');
    f.el.innerHTML='<div class="man"></div><div class="shh"><h2>Che giornata è stata?</h2>'+chiudiX+'</div><div class="g" style="margin-top:16px"><label class="r"><span class="t"><b>Giorno</b><small>Per più giorni, il primo</small></span><input type="date" class="ora" id="nu_d" value="'+d+'"></label></div><div class="scelte sc5">'+['daily','sunset','multi','libero','altro'].map(k=>'<button type="button" data-k="'+k+'" style="--c:'+L_COL[k]+'">'+ico(L_ICO[k],22)+'<span>'+corto(k)+'</span></button>').join('')+'</div><p class="hint">Si aggiunge subito. Clienti, mance e orari li metti nella pagina dell\'uscita.</p>';
    f.qq('[data-k]').forEach(b=>b.onclick=()=>{const v=f.q('#nu_d').value;if(!v){toast('Scegli il giorno');return;}f.chiudi();creaU(b.dataset.k,v);});});
}
const corto=k=>L_NOME[k].replace('Giorno libero','Libero').replace('Altro lavoro','Altro');

function vLavoro(){
  const tab=arg(1);
  if(tab==='logbook'){location.replace('#/studio/logbook');return;}
  if(tab==='provvigioni')return vProvvigioni();
  if(tab==='termini')return vTermini();
  if(tab==='uscita')return vUscita();
  if(tab==='mance')return vMance();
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
  lavDa='lavoro'+(arg(1)==='uscite'?'/uscite':arg(1)==='mance'?'/mance':'');on('[data-u]',b=>vaiU(b.dataset.u));on('[data-g]',b=>giornoSheet(b.dataset.g));on('[data-nuova]',b=>creaU(b.dataset.nuova));on('[data-man]',b=>manciaSheet(b.dataset.man));
  on('[data-f]',b=>fatturaSheet(b.dataset.f||null,b.dataset.m));on('[data-p]',b=>provvSheet(b.dataset.p||null));
  on('[data-mese]',b=>{lavMese=b.dataset.mese;if(arg(1)!=='uscite')location.hash='#/lavoro/uscite';else render(true);});
  on('[data-fil]',b=>{lavFiltro=lavFiltro===b.dataset.fil?'':b.dataset.fil;render(true);});
  on('[data-va]',b=>{const [a,x]=b.dataset.va.split(':');if(a==='uscite'){lavMese='tutti';lavFiltro=x||'';}if(a==='numeri')lavMisura=x;if(a==='mance')lavDa='lavoro';location.hash='#/lavoro/'+a;});
  on('[data-mis]',b=>{lavMisura=b.dataset.mis;render(true);});
  on('[data-fai]',b=>({parti:partiOra,rientra:rientraOra,sunset:()=>{const [id,u]=diOggi();salvaU(id,Object.assign({},u,{sunset:(+u.sunset||0)+1}));render(true);toast('Sunset aggiunto',()=>{salvaU(id,u);render(true);});},libero:()=>creaU('libero'),incassi:incassiSheet,limite:limiteSheet,premio:premioSheet,parte:()=>accantonaSheet()})[b.dataset.fai]());
  on('[data-sf]',b=>{const id=b.dataset.sf,s=DB.get('scadenze',id);DB.put('scadenze',id,Object.assign({},s,{fatto:!s.fatto}));render(true);toast(s.titolo+(s.fatto?': da fare':': fatta'),()=>{DB.put('scadenze',id,s);render(true);});});
  on('[data-sc]',b=>vocelavoro('scadenze',b.dataset.sc));
  const c=$('#la_c');if(c)c.oninput=()=>{lavCerca=c.value;const l=$('#la_l');l.innerHTML=listaUscite(annoL());legaLavoro();};
}

/* ================= Oggi: la giornata e la stagione in un colpo d'occhio ================= */
/* l'uscita di oggi, anche se è il terzo giorno di una da cinque */
function diOggi(){const t=TODAY();return Object.entries(DB.all('uscite')).filter(([,u])=>u.data<=t&&u.data>=addDays(t,-40)&&t<=(u.tipo==='uscita'?STAGIONE.fine(u):u.data)).sort((a,b)=>(a[1].tipo==='uscita'?0:1)-(b[1].tipo==='uscita'?0:1)||b[1].data.localeCompare(a[1].data))[0]||null;}
function rientroMancante(u){return u.tipo==='uscita'&&u.partenza&&!u.rientro&&(+u.giorni||0)<=1;}
function partiOra(){const id=uid();salvaU(id,{data:TODAY(),tipo:'uscita',giorni:adessoHM()>='17:00'?0:1,sunset:adessoHM()>='17:00'?1:0,partenza:adessoHM()});render(true);toast('Buon vento!',()=>{DB.del('uscite',id);render(true);});}
function rientraOra(){const [id,u]=diOggi();salvaU(id,Object.assign({},u,{rientro:adessoHM()}));vaiU(id);setTimeout(()=>toast('Bentornato!'),80);}
function cartaOggi(){
  const t=TODAY(),x=diOggi(),grande=(ic,su,h,p,dx)=>'<div class="su">'+ico(ic,18)+'<span>'+su+'</span></div><div class="ce" style="cursor:default"><span><h2>'+h+'</h2>'+(p?'<p>'+p+'</p>':'')+'</span>'+(dx||'')+'</div>';
  if(!x)return '<section class="hero" style="'+tinta('#5CC0E6')+'">'+grande('sailboat',esc(fmtLong(t)),'Com\'è andata oggi?','Un tocco e finisce nell\'archivio')+
    '<div class="scelte">'+['daily','sunset','multi','altro'].map(k=>'<button type="button" data-nuova="'+k+'" style="--c:'+L_COL[k]+'">'+ico(L_ICO[k],24)+'<span>'+L_NOME[k]+'</span></button>').join('')+'</div>'+
    '<div class="two" style="margin-top:10px"><button type="button" class="btn sec" data-fai="libero">Giorno libero</button><button type="button" class="btn" data-fai="parti">Parto adesso</button></div></section>';
  const [id,u]=x,g=STAGIONE.genere(u),n=Math.round((dateOf(t)-dateOf(u.data))/864e5)+1;
  if(rientroMancante(u)&&u.data===t)return '<section class="hero" style="'+tinta(L_COL.daily)+'">'+grande('navigation','In mare dalle '+u.partenza,'<span data-mare="'+u.partenza+'">'+tempoMare(u.partenza)+'</span>',esc(u.cliente||nomiU(u)||'Tocca Dettagli per dire con chi sei'))+'<div class="two"><button type="button" class="btn sec" data-u="'+id+'">Dettagli</button><button type="button" class="btn" data-fai="rientra">Sono rientrato</button></div></section>';
  const mt=STAGIONE.totMance(u),sub=[u.tipo==='uscita'&&g==='multi'?'Giorno '+n+' di '+u.giorni:u.tipo==='uscita'?etiU(u):'',u.partenza&&u.rientro?u.partenza+' – '+u.rientro:'',mt?eurP(mt)+' di mance':''].filter(Boolean).join(' · ');
  return '<section class="hero'+(u.tipo==='libero'?' finita':'')+'" style="'+tinta(u.tipo==='libero'?'verde':L_COL[g])+'"><div class="su">'+ico(L_ICO[g],18)+'<span>Oggi</span></div><button type="button" class="ce" data-u="'+id+'"><span><h2>'+esc(titoloU(u))+'</h2>'+(sub?'<p>'+sub+'</p>':'')+'</span>'+ico('chevron-right',20)+'</button>'+(u.tipo==='uscita'?'<div class="two"><button type="button" class="btn sec" data-man="'+id+'">Mancia</button>'+(g==='multi'||!u.sunset?'<button type="button" class="btn" data-fai="sunset">Con sunset</button>':'<button type="button" class="btn" data-nuova="daily">Altra uscita</button>')+'</div>':'<button type="button" class="btn sec" data-nuova="daily">Alla fine ho fatto un\'uscita</button>')+'</section>';
}
const tempoMare=p=>{const n=new Date(),m=(n.getHours()*60+n.getMinutes()-(+p.slice(0,2)*60+ +p.slice(3))+1440)%1440;return m<60?m+' minuti':Math.floor(m/60)+' h '+pad(m%60);};
setInterval(()=>document.querySelectorAll('[data-mare]').forEach(e=>{e.textContent=tempoMare(e.dataset.mare);}),20000);
function lavOggi(y){
  const t=TODAY(),C=contiL(y),c=C.termini.contratto,viva=y===+t.slice(0,4),futura=y>+t.slice(0,4),P=contiL(y-1),vuota=!C.lista.length;
  /* a che punto era la stagione prima, alla stessa data */
  const K=STAGIONE.confronto(DB,y,t),prima=K&&K.viva?K.prima.uscite:null;
  const box=(k,va,n,s,ic)=>'<button type="button" class="lbox" data-va="'+va+'" style="--c:'+k+'">'+ico(ic,20)+'<b>'+n+'</b><span>'+s+'</span></button>';
  const ult=C.lista.filter(u=>u.tipo==='uscita').slice(-3).reverse();
  const daFare=lavDaFare(C,y);
  return (viva?cartaOggi():'')+
    '<button type="button" class="card lring" data-va="uscite:"><span class="lr">'+ringSvg(c.tutte?(P.uscite?Math.min(1,C.uscite/P.uscite):C.uscite?1:0):c.incluse?C.contate/c.incluse:C.uscite?1:0,104,10,C.extra?'var(--ok)':'var(--prog)')+'<span><b>'+C.uscite+'</b></span></span><span class="t"><b>'+(C.uscite===1?'Uscita':'Uscite')+' nel '+y+'</b><small>'+
      (c.tutte?'Tutte comprese nel fisso':c.incluse==null?'Imposta i termini del contratto per vedere quante ne mancano':C.extra?C.extra+' oltre le '+c.incluse+' del contratto':C.contate?'Ne mancano '+(c.incluse-C.contate)+' alle '+c.incluse+' del contratto':'Il contratto ne prevede '+c.incluse)+(prima!=null?'<br>'+(C.uscite===prima?'Come':Math.abs(C.uscite-prima)+(C.uscite>prima?' in più':' in meno')+' rispetto al')+' '+(y-1)+' a oggi':vuota&&P.uscite?'<br>Nel '+(y-1)+' sono state '+P.uscite:'')+'</small></span></button>'+
    '<div class="lgrid">'+box(L_COL.sunset,'uscite:sunset',C.sunset,'sunset','sunset')+box(L_COL.multi,'uscite:multi',C.multi,'da più giorni','calendar-range')+box('#F3B52F','numeri:ore',Math.round(C.ore),'ore in mare','clock')+box('#F28DB2','mance:',eur(C.mance),'di mance','hand-coins')+'</div>'+
    rigaBozza(C,y)+(viva?rigaPatti(C,y):'')+confrontoCarta(K,y)+
    (daFare?'<div class="lab">Da sistemare</div><div class="g">'+daFare+'</div>':'')+
    '<div class="lab">'+(vuota?'La stagione':'Giorno per giorno')+'</div>'+mappaStagione(C,y)+
    (ult.length?'<div class="lab">Ultime uscite<button type="button" data-va="uscite:">Tutte</button></div><div class="g">'+ult.map(rigaU).join('')+'</div>':'')+
    (vuota&&(viva||futura)?'<div class="lab">Prima di cominciare</div><div class="g">'+riga({ic:gi('file-text',SABBIA),t:'Termini del '+y,s:C.termini.daC&&C.termini.daC!==y?'Per ora quelli del '+C.termini.daC+': tocca per cambiarli':C.termini.daC?'Impostati':'Compensi, uscite incluse, tasse',href:'#/lavoro/termini'})+(C.fatturato?riga({ic:gi('wallet',SABBIA),t:'Previsione',s:C.premio?'Netto per te, premio compreso':'Compenso fisso, prima di extra e provvigioni',v:eur(C.premio?C.netto:C.fatturato),href:'#/lavoro/soldi'}):'')+'</div>':'');
}
/* i termini sono ancora una proposta */
const rigaBozza=(C,y)=>C.termini.contratto.bozza?'<div class="g" style="margin-top:14px">'+riga({ic:gi('hourglass',SABBIA),t:'Proposta non ancora confermata',s:'Tutti i conti del '+y+' seguono questi termini. Tocca per cambiarli o confermarli',href:'#/lavoro/termini'})+'</div>':'';
/* mentre la stagione è in corso: sunset della settimana e riposi */
function rigaPatti(C,y){
  const c=C.termini.contratto,t=TODAY(),p=STAGIONE.periodo(c,y),R=STAGIONE.riposi(C.lista,c,y,t);if(!p||t<p.da||t>p.a)return '';const n=STAGIONE.sunsetSett(C.lista,t),o=[];
  if(c.sunsetSett!=null)o.push('<div class="r bassa">'+gi('sunset',L_COL.sunset)+'<span class="t"><b>Sunset questa settimana</b><small>'+(n>c.sunsetSett?(n-c.sunsetSett)+' oltre quelli compresi':'Compresi fino a '+c.sunsetSett)+'</small></span><span class="v" style="color:var(--ink);font-weight:600">'+n+' di '+c.sunsetSett+'</span></div>');
  if(R)o.push('<div class="r bassa">'+gi('coffee',L_COL.libero)+'<span class="t"><b>Riposi</b><small>'+R.goduti+' goduti, '+R.finora+' maturati</small></span><span class="v" style="color:var(--ink);font-weight:600">'+(R.saldo>0?R.saldo+' da recuperare':R.saldo<0?-R.saldo+' in anticipo':'In pari')+'</span></div>');
  return o.length?'<div class="g" style="margin-top:10px">'+o.join('')+'</div>':'';
}
/* la stagione accanto a quella prima, alla stessa data */
const diffL=(a,b)=>{const d=Math.round(a-b);return d?'<span style="color:var('+(d>0?'--ok':'--sec')+')">'+(d>0?'+':'−')+nIt(Math.abs(d),0)+'</span>':'=';};
function confrontoCarta(K,y){
  if(!K)return '';const R=[['uscite','Uscite'],['sunset','Sunset'],['ore','Ore in mare'],['mance','Mance (€)'],['liberi','Giorni liberi']].filter(([k])=>K.ora[k]||K.prima[k]||K.tutto[k]),n=x=>nIt(x,0);
  return '<div class="lab">'+(K.viva?'Rispetto al '+(y-1)+', a oggi':'Rispetto al '+(y-1))+'<button type="button" data-va="numeri:uscite">Mese per mese</button></div><div class="card ltab"><table><thead><tr><th><span class="muted" style="font-weight:500">'+(K.viva?'Stessa data':'Stagione intera')+'</span></th><th>'+(y-1)+'</th><th>'+y+'</th>'+(K.futura?'':'<th>Diff.</th>')+(K.viva?'<th>Tutto '+(y-1)+'</th>':'')+'</tr></thead><tbody>'+
    R.map(([k,t])=>'<tr><th>'+t+'</th><td>'+n(K.prima[k])+'</td><td><b>'+(K.futura&&!K.ora[k]?'–':n(K.ora[k]))+'</b></td>'+(K.futura?'':'<td>'+diffL(K.ora[k],K.prima[k])+'</td>')+(K.viva?'<td style="color:var(--sec)">'+n(K.tutto[k])+'</td>':'')+'</tr>').join('')+'</tbody></table></div>';
}
/* fatture da emettere o da incassare, soldi da mettere da parte */
function lavDaFare(C,y){
  const t=TODAY(),o=[];
  C.righe.forEach(r=>{const k=y+'-'+r.m;if(!r.fatture.length&&r.prevista&&k<t.slice(0,7))o.push(riga({ic:gi('receipt-euro',SABBIA),t:'Fattura di '+MESI[+r.m-1],s:'Da emettere',v:eurP(r.prevista),attr:'data-f data-m="'+r.m+'"'}));
    r.fatture.filter(f=>f.incassata===false).forEach(f=>o.push(riga({ic:gi('clock',SABBIA),t:'Fattura di '+MESI[+r.m-1],s:f.senzaData?'Conferma le date di emissione e incasso':'Non risulta incassata'+(ritardo(f)?', da '+ritardo(f)+' giorni':''),v:eurP(+f.importo),attr:'data-f="'+f.id+'"'})));});
  const ct=C.termini.contratto;if(ct.premio&&!C.termini.premioAvuto&&!ct.bozza&&t>y+'-'+(ct.premioEntro||'12-31'))o.push(riga({ic:gi('trophy',SABBIA),t:'Premio di fine stagione',s:'Non risulta ricevuto',v:eurP(C.premio),attr:'data-fai="premio"'}));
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
  return '<button type="button" class="r" data-u="'+u.id+'"><span class="dd" style="--c:'+L_COL[g]+'"><b>'+d.getDate()+'</b><small>'+(g==='multi'?'– '+dateOf(f).getDate():GNOMI[d.getDay()].slice(0,3))+'</small></span><span class="t"><b>'+esc(titoloU(u))+'</b><small>'+esc([u.cliente||nomiU(u)||u.tipo!=='uscita'?(u.tipo==='uscita'?etiU(u):u.cliente&&!/^giorno libero/i.test(u.cliente)?L_NOME[g]:''):+u.sunset&&g!=='sunset'?'+ sunset':'',u.barca,u.partenza&&u.rientro?oreL(STAGIONE.ore(u)):''].filter(Boolean).join(' · '))+'</small></span>'+(STAGIONE.totMance(u)?'<span class="v">+'+eurP(STAGIONE.totMance(u))+'</span>':'')+'</button>';
}

/* ================= Uscite: calendario e registro ================= */
const FILTRI=[['daily','Daily'],['sunset','Sunset'],['multi','Più giorni'],['esclusiva','Esclusive'],['condivisa','Condivise'],['mancia','Con mancia'],['libero','Liberi'],['altro','Altro']];
const passa=(u,f)=>!f||(f==='sunset'?+u.sunset>0:f==='mancia'?STAGIONE.totMance(u)>0:['esclusiva','condivisa'].includes(f)?u.formula===f:STAGIONE.genere(u)===f);
function lavUscite(y){
  const C=contiL(y),mm=mesiStagione(C),t=TODAY();
  if(!lavMese||(lavMese!=='tutti'&&!mm.includes(lavMese)))lavMese=+t.slice(0,4)===y&&mm.includes(t.slice(5,7))?t.slice(5,7):C.lista.length?'tutti':mm[0];
  const n=m=>STAGIONE.somma(C.lista.filter(u=>u.data.slice(5,7)===m)).uscite;
  return '<div class="chips" role="tablist"><button type="button" data-mese="tutti" class="'+(lavMese==='tutti'?'on':'')+'">Tutta<small>'+C.uscite+'</small></button>'+mm.map(m=>'<button type="button" data-mese="'+m+'" class="'+(m===lavMese?'on':'')+'">'+M3(m)+'<small>'+(n(m)||'–')+'</small></button>').join('')+'</div>'+
    (lavMese==='tutti'?'<input class="t" id="la_c" type="search" placeholder="Cerca cliente, barca o nota" value="'+esc(lavCerca)+'" aria-label="Cerca nel registro">':calMese(C,y,lavMese))+
    '<div class="chips fil">'+FILTRI.filter(([k])=>k===lavFiltro||C.lista.some(u=>(lavMese==='tutti'||u.data.slice(5,7)===lavMese)&&passa(u,k))).map(([k,s])=>'<button type="button" data-fil="'+k+'" class="'+(k===lavFiltro?'on':'')+'" aria-pressed="'+(k===lavFiltro)+'">'+s+'</button>').join('')+'</div><div id="la_l">'+listaUscite(y)+'</div>';
}
function listaUscite(y){
  const q=lavMese==='tutti'?piattoL(lavCerca):'',l=contiL(y).lista.filter(u=>(lavMese==='tutti'||u.data.slice(5,7)===lavMese)&&passa(u,lavFiltro)&&(!q||piattoL([u.cliente,nomiU(u),u.barca,u.nota,u.formula].concat(STAGIONE.mance(u).map(m=>m.da)).join(' ')).includes(q)));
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
  if(!l.length)return nuovaSheet(k);if(l.length===1)return vaiU(l[0].id);
  foglio('Giornata',f=>{f.el.innerHTML='<div class="man"></div><div class="shh"><h2>'+esc(fmtLong(k))+'</h2>'+chiudiX+'</div><div class="g" style="margin-top:16px">'+l.map(rigaU).join('')+'</div><button type="button" class="btn sec full" data-n style="margin-top:14px">Aggiungi un\'altra uscita</button>';
    f.qq('[data-u]').forEach(b=>b.onclick=()=>{f.chiudi();vaiU(b.dataset.u);});f.q('[data-n]').onclick=()=>{f.chiudi();nuovaSheet(k);};});
}

/* ================= l'uscita: una pagina con tutto ciò che la riguarda. Si salva da sola ================= */
const PARTE={daily:'Daily',sunset:'Sunset'};
/* a cosa si riferisce una mancia: la daily, il sunset o un giorno preciso di un'uscita lunga */
const diChe=(u,m)=>STAGIONE.genere(u)==='multi'?(m.giorno?maiusc(fmtShort(addDays(u.data,m.giorno-1))):u.giorni+' giorni')+(m.parte==='sunset'?', sunset':''):PARTE[m.parte]||(+u.sunset&&+u.giorni?'Daily + sunset':L_NOME[STAGIONE.genere(u)]);
function vUscita(){
  const id=arg(2),u=DB.get('uscite',id);if(!u){location.replace('#/lavoro/uscite');return;}
  const g=STAGIONE.genere(u),mare=u.tipo==='uscita',M=STAGIONE.mance(u),cl=u.clienti||[],P=STAGIONE.provvigioni(DB,+u.data.slice(0,4)).filter(p=>p.uscita===id),due=+u.sunset>0&&+u.giorni===1;
  const agg=(v,zitto)=>{const x=Object.assign({},DB.get('uscite',id),v);Object.keys(x).forEach(k=>{if(x[k]===undefined||x[k]===''||(Array.isArray(x[k])&&!x[k].length&&k!=='mance'))delete x[k];});salvaU(id,x);if(zitto)setTimeout(testa,350);else render(true);};
  const barche=[...new Set(Object.values(DB.all('uscite')).slice().sort((a,b)=>b.data.localeCompare(a.data)).map(x=>x.barca).filter(Boolean))].slice(0,6);
  const eroe=()=>{const x=DB.get('uscite',id),mt=STAGIONE.totMance(x),o=STAGIONE.ore(x);return '<div class="su">'+ico(L_ICO[g],18)+'<span>'+esc(g==='multi'?maiusc(fmtShort(x.data))+' – '+fmtShort(STAGIONE.fine(x)):fmtLong(x.data))+'</span></div><div class="ce" style="cursor:default;margin-bottom:0"><span><h2>'+esc(titoloU(x))+'</h2><p>'+esc([titoloU(x)===etiU(x)?'':etiU(x),x.formula&&(FORMULE.find(f=>f[0]===x.formula)||[])[1],x.barca,o?oreL(o):'',mt?eurP(mt)+' di mance':''].filter(Boolean).join(' · '))+'</p></span></div>';};
  const testa=()=>{const h=$('#us_h');if(h&&arg(2)===id&&DB.get('uscite',id))h.innerHTML=eroe();};
  const passo=(k,v,min,max,n)=>'<div class="r"><span class="t"><b>'+n+'</b></span><span class="lpas"><button type="button" class="ib" data-pm="'+k+':-1" aria-label="Meno"'+(v<=min?' disabled':'')+'>'+ico('minus',18)+'</button><b>'+v+'</b><button type="button" class="ib" data-pm="'+k+':1" aria-label="Più"'+(v>=max?' disabled':'')+'>'+ico('plus',18)+'</button></span></div>';
  const agr=(t,k)=>'<button type="button" class="r bassa agr" data-agr="'+k+'"><span class="gi">'+ico('plus',20)+'</span><span class="t"><b>'+t+'</b></span></button>';
  app.innerHTML=bar(mare?'Uscita':L_NOME[g],lavDa).replace(/<\/div>$/,'<button type="button" class="ib" id="us_x" aria-label="Elimina">'+ico('trash-2',19)+'</button></div>')+
    '<section class="hero" id="us_h" style="'+tinta(g==='libero'?'verde':L_COL[g])+'">'+eroe()+'</section>'+
    '<div class="scelte sc5" style="margin-top:12px">'+['daily','sunset','multi','libero','altro'].map(k=>'<button type="button" data-k="'+k+'" class="'+(k===g?'on':'')+'" aria-pressed="'+(k===g)+'" style="--c:'+L_COL[k]+'">'+ico(L_ICO[k],22)+'<span>'+corto(k)+'</span></button>').join('')+'</div>'+
    '<div class="lab">Quando</div><div class="g"><label class="r"><span class="t"><b>'+(g==='multi'?'Dal':'Giorno')+'</b></span><input type="date" class="ora" data-c="data" value="'+esc(u.data)+'"></label>'+
      (g==='multi'?passo('giorni',+u.giorni,2,30,'Giorni')+passo('sunset',+u.sunset||0,0,+u.giorni,'Sunset compresi'):'')+
      (g==='daily'?'<label class="r"><span class="t"><b>Anche il sunset</b></span><input type="checkbox" class="tg" id="us_s"'+(+u.sunset?' checked':'')+'></label>':'')+
      (g!=='multi'&&g!=='libero'?'<label class="r bassa"><span class="t"><b>Partenza</b></span><input type="time" class="ora" data-c="partenza" value="'+esc(u.partenza)+'"></label><label class="r bassa"><span class="t"><b>Rientro</b></span><input type="time" class="ora" data-c="rientro" value="'+esc(u.rientro)+'"></label>':'')+'</div>'+
      (g==='daily'&&!u.partenza&&!u.rientro?'<button type="button" class="testo" id="us_o">Orario solito, 9 – 17</button>':'')+
    (mare?'<div class="lab">Clienti</div><div class="g">'+cl.map(c=>{const da=M.filter(m=>m.da&&m.da===c.n).reduce((a,m)=>a+(+m.importo||0),0);return riga({ic:gi('users','#5CC0E6'),t:esc(c.n),s:due&&c.parte?PARTE[c.parte]:'',v:da?'+'+eurP(da):null,attr:'data-cl="'+c.id+'"'});}).join('')+agr(cl.length?'Aggiungi un altro cliente':'Aggiungi un cliente','cliente')+'</div>'+
      '<div class="chips" style="margin:10px -20px 0">'+FORMULE.slice(1).map(([k,n])=>'<button type="button" data-fo="'+k+'" class="'+(u.formula===k?'on':'')+'" aria-pressed="'+(u.formula===k)+'">'+n+'</button>').join('')+'</div>'+
      '<div class="lab">Mance'+(M.length?'<span>'+eurP(STAGIONE.totMance(u))+'</span>':'')+'</div><div class="g">'+M.map(m=>riga({ic:gi('hand-coins','#F28DB2'),t:m.da?esc(m.da):'Da chi?',s:esc(diChe(u,m)),v:'<span style="color:var(--ink);font-weight:600">'+eurP(+m.importo)+'</span>',attr:'data-ma="'+m.id+'"',dx:''})).join('')+agr('Aggiungi una mancia','mancia')+'</div>'+
      '<div class="lab">Provvigione</div><div class="g">'+P.map(p=>riga({ic:gi(p.modo==='cash'?'wallet':'receipt-euro',SABBIA),t:esc(p.cliente||'Vendita'),s:eur(p.prezzo)+(+p.costi?' − '+eur(p.costi)+' di costi':'')+(p.modo==='cash'?' · contanti':' · in fattura'),v:'<span style="color:var(--ink);font-weight:600">'+eurP(p.vale)+'</span>',attr:'data-p="'+p.id+'"',dx:''})).join('')+agr(P.length?'Aggiungi un\'altra vendita':'È un mio cliente','vendita')+'</div>'+
      '<label class="f" for="us_b">Barca</label><input class="t" id="us_b" data-c="barca" value="'+esc(u.barca)+'" placeholder="Nome della barca" autocomplete="off">'+(barche.length?'<div class="chips" style="margin:8px -20px 0">'+barche.map(b=>'<button type="button" data-ba="'+esc(b)+'" class="'+(b===u.barca?'on':'')+'">'+esc(b)+'</button>').join('')+'</div>':''):'')+
    '<label class="f" for="us_d">Descrizione</label><input class="t" id="us_d" data-c="cliente" value="'+esc(u.cliente)+'" placeholder="'+(mare?'Facoltativa: altrimenti uso i clienti':'Es. sistemazione barca')+'" autocomplete="off"><label class="f" for="us_n">Note</label><textarea class="t" id="us_n" data-c="nota" placeholder="Facoltative">'+esc(u.nota)+'</textarea>'+
    (mare?'<div class="g" style="margin-top:16px">'+riga({ic:gi('sailboat',NAV_COL),t:'Porta nel logbook',s:'Con date e ore già scritte',attr:'id="us_l"'})+'</div>':'')+'<p class="hint">Si salva da sola.</p>';
  const on=(s,fn)=>app.querySelectorAll(s).forEach(b=>b.onclick=()=>fn(b));
  /* i campi scritti si salvano senza ridisegnare, e il titolo si aggiorna un attimo dopo: un tocco su un pulsante subito dopo non va perso */
  app.querySelectorAll('[data-c]').forEach(i=>i.onchange=()=>{const k=i.dataset.c,v=i.value.trim();if(k==='data'&&!v)return;agg({[k]:v},true);if(k==='data'&&+v.slice(0,4)!==annoL()){lavAnno=+v.slice(0,4);lavMese=null;}});
  on('[data-k]',b=>{const k=b.dataset.k;if(k===g)return;agg(k==='libero'||k==='altro'?{tipo:k,giorni:0,sunset:0}:{tipo:'uscita',giorni:k==='multi'?2:k==='daily'?1:0,sunset:k==='sunset'?1:k==='daily'&&g==='sunset'?0:k==='multi'?0:Math.min(1,+u.sunset||0),partenza:k==='multi'?undefined:u.partenza,rientro:k==='multi'?undefined:u.rientro});});
  on('[data-pm]',b=>{const [k,d]=b.dataset.pm.split(':'),v=(+u[k]||0)+ +d,x={[k]:v};if(k==='giorni'&&+u.sunset>v)x.sunset=v;agg(x);});
  const s=$('#us_s');if(s)s.onchange=()=>agg({sunset:s.checked?1:0});const o=$('#us_o');if(o)o.onclick=()=>agg({partenza:'09:00',rientro:'17:00'});
  on('[data-fo]',b=>agg({formula:u.formula===b.dataset.fo?'':b.dataset.fo}));on('[data-ba]',b=>agg({barca:b.dataset.ba}));
  on('[data-cl]',b=>clienteSheet(id,b.dataset.cl));on('[data-ma]',b=>manciaSheet(id,b.dataset.ma));on('[data-p]',b=>provvSheet(b.dataset.p));
  on('[data-agr]',b=>({cliente:()=>clienteSheet(id),mancia:()=>manciaSheet(id),vendita:()=>provvSheet(null,{uscita:id,data:u.data,cliente:nomiU(u)||u.cliente||''})})[b.dataset.agr]());
  const l=$('#us_l');if(l)l.onclick=()=>navSheet(null,{inizio:u.data,fine:STAGIONE.fine(u),ore:STAGIONE.ore(u)?Math.round(STAGIONE.ore(u)*10)/10:'',nota:titoloU(u),passaggio:false});
  $('#us_x').onclick=()=>{const old=DB.get('uscite',id);DB.del('uscite',id);location.hash='#/'+lavDa;setTimeout(()=>toast('Eliminata',()=>{DB.put('uscite',id,old);render(true);}),60);};
}
const scriviU=(id,v)=>{const x=Object.assign({},DB.get('uscite',id),v);if('mance' in v)delete x.mancia;if(x.clienti&&!x.clienti.length)delete x.clienti;salvaU(id,x);render(true);};
const parteChips=(sel,tutto)=>'<div class="chips" style="padding:0;margin:10px 0 0">'+[['',tutto],['daily','Daily'],['sunset','Sunset']].map(([k,n])=>'<button type="button" data-pa="'+k+'" class="'+(k===(sel||'')?'on':'')+'">'+n+'</button>').join('')+'</div>';
function clienteSheet(id,cid){
  const u=DB.get('uscite',id),l=(u.clienti||[]).slice(),c=Object.assign({n:'',parte:''},l.find(x=>x.id===cid)),vecchio=c.n;
  foglio('Cliente',f=>{f.el.innerHTML='<div class="man"></div><div class="shh"><h2>'+(cid?'Cliente':'Nuovo cliente')+'</h2>'+chiudiX+'</div><label class="f" for="cl_n">Nome o gruppo</label><input class="t" id="cl_n" value="'+esc(c.n)+'" placeholder="Es. famiglia belga" autocomplete="off">'+(+u.sunset&&+u.giorni===1?'<div class="lab">Era con te per</div>'+parteChips(c.parte,'Tutto'):'')+
      '<button type="button" class="btn full" data-ok style="margin-top:18px">'+(cid?'Salva':'Aggiungi')+'</button>'+(cid?'<button type="button" class="testo" data-via style="color:var(--red)">Togli dall\'uscita</button>':'<button type="button" class="testo" data-poi>Aggiungi e segna la mancia</button>');
    f.qq('[data-pa]').forEach(b=>b.onclick=()=>{c.n=f.q('#cl_n').value;c.parte=b.dataset.pa;f.ridisegna();});
    const ok=()=>{c.n=f.q('#cl_n').value.trim();if(!c.n){toast('Scrivi un nome');return false;}if(!c.parte)delete c.parte;const v={clienti:cid?l.map(x=>x.id===cid?c:x):l.concat(Object.assign({},c,{id:uid()}))};
      if(cid&&vecchio!==c.n&&STAGIONE.mance(u).some(m=>m.da===vecchio))v.mance=STAGIONE.mance(u).map(m=>m.da===vecchio?Object.assign({},m,{da:c.n}):m);scriviU(id,v);f.chiudi();return true;};
    f.q('[data-ok]').onclick=ok;f.q('#cl_n').onkeydown=e=>{if(e.key==='Enter')ok();};const p=f.q('[data-poi]');if(p)p.onclick=()=>{if(ok())manciaSheet(id,null,c.n);};
    const d=f.q('[data-via]');if(d)d.onclick=()=>{scriviU(id,{clienti:l.filter(x=>x.id!==cid)});f.chiudi();};});
  if(!cid)setTimeout(()=>{const i=$('#cl_n');if(i)i.focus();},260);
}
function manciaSheet(id,mid,da){
  const u=DB.get('uscite',id),l=STAGIONE.mance(u).slice(),m=Object.assign({importo:'',da:da||((u.clienti||[]).length===1?u.clienti[0].n:''),parte:'',giorno:null},l.find(x=>x.id===mid)),multi=STAGIONE.genere(u)==='multi',due=+u.sunset>0&&+u.giorni===1;
  if(multi&&!mid){const n=Math.round((dateOf(TODAY())-dateOf(u.data))/864e5)+1;if(n>=1&&n<=u.giorni)m.giorno=n;}
  foglio('Mancia',f=>{const nomi=[...new Set((u.clienti||[]).map(c=>c.n).concat(l.map(x=>x.da)).filter(Boolean))];
    f.el.innerHTML='<div class="man"></div><div class="shh"><h2>'+(mid?'Mancia':'Nuova mancia')+'</h2>'+chiudiX+'</div><div class="lman"><input type="number" inputmode="decimal" step="any" min="0" id="ma_i" value="'+esc(m.importo)+'" placeholder="0" aria-label="Importo in euro"><span>€</span></div><div class="chips" style="padding:0;margin:0;justify-content:center;flex-wrap:wrap">'+[10,20,50,100].map(n=>'<button type="button" data-e="'+n+'">'+n+' €</button>').join('')+'</div>'+
      '<label class="f" for="ma_d">Da chi</label><input class="t" id="ma_d" value="'+esc(m.da)+'" placeholder="Nome o gruppo" autocomplete="off">'+(nomi.length?'<div class="chips" style="padding:0;margin:8px 0 0;flex-wrap:wrap">'+nomi.map(n=>'<button type="button" data-n="'+esc(n)+'" class="'+(n===m.da?'on':'')+'">'+esc(n)+'</button>').join('')+'</div>':'')+
      (due?'<div class="lab">Per</div>'+parteChips(m.parte,'Tutta la giornata'):'')+
      (multi?'<div class="lab">Quale giorno</div><div class="chips" style="padding:0;margin:0;flex-wrap:wrap"><button type="button" data-gg="" class="'+(m.giorno?'':'on')+'">Per tutta l\'uscita</button>'+Array.from({length:+u.giorni},(_,i)=>'<button type="button" data-gg="'+(i+1)+'" class="'+(m.giorno===i+1?'on':'')+'">'+esc(fmtShort(addDays(u.data,i)).replace(/ \S+$/,''))+'</button>').join('')+'</div>':'')+
      '<button type="button" class="btn full" data-ok style="margin-top:18px">'+(mid?'Salva':'Aggiungi')+'</button>'+(mid?'<button type="button" class="testo" data-via style="color:var(--red)">Elimina</button>':'');
    const leggi=()=>{m.importo=f.q('#ma_i').value;m.da=f.q('#ma_d').value.trim();},poi=fn=>()=>{leggi();fn();f.ridisegna();};
    f.qq('[data-e]').forEach(b=>b.onclick=poi(()=>{m.importo=(+m.importo||0)+ +b.dataset.e;}));f.qq('[data-n]').forEach(b=>b.onclick=poi(()=>{m.da=b.dataset.n;}));f.qq('[data-pa]').forEach(b=>b.onclick=poi(()=>{m.parte=b.dataset.pa;}));f.qq('[data-gg]').forEach(b=>b.onclick=poi(()=>{m.giorno=+b.dataset.gg||null;}));
    f.q('[data-ok]').onclick=()=>{leggi();const v=+m.importo;if(!(v>0)){toast('Scrivi quanto');return;}const x={id:mid||uid(),importo:v,da:m.da};if(m.parte&&due)x.parte=m.parte;if(m.giorno&&multi)x.giorno=m.giorno;
      const cl=u.clienti||[],nv={mance:mid?l.map(y=>y.id===mid?x:y):l.concat(x)};if(m.da&&!cl.some(c=>c.n===m.da))nv.clienti=cl.concat(Object.assign({id:uid(),n:m.da},x.parte?{parte:x.parte}:{}));scriviU(id,nv);f.chiudi();toast('Mancia di '+eurP(v)+(m.da?' da '+m.da:''),()=>{salvaU(id,u);render(true);});};
    const d=f.q('[data-via]');if(d)d.onclick=()=>{scriviU(id,{mance:l.filter(y=>y.id!==mid)});f.chiudi();toast('Mancia eliminata',()=>{salvaU(id,u);render(true);});};});
  setTimeout(()=>{const i=$('#ma_i');if(i&&!mid)i.focus();},260);
}
/* ---- tutte le mance della stagione: quanto, da chi, per cosa ---- */
function vMance(){
  const y=annoL(),C=contiL(y),l=C.lista.filter(u=>u.tipo==='uscita').flatMap(u=>STAGIONE.mance(u).map(m=>({u,m,v:+m.importo||0,chi:m.da||titoloU(u)}))).reverse(),tot=l.reduce((s,x)=>s+x.v,0);
  const per={};l.forEach(x=>{const g=STAGIONE.genere(x.u),k=g==='multi'?'multi':x.m.parte||(+x.u.sunset&&+x.u.giorni?'insieme':g);per[k]=(per[k]||0)+x.v;});const chi={};l.forEach(x=>{chi[x.chi]=(chi[x.chi]||0)+x.v;});const top=Object.entries(chi).sort((a,b)=>b[1]-a[1]).slice(0,5),mx=top.length?top[0][1]:1;
  app.innerHTML=bar('Mance '+y,lavDa==='lavoro/mance'?'lavoro/soldi':lavDa)+'<div class="gran"><div><b>'+eur(tot)+'</b><small>'+(l.length?l.length+(l.length===1?' mancia':' mance')+', in media '+eur(tot/l.length):'Ancora nessuna mancia')+'</small></div></div>'+
    (l.length?'<div class="lab">Per tipo di uscita</div><div class="g">'+[['daily','Daily',L_COL.daily,'sailboat'],['sunset','Sunset',L_COL.sunset,'sunset'],['insieme','Daily con sunset',L_COL.daily,'sailboat'],['multi','Più giorni',L_COL.multi,'calendar-range']].filter(x=>per[x[0]]).map(([k,n,c,i])=>'<div class="r bassa">'+gi(i,c)+'<span class="t"><b>'+n+'</b></span><span class="v" style="color:var(--ink);font-weight:600">'+eurP(per[k])+'</span></div>').join('')+'</div>'+
      '<div class="lab">Chi ha lasciato di più</div><div class="card">'+top.map(([n,v])=>'<div class="ltop"><span>'+esc(n)+'</span><b>'+eurP(v)+'</b><i><u style="width:'+v*100/mx+'%"></u></i></div>').join('')+'</div>'+
      '<div class="lab">Tutte</div><div class="g">'+l.map(x=>riga({ic:'<span class="dd" style="--c:'+L_COL[STAGIONE.genere(x.u)]+'"><b>'+dateOf(x.u.data).getDate()+'</b><small>'+M3(x.u.data.slice(5,7)).toLowerCase()+'</small></span>',t:esc(x.chi),s:esc(diChe(x.u,x.m)),v:'<span style="color:var(--ink);font-weight:600">'+eurP(x.v)+'</span>',attr:'data-u="'+x.u.id+'"',dx:''})).join('')+'</div>':vuoto('Le aggiungi nella pagina di ogni uscita, dicendo da chi arrivano.'));
  legaLavoro();
}

/* ================= Soldi ================= */
function lavSoldi(y){
  const C=contiL(y),c=C.termini.contratto,t=TODAY(),k=t.slice(0,7),inc=incassatoNel(y),lim=SETT().limite,p=lim?inc*100/lim:0,previsto=C.righe.some(r=>!r.fatture.length&&r.vale);
  const linea=(n,v,s,forte)=>'<div class="r bassa"><span class="t"><b'+(forte?'':' style="font-weight:500"')+'>'+n+'</b>'+(s?'<small>'+s+'</small>':'')+'</span><span class="v"'+(forte?' style="color:var(--ink);font-weight:700"':'')+'>'+v+'</span></div>';
  const sc=Object.entries(DB.all('scadenze')).filter(([,s])=>s.data).sort((a,b)=>a[1].data.localeCompare(b[1].data)),ap=sc.filter(([,s])=>!s.fatto);
  return '<div class="gran"><div><b>'+eur(C.netto)+'</b><small>Ti restano'+(previsto?', secondo le previsioni'+(C.premio||C.fuori?'':','):'')+(C.premio||C.fuori?': '+eur(C.utile)+' dai compensi di '+eur(C.fatturato)+(C.premio?', '+eur(C.premio)+' di premio':'')+(C.fuori?', '+eur(C.fuori)+' fuori stagione':''):' su '+eur(C.fatturato)+(previsto?' di compensi':' fatturati'))+'</small></div></div>'+rigaBozza(C,y)+
    (C.pronto?'<div class="quote" role="img" aria-label="Ripartizione del fatturato">'+[['var(--ok)',C.utile],['#5CC0E6',C.inps],['#B7A2FF',C.imposta],['#D9C3A0',C.comm+C.impr]].map(([q,v])=>v>0?'<i style="flex:'+v+';background:'+q+'"></i>':'').join('')+'</div><div class="leg"><span><i style="background:var(--ok)"></i>Netto</span><span><i style="background:#5CC0E6"></i>INPS</span><span><i style="background:#B7A2FF"></i>Imposta</span><span><i style="background:#D9C3A0"></i>Altri costi</span></div>':'<div class="g" style="margin-top:14px">'+riga({ic:gi('percent',SABBIA),t:'Imposta tasse e contratto',s:'Servono per calcolare quanto ti resta',href:'#/lavoro/termini'})+'</div>')+
    '<div class="lab">Fatture<button type="button" data-f>Aggiungi</button></div>'+(C.righe.length?'<div class="g">'+C.righe.map(r=>(r.fatture.length?r.fatture:[null]).map(f=>riga({ic:gi(f?(f.incassata===false?'clock':'check'):'receipt-euro',f?(f.incassata===false?SABBIA:'#4CC58C'):'#8FA3B5'),t:maiusc(MESI[+r.m-1]),s:f?(f.senzaData?'<span style="color:var(--scad)">Date da confermare</span>':f.incassata===false?(ritardo(f)?'<span style="color:var(--scad)">Non pagata da '+ritardo(f)+' giorni</span>':'<span style="color:var(--scad)">Da incassare</span>'):'Incassata'+(f.incasso?' '+dataLunga(f.incasso):''))+(f.numero?' · n. '+esc(f.numero):''):y+'-'+r.m<k?'<span style="color:var(--scad)">Da emettere</span>':'Prevista'+(r.provv?', con '+eurP(r.provv)+' di provvigioni':''),v:'<span style="color:var('+(f?'--ink':'--sec')+');font-weight:600">'+eurP(f?+f.importo:r.prevista)+'</span>',attr:f?'data-f="'+f.id+'"':'data-f data-m="'+r.m+'"',dx:''})).join('')).join('')+'</div>':vuoto('Nessuna fattura e nessun compenso previsto per il '+y+'.'))+
    '<div class="lab">Contratto<a href="#/lavoro/termini">Termini</a></div><div class="g">'+pattiSoldi(C,y,linea)+'</div>'+
    '<div class="lab">In più</div><div class="g">'+riga({ic:gi('percent',SABBIA),t:'Provvigioni',s:C.provv.length?C.provv.length+(C.provv.length===1?' vendita':' vendite')+', nette '+eurP(C.provvNetta):'Il '+num1(c.percento)+'% delle tue vendite'+(c.percentoBordo!=null?', il '+num1(c.percentoBordo)+'% a bordo':''),v:eurP(C.provvTot),href:'#/lavoro/provvigioni'})+riga({ic:gi('hand-coins',SABBIA),t:'Mance',s:C.conMancia?'Da '+C.conMancia+' uscite, in media '+eur(C.mance/C.conMancia):'Le segni nelle uscite',v:eurP(C.mance),href:'#/lavoro/mance'})+'</div>'+
    (C.pronto?'<div class="lab">Da mettere da parte</div><div class="card"><div class="hrow"><span class="muted">Accantonati '+eur(C.accantonato)+'</span><b>'+eur(C.daParte)+'</b></div><div class="meter" style="margin:10px 0 12px"><i style="width:'+(C.daParte?Math.min(100,C.accantonato*100/C.daParte):0)+'%'+(C.manca<1?';background:var(--ok)':'')+'"></i></div><button type="button" class="btn sec full" data-fai="parte">'+(C.manca>1?'Mancano '+eur(C.manca):'Tutto accantonato')+'</button></div>':'')+
    '<div class="lab">Limite del forfettario</div><button type="button" class="card" data-fai="limite" style="width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer"><div class="hrow"><span class="muted">Incassati nel '+y+'</span><b>'+eur(inc)+'</b></div><div class="meter" style="margin:10px 0 0"><i style="width:'+Math.min(100,p)+'%'+(p>=90?';background:var(--scad)':'')+'"></i></div><div class="limite" style="margin-top:9px"><span>'+Math.round(p)+'% di '+eur(lim)+'</span><span>'+(inc<=lim?'Restano '+eur(lim-inc):'Superato di '+eur(inc-lim))+'</span></div></button>'+
    '<div class="lab">Scadenze<button type="button" onclick="vocelavoro(\'scadenze\')">Aggiungi</button></div>'+(ap.length?'<div class="g">'+ap.map(([id,s])=>{const n=giorniA(s.data);return '<div class="r"><button type="button" class="corpo" data-sc="'+id+'">'+gi('calendar-clock',SABBIA)+'<span class="t"><b>'+esc(s.titolo)+'</b><small>'+dataLunga(s.data)+'</small></span><span class="v" style="'+(n<0?'color:var(--red);font-weight:600':n<=30?'color:var(--scad);font-weight:600':'')+'">'+traQuanto(s.data)+'</span></button><button type="button" class="sp" data-sf="'+id+'" aria-label="'+esc(s.titolo)+': segna come fatta"><span class="o"></span></button></div>';}).join('')+'</div>':vuoto('Nessuna scadenza in vista.'))+
    '<p class="hint">Le tasse sono una stima sulle fatture della stagione. I contanti restano segnati a parte: come dichiararli lo decide il commercialista.</p>';
}
/* che cosa prevede il contratto, voce per voce: compaiono solo quelle che ci sono */
function pattiSoldi(C,y,linea){
  const c=C.termini.contratto,R=STAGIONE.riposi(C.lista,c,y,TODAY()),A=C.termini.premioAvuto,f=c.fuori;
  return (c.tutte?linea('Uscite',C.contate,'Tutte comprese nel fisso'):c.incluse!=null?linea('Uscite extra',eurP(C.impExtra),C.extra+' × '+eurP(+c.extra)+(C.soloSunset?', contando '+C.soloSunset+(C.soloSunset===1?' giorno':' giorni')+' di solo sunset':'')):'')+
    linea(c.sunsetSett!=null?'Sunset oltre i '+c.sunsetSett+' a settimana':'Sunset',eurP(C.impSunset),C.sunsetPagati+' × '+eurP(+c.sunset))+
    (c.inFattura?'<div class="r bassa"><span class="t"><small>'+(c.tutte?'I sunset in più vanno':'Compresi')+' nell\'ultima fattura della stagione</small></span></div>':'')+
    (c.premio||A?riga({ic:'',t:'Premio di fine stagione',s:A?'Ricevuto'+(A.data?' '+dataLunga(A.data):''):'Netto, '+(c.premioEntro?'entro il '+dataLunga(y+'-'+c.premioEntro):'a fine stagione'),v:eurP(C.premio),attr:'data-fai="premio"'}):'')+
    (R?linea('Riposi',R.goduti+' di '+R.tot,R.finita?(R.saldo>0?R.saldo+' non goduti: '+eurP(R.saldo*c.riposo)+' lordi, da aggiungere a una fattura':'Tutti goduti'):R.finora?R.finora+' maturati finora'+(R.saldo>0?', '+R.saldo+' da recuperare':''):'Uno a settimana. Quelli non goduti valgono '+eurP(+c.riposo)+' lordi'):'')+
    (f?linea('Fuori stagione',eurP(C.fuori),C.fuoriN?C.fuoriN+(C.fuoriN===1?' giornata, netta':' giornate, netti'):'Daily '+eurP(+f.daily)+', sunset '+eurP(+f.sunset)+', insieme '+eurP(+f.insieme)):'')+
    (C.dovuto||!c.inFattura?riga({ic:'',t:C.contanti?'Già ricevuti':'Segna quanto ricevi',s:C.resta>0.5?'<span style="color:var(--scad)">Ne restano '+eurP(C.resta)+'</span>':C.dovuto?'Saldato':'',v:eurP(C.contanti),attr:'data-fai="incassi"'}):'');
}
/* il premio: quando arriva davvero, e quanto */
function premioSheet(){
  const y=annoL(),T=STAGIONE.termini(DB,y),c=T.contratto,A=T.premioAvuto,t=TODAY(),salva=v=>{const x=Object.assign({},DB.get('stagioni',String(y)));if(v)x.premioAvuto=v;else delete x.premioAvuto;DB.put('stagioni',String(y),x);render(true);};
  foglio('Premio',f=>{f.el.innerHTML='<div class="man"></div><div class="shh"><div><h2>Premio di fine stagione</h2><p class="muted">'+(A?'Ricevuto':'Previsto '+eurP(+c.premio||0)+' netti')+'</p></div>'+chiudiX+'</div><div class="two"><div><label class="f" for="pr_i">Importo (€)</label><input class="t" id="pr_i" type="number" inputmode="decimal" step="any" min="0" value="'+esc(A?A.importo:c.premio)+'"></div><div><label class="f" for="pr_d">Ricevuto il</label><input class="t" id="pr_d" type="date" value="'+esc(A&&A.data||(+t.slice(0,4)===y?t:y+'-'+(c.premioEntro||'10-10')))+'"></div></div><button type="button" class="btn full" data-ok style="margin-top:18px">'+(A?'Salva':'L\'ho ricevuto')+'</button>'+(A?'<button type="button" class="testo" data-via style="color:var(--red)">Non l\'ho ancora ricevuto</button>':'');
    f.q('[data-ok]').onclick=()=>{const i=+f.q('#pr_i').value;if(!(i>0)){toast('Scrivi l\'importo');return;}salva({importo:i,data:f.q('#pr_d').value});f.chiudi();};const d=f.q('[data-via]');if(d)d.onclick=()=>{salva(null);f.chiudi();};});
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
  const y=annoL();foglio('Pagamenti',f=>{const C=contiL(y),l=C.termini.incassi;
    const salva=n=>{DB.put('stagioni',String(y),Object.assign({},DB.get('stagioni',String(y)),{incassi:n}));f.ridisegna();render(true);};
    f.el.innerHTML='<div class="man"></div><div class="shh"><div><h2>'+(C.termini.contratto.fuori?'Fuori fattura':'Extra e sunset')+'</h2><p class="muted">Maturati '+eurP(C.dovuto)+', '+(C.resta>0.5?'restano '+eurP(C.resta):'saldati')+'</p></div>'+chiudiX+'</div>'+(l.length?'<div class="g" style="margin-top:16px">'+l.map((x,i)=>'<div class="r"><span class="t"><b>'+eurP(+x.importo)+'</b><small>'+esc([dataLunga(x.data),x.nota].filter(Boolean).join(' · '))+'</small></span><button type="button" class="sp" data-x="'+i+'" aria-label="Elimina">'+ico('trash-2',18)+'</button></div>').join('')+'</div>':'')+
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
    (l.length?'<div class="g" style="margin-top:16px">'+l.map(p=>riga({ic:gi(p.modo==='cash'?'wallet':'receipt-euro',SABBIA),t:esc(p.cliente||'Vendita'),s:dataLunga(p.data)+(p.genere==='bordo'?' · a bordo':'')+' · '+eur(p.prezzo)+(+p.costi?' − '+eur(p.costi)+' di costi':'')+(p.modo==='cash'?' · contanti':''),v:'<span style="color:var(--ink);font-weight:600">'+eurP(p.vale)+'</span>',attr:'data-p="'+p.id+'"',dx:''})).join('')+'</div>':vuoto('Quando vendi un\'uscita a un tuo cliente aggiungila con +: la provvigione si calcola da sola.'))+
    '<p class="hint">Il '+num1(C.termini.contratto.percento)+'% del prezzo, tolti i costi'+(C.termini.contratto.percentoBordo!=null?'; il '+num1(C.termini.contratto.percentoBordo)+'% su cibo e bevande a bordo':'')+'. Quelle in fattura si aggiungono alla fattura del mese. La percentuale si cambia nei termini.</p>';
  legaLavoro();
}
function provvSheet(id,pre){
  const y=annoL(),x=id?Object.assign({},DB.get('provvigioni',id)):{data:+TODAY().slice(0,4)===y?TODAY():y+'-07-01',cliente:'',prezzo:'',costi:'',dettaglio:'',modo:'fattura'};if(!id)Object.assign(x,pre);
  foglio('Provvigione',f=>{const ct=()=>STAGIONE.termini(DB,+x.data.slice(0,4)).contratto,calc=()=>STAGIONE.provv(x,STAGIONE.percDi(x,ct())),p=calc(),c=(k,n,t,ph)=>'<div><label class="f" for="p_'+k+'">'+n+'</label><input class="t" id="p_'+k+'" data-c="'+k+'" type="'+t+'"'+(t==='number'?' inputmode="decimal" step="any" min="0"':'')+' value="'+esc(x[k])+'" placeholder="'+(ph||'')+'"></div>';
    f.el.innerHTML='<div class="man"></div><div class="shh"><div><h2>'+(id?'Provvigione':'Nuova vendita')+'</h2><p class="muted" id="p_t">'+eurP(p.vale)+' per te</p></div>'+chiudiX+'</div>'+(ct().percentoBordo!=null||x.genere?'<div class="seg" style="margin:16px 0 0">'+[['','Uscita, '+num1(ct().percento)+'%'],['bordo','A bordo, '+num1(ct().percentoBordo)+'%']].map(([k,n])=>'<button type="button" data-ge="'+k+'" class="'+((x.genere||'')===k?'on':'')+'">'+n+'</button>').join('')+'</div>':'')+c('cliente','Cliente','text')+'<div class="two">'+c('prezzo','Prezzo (€)','number')+c('costi','Costi da scalare (€)','number','0')+'</div>'+c('dettaglio','Quali costi','text','Es. skipper 290, hostess 150')+'<div class="two">'+c('data','Data uscita','date')+c('effettiva','Provvigione diversa (€)','number',num1(p.calcolata))+'</div>'+
      '<div class="lab">Come te la pagano</div><div class="seg" style="margin:0">'+[['fattura','In fattura'],['cash','Contanti']].map(([k,n])=>'<button type="button" data-mo="'+k+'" class="'+(x.modo===k?'on':'')+'">'+n+'</button>').join('')+'</div><button type="button" class="btn full" data-ok style="margin-top:18px">'+(id?'Salva':'Aggiungi')+'</button>'+(id?'<button type="button" class="testo" data-via style="color:var(--red)">Elimina</button>':'');
    const leggi=()=>f.qq('[data-c]').forEach(i=>{const k=i.dataset.c,v=i.value.trim();if(['prezzo','costi'].includes(k))x[k]=+v||0;else if(k==='effettiva'){if(v==='')delete x.effettiva;else x.effettiva=+v;}else x[k]=v;});
    f.qq('[data-c]').forEach(i=>i.oninput=()=>{leggi();if(x.data)f.q('#p_t').textContent=eurP(calc().vale)+' per te';});
    f.qq('[data-ge]').forEach(b=>b.onclick=()=>{leggi();if(b.dataset.ge)x.genere=b.dataset.ge;else delete x.genere;f.ridisegna();});
    f.qq('[data-mo]').forEach(b=>b.onclick=()=>{leggi();x.modo=b.dataset.mo;f.ridisegna();});
    f.q('[data-ok]').onclick=()=>{leggi();if(!x.data||(!x.prezzo&&x.effettiva==null)){toast('Servono data e prezzo');return;}DB.put('provvigioni',id||uid(),x);f.chiudi();render(true);};
    const d=f.q('[data-via]');if(d)d.onclick=()=>{const old=DB.get('provvigioni',id);DB.del('provvigioni',id);f.chiudi();render(true);toast('Eliminata',()=>{DB.put('provvigioni',id,old);render(true);});};});
}

/* ---- termini della stagione: contratto e tasse ---- */
function vTermini(){
  const y=annoL(),T=STAGIONE.termini(DB,y),c=T.contratto,s=T.fisco,mesi=[...new Set(['04','05','06','07','08','09','10'].concat(Object.keys(c.mesi||{})))].sort();
  const n=(g,k,t,sub,u,v)=>'<label class="r"><span class="t"><b>'+t+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span><input class="num2" style="width:88px" type="number" inputmode="decimal" step="any" min="0" data-t="'+g+'.'+k+'" value="'+(v==null?'':v)+'" aria-label="'+t+'"><span class="v">'+u+'</span></label>';
  const tg=(k,t,sub,v)=>'<label class="r"><span class="t"><b>'+t+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span><input type="checkbox" class="tg" data-tg="'+k+'"'+(v?' checked':'')+'></label>',F=c.fuori||{};
  app.innerHTML=bar('Termini '+y,'lavoro')+(T.daC&&T.daC!==y||T.daF&&T.daF!==y?'<div class="card">'+(T.daC===y?'Tasse e costi sono ancora quelli':'Per ora valgono quelli')+' del '+(T.daC===y?T.daF:T.daC||T.daF)+'. Se cambi qualcosa vale solo dal '+y+'.</div>':'')+
    '<div class="g"'+(T.daC===y&&T.daF===y?'':' style="margin-top:12px"')+'>'+tg('bozza','È ancora una proposta','Spegni quando il contratto è confermato',c.bozza)+'</div>'+
    '<div class="lab">Uscite e sunset</div><div class="g">'+tg('tutte','Il fisso comprende tutte le uscite','Si contano comunque, per il confronto',c.tutte)+(c.tutte?'':n('contratto','incluse','Uscite incluse','Oltre queste sono extra','',c.incluse)+n('contratto','extra','Ogni uscita extra','','€',c.extra)+tg('soloSunset','Conta anche il solo sunset','Un giorno di solo sunset vale come uscita',c.soloSunset!==false))+
      n('contratto','sunsetSett','Sunset compresi a settimana','Vuoto: si paga ogni sunset','',c.sunsetSett)+n('contratto','sunset',c.sunsetSett!=null?'Ogni sunset in più':'Ogni sunset','','€',c.sunset)+tg('inFattura',c.tutte?'Sunset in più in fattura':'Extra e sunset in fattura','Si aggiungono all\'ultima della stagione',c.inFattura)+'</div>'+
    '<div class="lab">Premio e riposi</div><div class="g">'+n('contratto','premio','Premio di fine stagione','Netto','€',c.premio)+'<label class="r"><span class="t"><b>Premio entro il</b></span><input type="date" class="ora" id="te_p" value="'+(c.premioEntro?y+'-'+c.premioEntro:'')+'"></label>'+n('contratto','riposo','Riposo non goduto','Uno a settimana, lordi l\'uno','€',c.riposo)+'</div>'+
    '<div class="lab">Nei mesi senza fisso</div><div class="g">'+n('fuori','daily','Daily','Netti','€',F.daily)+n('fuori','sunset','Sunset','Netti','€',F.sunset)+n('fuori','insieme','Daily e sunset','Netti, nello stesso giorno','€',F.insieme)+'</div>'+
    '<div class="lab">Provvigioni</div><div class="g">'+n('contratto','percento','Clienti tuoi','Sul prezzo, tolti i costi','%',c.percento)+n('contratto','percentoBordo','Vendite a bordo','Cibo e bevande','%',c.percentoBordo)+'</div>'+
    '<div class="lab">Compenso fisso<span>'+eur(Object.values(c.mesi||{}).reduce((a,b)=>a+(+b||0),0))+'</span></div><div class="g">'+mesi.map(m=>n('mesi',m,maiusc(MESI[+m-1]),'','€',(c.mesi||{})[m]||null)).join('')+'</div>'+
    '<div class="lab">Tasse e costi</div><div class="g">'+n('fisco','coeff','Coefficiente di redditività','Dipende dal codice ATECO','%',s.coeff)+n('fisco','inps','Gestione separata INPS','','%',s.inps)+n('fisco','imposta','Imposta sostitutiva','15%, oppure 5% nei primi cinque anni','%',s.imposta)+n('fisco','commercialista','Commercialista','Costo annuo','€',s.commercialista)+n('fisco','imprevisti','Imprevisti e sanzioni','','€',s.imprevisti)+n('fisco','acconto','Acconto dell\'anno dopo','Su imposte e contributi','%',s.acconto)+'</div>'+
    '<p class="hint">Si salva da solo. È una stima per organizzarti: i numeri giusti li ha il commercialista.</p>';
  const salva=()=>{const C=Object.assign({},c,{mesi:Object.assign({},c.mesi)}),fu={},S=Object.assign({},s);app.querySelectorAll('[data-t]').forEach(i=>{const [g,k]=i.dataset.t.split('.'),v=i.value===''?null:Math.max(0,+i.value);if(g==='mesi'){if(v)C.mesi[k]=v;else delete C.mesi[k];}else if(g==='fuori'){if(v)fu[k]=v;}else (g==='contratto'?C:S)[k]=v;});
    app.querySelectorAll('[data-tg]').forEach(i=>{C[i.dataset.tg]=i.checked;});const pe=$('#te_p').value;if(pe)C.premioEntro=pe.slice(5);else delete C.premioEntro;if(Object.keys(fu).length)C.fuori=fu;else delete C.fuori;
    DB.put('stagioni',String(y),Object.assign({},DB.get('stagioni',String(y)),{contratto:C,fisco:S}));toast('Salvato per il '+y);};
  app.querySelectorAll('[data-t]').forEach(i=>i.onchange=()=>{salva();render(true);});app.querySelectorAll('[data-tg]').forEach(i=>i.onchange=()=>{salva();render(true);});$('#te_p').onchange=()=>{salva();render(true);};
}

/* ================= Numeri: mesi, confronto tra gli anni, conto completo ================= */
const MISURE=[['uscite','Uscite',x=>nIt(x,0)],['sunset','Sunset',x=>nIt(x,0)],['ore','Ore',x=>nIt(x,0)],['mance','Mance',x=>eur(x)],['fatturato','Fatturato',x=>eur(x)],['utile','Netto',x=>eur(x)]];
function lavNumeri(y){
  const C=contiL(y),M=STAGIONE.mensile(DB,y),mi=MISURE.find(x=>x[0]===lavMisura)||MISURE[0],k=mi[0],mx=Math.max(1,...M.map(m=>m[k])),tot=M.reduce((s,m)=>s+m[k],0),anni=STAGIONE.anni(DB,TODAY()).slice().reverse().map(a=>[a,contiL(a)]).filter(([a,c])=>c.lista.length||c.emesso||a===y);
  const val={uscite:c=>c.uscite,sunset:c=>c.sunset,ore:c=>c.ore,mance:c=>c.mance,fatturato:c=>c.fatturato,utile:c=>c.netto}[k],am=Math.max(1,...anni.map(([,c])=>val(c)));
  const tab=(t,r)=>'<div class="lab">'+t+'</div><div class="g">'+r.map(([n,v,s,f])=>'<div class="r bassa"><span class="t"><b'+(f?'':' style="font-weight:500"')+'>'+n+'</b>'+(s?'<small>'+s+'</small>':'')+'</span><span class="v"'+(f?' style="color:var(--ink);font-weight:700"':'')+'>'+v+'</span></div>').join('')+'</div>';
  const mare=C.lista.filter(u=>u.tipo==='uscita'),conta=f=>mare.filter(u=>u.formula===f).reduce((s,u)=>s+(+u.giorni||0),0);
  return '<div class="chips">'+MISURE.map(([a,n])=>'<button type="button" data-mis="'+a+'" class="'+(a===k?'on':'')+'" aria-pressed="'+(a===k)+'">'+n+'</button>').join('')+'</div>'+
    '<div class="card"><div class="hrow"><span class="muted">'+mi[1]+' nel '+y+'</span><b style="font-size:24px">'+mi[2](tot)+'</b></div>'+(M.length?'<div class="lbar" role="img" aria-label="'+M.map(m=>MESI[+m.m-1]+' '+mi[2](m[k])).join(', ')+'">'+M.map(m=>'<button type="button" data-mese="'+m.m+'"><b>'+(m[k]?mi[2](m[k]):'')+'</b><i style="height:'+Math.max(3,Math.round(m[k]/mx*120))+'px'+(m[k]===mx?';background:var(--prog)':'')+'"></i><em>'+M3(m.m)+'</em></button>').join('')+'</div>':'<div class="empty">Ancora nessun dato.</div>')+'</div>'+
    (anni.length>1?'<div class="lab">Anni a confronto</div><div class="card">'+anni.map(([a,c])=>'<button type="button" class="lanno" data-an="'+a+'"><span>'+a+'</span><i><u style="width:'+Math.max(1,val(c)*100/am)+'%'+(a===y?';background:var(--prog)':'')+'"></u></i><b>'+mi[2](val(c))+'</b></button>').join('')+'</div>':'')+
    confrontoMesi(STAGIONE.confronto(DB,y,TODAY()),y,mi)+
    (M.length?'<div class="lab">Mese per mese</div><div class="card ltab"><table><thead><tr><th>Mese</th><th>Usc.</th><th>Sun.</th><th>Ore</th><th>Mance</th><th>Fatt.</th><th>Netto</th></tr></thead><tbody>'+M.map(m=>'<tr><th>'+M3(m.m)+'</th>'+[m.uscite,m.sunset,m.ore,m.mance,m.fatturato,m.utile].map(v=>'<td>'+(v?nIt(v,0):'–')+'</td>').join('')+'</tr>').join('')+'</tbody><tfoot><tr><th>Totale</th>'+[C.uscite,C.sunset,C.ore,C.mance,C.fatturato,C.netto].map(v=>'<td>'+(v?nIt(v,0):'–')+'</td>').join('')+'</tr></tfoot></table></div>':'')+
    (mare.length?tab('Come lavori',[['Esclusive',conta('esclusiva')],['Condivise',conta('condivisa')],['Trasferimenti',conta('trasferimento')],['Uscite da più giorni',C.multi,mare.filter(u=>+u.giorni>1).reduce((s,u)=>s+ +u.giorni,0)+' giorni in tutto'],['Giorni liberi segnati',C.liberi],['Lavoro a terra',C.altri]].filter(r=>r[1])):'')+
    (C.pronto&&C.fatturato?tab('Dal fatturato al netto',[['Fatturato',eur2(C.fatturato),'',1],['Contributi INPS','− '+eur2(C.inps),nIt(C.termini.fisco.coeff,2)+'% × '+nIt(C.termini.fisco.inps,2)+'%'],['Imposta sostitutiva','− '+eur2(C.imposta),nIt(C.termini.fisco.imposta,2)+'% dell\'imponibile'],['Commercialista','− '+eur2(C.comm)],['Imprevisti','− '+eur2(C.impr)],['Netto',eur2(C.utile),'Trattieni il '+nIt(C.daParte*100/C.fatturato)+'% di ogni fattura',1],['Premio di fine stagione','+ '+eur2(C.premio),C.termini.premioAvuto?'':'Previsto, netto'],['Contanti ed extra ricevuti','+ '+eur2(C.contanti+C.provvCash)],['Disponibilità',eur2(C.disponibile),'Mance escluse',1]].filter(r=>!/ 0,00/.test(r[1])))+
      tab('Da versare nel '+(y+1),[['Saldo del '+y,eur2(C.tasse)],['Acconto del '+(y+1),eur2(C.acconto),nIt(C.termini.fisco.acconto,0)+'% del saldo'],['Totale imposte e contributi',eur2(C.versare),'',1],['Con gli altri costi',eur2(C.fabbisogno)]]):'');
}

/* la misura scelta, mese per mese, accanto alla stagione prima */
function confrontoMesi(K,y,[k,nome,fmt]){
  if(!K||!['uscite','sunset','ore','mance'].includes(k))return '';const inc=K.mesi.some(x=>x.incorso);
  return '<div class="lab">'+nome+', '+(y-1)+' e '+y+'</div><div class="card ltab"><table><thead><tr><th>Mese</th><th>'+(y-1)+'</th><th>'+y+'</th><th>Diff.</th></tr></thead><tbody>'+K.mesi.map(x=>'<tr><th>'+M3(x.m)+(x.incorso?' *':'')+'</th><td>'+fmt(x.prima[k])+'</td><td>'+(x.ora?fmt(x.ora[k]):'–')+'</td><td>'+(x.ora?diffL(x.ora[k],x.prima[k]):'–')+'</td></tr>').join('')+'</tbody><tfoot><tr><th>'+(K.viva?'A oggi':'Totale')+'</th><td>'+fmt(K.prima[k])+'</td><td>'+(K.futura?'–':fmt(K.ora[k]))+'</td><td>'+(K.futura?'–':diffL(K.ora[k],K.prima[k]))+'</td></tr></tfoot></table></div>'+(inc?'<p class="hint">* Mese in corso: anche il '+(y-1)+' si ferma allo stesso giorno.</p>':'');
}
/* ================= scegliere l'anno, aggiungere ================= */
function anniSheet(){foglio('Stagione',f=>{const l=STAGIONE.anni(DB,TODAY());f.el.innerHTML='<div class="man"></div><div class="shh"><h2>Stagione</h2>'+chiudiX+'</div><div class="g" style="margin-top:16px">'+l.map(a=>{const c=contiL(a);return '<button type="button" class="r" data-a="'+a+'"><span class="t"><b>'+a+'</b><small>'+(c.lista.length?c.uscite+' uscite, '+c.sunset+' sunset':a===annoBase()?'In arrivo':'Vuota')+'</small></span>'+(a===annoL()?fatIco():'')+'</button>';}).join('')+'</div><div class="g" style="margin-top:14px">'+riga({ic:gi('file-text',SABBIA),t:'Termini del '+annoL(),s:'Contratto, compensi e tasse',href:'#/lavoro/termini',attr:'data-chiudi'})+'</div>';
  f.qq('[data-a]').forEach(b=>b.onclick=()=>{lavAnno=+b.dataset.a;lavMese=null;f.chiudi();render(true);});});}
function aggiungiSheet(tab){
  if(tab!=='soldi')return nuovaSheet();
  foglio('Aggiungi',f=>{f.el.innerHTML='<div class="man"></div><div class="shh"><h2>Aggiungi</h2>'+chiudiX+'</div><div class="g" style="margin-top:16px">'+[['sailboat','Uscita'],['receipt-euro','Fattura',()=>fatturaSheet(null)],['percent','Provvigione',()=>provvSheet(null)],['hand-coins','Pagamento fuori fattura',incassiSheet],['calendar-clock','Scadenza',()=>vocelavoro('scadenze')],['list-checks','Scadenze del forfettario',scadenzeTipiche]].map(([i,n],k)=>riga({ic:gi(i,SABBIA),t:n,attr:'data-k="'+k+'"'})).join('')+'</div>';
    const A=[()=>nuovaSheet(),()=>fatturaSheet(null),()=>provvSheet(null),incassiSheet,()=>vocelavoro('scadenze'),scadenzeTipiche];f.qq('[data-k]').forEach(b=>b.onclick=()=>{f.chiudi();A[+b.dataset.k]();});});
}
/* siamo nei mesi di lavoro del contratto? */
const inStagione=t=>{const m=Object.entries(STAGIONE.termini(DB,+t.slice(0,4)).contratto.mesi||{}).filter(x=>+x[1]).map(x=>x[0]).sort();return m.length>0&&t.slice(5,7)>=m[0]&&t.slice(5,7)<=m[m.length-1];};
