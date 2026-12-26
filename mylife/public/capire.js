/* MyLife · capire: andamento (peso, sonno, umore, sigarette), collegamenti tra i dati, settimana in breve, Apple Salute. */
'use strict';
/* ---- i numeri di un giorno, dove ci sono ---- */
const M_GIORNO={
  peso:k=>{const s=DB.get('salute',k);return s&&s.peso||null;},
  sonno:k=>{const s=DB.get('salute',k);if(s&&s.sonno)return s.sonno;const g=gymSessOf(k),l=g.gi>=0&&DB.get('allenamenti',logId(g.w,g.gi)),c=l&&l.checkin;return c&&c.sonno||null;},
  umore:k=>(DB.get('diario',k)||{}).umore||null,
  energia:k=>(DB.get('diario',k)||{}).energia||null,
  sigarette:k=>{const d=fumoDal();return d&&k>=d?fumoN(k):null;},
  fatto:k=>{if(k<REGOLE.INIZIO)return null;const G=giornataDi(k);return G.totale?G.pct:null;},
};
const nIt=(x,d)=>x.toLocaleString('it-IT',{maximumFractionDigits:d==null?1:d});
const oreTxt=x=>{const m=Math.round(x*60);return Math.floor(m/60)+' h'+(m%60?' '+pad(m%60):'');};
const mediaDi=l=>l.length?l.reduce((s,x)=>s+x,0)/l.length:null;

/* ---- Andamento: un grafico per misura, ognuno con la sua scala ---- */
const ANDAMENTI=[
  {k:'peso',n:'Peso',col:'#5CC0E6',f:x=>nIt(x)+' kg',agg:'media'},
  {k:'sonno',n:'Sonno',col:'#B7A2FF',f:oreTxt,agg:'media'},
  {k:'umore',n:'Umore',col:'#F28DB2',f:x=>nIt(x)+' su 5',min:1,max:5},
  {k:'sigarette',n:'Sigarette',col:'#9FB3C8',f:x=>nIt(x),min:0},
  {k:'fatto',n:'Obiettivi',col:'#4CC58C',f:x=>Math.round(x)+'%',min:0,max:100}];
let andGiorni=30;
function vAndamento(){
  const t=TODAY(),sal=DB.get('impostazioni','salute')||{};
  const punti=m=>{const l=[];for(let i=andGiorni-1;i>=0;i--){const k=addDays(t,-i),v=k===t&&['sigarette','fatto'].includes(m.k)?null:M_GIORNO[m.k](k);if(v!=null)l.push({i:andGiorni-1-i,k,v});}
    if(andGiorni<=90)return l;/* un anno: una media a settimana */
    const s={};l.forEach(p=>{const w=weekStart(p.k);(s[w]=s[w]||[]).push(p);});return Object.keys(s).sort().map(w=>({i:mediaDi(s[w].map(p=>p.i)),k:w,v:mediaDi(s[w].map(p=>p.v)),sett:true}));};
  const serie=ANDAMENTI.map(m=>[m,punti(m)]),pieni=serie.filter(x=>x[1].length>1);
  app.innerHTML=bar('Andamento','progressi')+'<div class="seg">'+[[30,'30 giorni'],[90,'3 mesi'],[365,'Un anno']].map(([n,s])=>'<button type="button" data-ag="'+n+'" class="'+(n===andGiorni?'on':'')+'">'+s+'</button>').join('')+'</div>'+
    pieni.map(([m,l],i)=>{const u=l[l.length-1],me=mediaDi(l.map(p=>p.v));return '<section class="card graf" data-gr="'+i+'"><div class="grh"><span><b>'+m.n+'</b><small class="gr-q">media '+m.f(me)+'</small></span><span class="gr-v">'+m.f(u.v)+'<small>'+(u.sett?'sett. del ':'')+fmtShort(u.k).replace(/^\S+ /,'')+'</small></span></div>'+grafLinea(m,l)+
      '<details class="more"><summary>Tabella</summary><div class="tabg">'+l.slice().reverse().map(p=>'<span>'+(p.sett?'Settimana del ':'')+fmtShort(p.k)+'</span><b>'+m.f(p.v)+'</b>').join('')+'</div></details></section>';}).join('')+
    (pieni.length?'':vuoto('Servono almeno due giorni di dati. Torna tra qualche giorno.'))+
    (APP?'<div class="g" style="margin-top:14px"><label class="r">'+gi('heart-pulse','#FF8F6B')+'<span class="t"><b>Apple Salute</b><small>Sonno e peso di ogni giorno. Si salvano nel tuo archivio MyLife e nelle copie di sicurezza.</small></span><input type="checkbox" class="tg" id="an_s"'+(sal.attiva?' checked':'')+'></label></div>':'');
  app.querySelectorAll('[data-ag]').forEach(b=>b.onclick=()=>{andGiorni=+b.dataset.ag;render(true);});
  pieni.forEach(([m,l],i)=>legaGraf(app.querySelector('[data-gr="'+i+'"]'),m,l));
  const s=$('#an_s');if(s)s.onchange=async()=>{if(!s.checked){DB.put('impostazioni','salute',{attiva:false});return;}
    if(await saluteSync(120)){DB.put('impostazioni','salute',{attiva:true});toast('Apple Salute collegata');}else toast('Non trovo dati: controlla i permessi in Salute');render(true);};
}
const GW=340,GH=112;
function scalaGraf(m,l){let a=m.min!=null?m.min:Math.min(...l.map(p=>p.v)),b=m.max!=null?m.max:Math.max(...l.map(p=>p.v));if(m.min==null){const g=Math.max((b-a)*.15,m.k==='sonno'?.5:.4);a-=g;if(m.max==null)b+=g;}if(b<=a)b=a+1;
  const n=andGiorni-1;return {x:p=>4+p.i/n*(GW-8),y:v=>8+(1-(v-a)/(b-a))*(GH-16),a,b};}
function grafLinea(m,l){
  const s=scalaGraf(m,l),passo=andGiorni>90?10:Math.max(3,andGiorni/12);let d='';
  l.forEach((p,i)=>{d+=(i&&p.i-l[i-1].i<=passo?'L':'M')+s.x(p).toFixed(1)+' '+s.y(p.v).toFixed(1);});
  const u=l[l.length-1],me=mediaDi(l.map(p=>p.v));
  return '<svg viewBox="0 0 '+GW+' '+GH+'" role="img" aria-label="'+esc(m.n+', ultimo valore '+m.f(u.v)+', media '+m.f(me))+'"><line x1="0" x2="'+GW+'" y1="'+s.y(me)+'" y2="'+s.y(me)+'" class="gmed"/><path d="'+d+'" fill="none" stroke="'+m.col+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'+
    l.filter((p,i)=>(!i||p.i-l[i-1].i>passo)&&(!l[i+1]||l[i+1].i-p.i>passo)).map(p=>'<circle cx="'+s.x(p)+'" cy="'+s.y(p.v)+'" r="2.5" fill="'+m.col+'"/>').join('')+
    '<g class="gcur" hidden><line y1="0" y2="'+GH+'" class="gasse"/></g><circle class="gp" cx="'+s.x(u)+'" cy="'+s.y(u.v)+'" r="4.5" fill="'+m.col+'" stroke="var(--b1)" stroke-width="2"/></svg><div class="gdate"><span>'+fmtShort(addDays(TODAY(),1-andGiorni)).replace(/^\S+ /,'')+'</span><span>oggi</span></div>';
}
function legaGraf(el,m,l){
  const s=scalaGraf(m,l),v=el.querySelector('svg'),cur=el.querySelector('.gcur'),ln=cur.firstChild,pt=el.querySelector('.gp'),tx=el.querySelector('.gr-v'),fine=tx.innerHTML,u=l[l.length-1];
  const vai=e=>{const r=v.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*GW,p=l.reduce((a,b)=>Math.abs(s.x(b)-x)<Math.abs(s.x(a)-x)?b:a);
    cur.removeAttribute('hidden');ln.setAttribute('x1',s.x(p));ln.setAttribute('x2',s.x(p));pt.setAttribute('cx',s.x(p));pt.setAttribute('cy',s.y(p.v));tx.innerHTML=m.f(p.v)+'<small>'+(p.sett?'sett. del ':'')+fmtShort(p.k)+'</small>';};
  const via=()=>{cur.setAttribute('hidden','');pt.setAttribute('cx',s.x(u));pt.setAttribute('cy',s.y(u.v));tx.innerHTML=fine;};
  v.addEventListener('pointerdown',vai);v.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||e.pressure)vai(e);});v.addEventListener('pointerleave',via);v.addEventListener('pointercancel',via);
}

/* ---- Collegamenti: due gruppi di giorni a confronto. Si dice solo con abbastanza giorni e una differenza netta ---- */
const MIN_GIORNI=8,SOGLIA_T=2.6;
function confronto(a,b){
  if(a.length<MIN_GIORNI||b.length<MIN_GIORNI)return null;
  const ma=mediaDi(a),mb=mediaDi(b),va=a.reduce((s,x)=>s+(x-ma)**2,0)/(a.length-1),vb=b.reduce((s,x)=>s+(x-mb)**2,0)/(b.length-1),es=Math.sqrt(va/a.length+vb/b.length);
  const t=es?Math.abs(ma-mb)/es:ma===mb?0:99;return t>=SOGLIA_T?{ma,mb,na:a.length,nb:b.length,t}:null;
}
function collegamenti(){
  const t=TODAY(),gg=[];for(let i=1;i<=180;i++)gg.push(addDays(t,-i));
  const gym=k=>habitDone(k,{id:'allenamento'}),we=k=>[0,6].includes(dow(k));
  const SE=[
    {t:'Quando dormi meno di 6 ore e mezza',no:'nelle altre notti',f:k=>{const s=M_GIORNO.sonno(k);return s==null?null:s<6.5;},su:['sigarette','umore','energia','fatto']},
    {t:'Nei giorni in cui ti alleni',no:'negli altri giorni',f:k=>k<REGOLE.INIZIO?null:gym(k),su:['sigarette','umore','energia','sonnoDopo']},
    {t:'Quando completi la giornata',no:'negli altri giorni',f:k=>{const p=M_GIORNO.fatto(k);return p==null?null:p===100;},su:['umore','sigarette','energia']},
    {t:'Nel fine settimana',no:'negli altri giorni',f:we,su:['sigarette','umore','sonno','fatto']},
    {t:'Quando scrivi il diario',no:'negli altri giorni',f:k=>k<REGOLE.INIZIO?null:!!DB.get('diario',k),su:['sigarette','fatto']}];
  const CHE={sigarette:x=>'fumi '+nIt(x)+' sigarette',umore:x=>'l\'umore è '+nIt(x)+' su 5',energia:x=>'l\'energia è '+nIt(x)+' su 5',fatto:x=>'completi il '+Math.round(x)+'% degli obiettivi',sonno:x=>'dormi '+oreTxt(x),sonnoDopo:x=>'la notte dopo dormi '+oreTxt(x)};
  const val={...M_GIORNO,sonnoDopo:k=>M_GIORNO.sonno(addDays(k,1))},corto={sigarette:nIt,umore:nIt,energia:nIt,fatto:x=>Math.round(x)+'%',sonno:oreTxt,sonnoDopo:oreTxt},out=[];
  SE.forEach(s=>s.su.forEach(m=>{const a=[],b=[];gg.forEach(k=>{const c=s.f(k),v=val[m](k);if(c==null||v==null)return;(c?a:b).push(v);});
    const r=confronto(a,b);if(r)out.push({m,t:r.t,txt:s.t+' '+CHE[m](r.ma)+', '+s.no+' '+corto[m](r.mb)+'.',n:r.na+' giorni contro '+r.nb});}));
  return out.sort((a,b)=>b.t-a.t).slice(0,6);
}
const COL_IC={sigarette:['cigarette','#8FA3B5'],umore:['heart','#F28DB2'],energia:['flame','#F3B52F'],fatto:['target','#4CC58C'],sonno:['moon','#B7A2FF'],sonnoDopo:['moon','#B7A2FF']};
function vCollegamenti(){
  const l=collegamenti();
  app.innerHTML=bar('Collegamenti','progressi')+(l.length?'<div class="g">'+l.map(c=>'<div class="r" style="align-items:flex-start;padding:14px 16px">'+gi(...COL_IC[c.m])+'<span class="t"><b style="font-weight:500;line-height:1.4">'+esc(c.txt)+'</b><small>'+c.n+'</small></span></div>').join('')+'</div><p class="hint">Sono cose che succedono insieme: non vuol dire che una causi l\'altra. Guarda gli ultimi sei mesi e mostra solo differenze nette.</p>':
    vuoto('Ancora niente di abbastanza chiaro. Servono almeno '+MIN_GIORNI+' giorni per parte: continua a segnare sigarette, diario e sonno, e qui compaiono i legami tra i tuoi dati.'));
}

/* ---- la settimana in breve, scritta dai dati ---- */
function inBreve(ws){
  const t=TODAY(),l=OB(),we=addDays(ws,6),pa=addDays(ws,-7),gg=[];for(let k=ws<REGOLE.INIZIO?REGOLE.INIZIO:ws;k<=we&&k<=t;k=addDays(k,1))gg.push(k);if(!gg.length)return [];
  const G=gg.map(k=>[k,giornataDi(k,l)]),pieni=G.filter(x=>x[1].piena).length,o=[],p=media(ws,we,null,l),pp=pa>=REGOLE.INIZIO?media(pa,addDays(ws,-1),null,l):null;
  if(p!=null)o.push(['target','#4CC58C',pieni===gg.length?'Settimana piena: hai completato ogni giorno.':'Hai completato '+pieni+(pieni===1?' giorno':' giorni')+' su '+gg.length+(pp!=null&&pp!==p?', '+(p>pp?'meglio':'meno')+' della settimana prima ('+p+'% contro '+pp+'%).':'.')]);
  const per=l.map(g=>{let f=0,n=0;G.forEach(([k,x])=>{const v=x.voci.find(y=>y.id===g.id);if(!v||v.saltato||(k===t&&!v.fatto))return;n++;if(v.fatto)f++;});return {g,f,n};}).filter(x=>x.n>1);
  const top=per.filter(x=>x.f===x.n),giu=per.filter(x=>x.n-x.f>1).sort((a,b)=>(b.n-b.f)-(a.n-a.f))[0];
  if(top.length&&top.length<per.length)o.push(['check','#4CC58C','Sempre '+(top.length===1?'fatto':'fatti')+': '+top.map(x=>x.g.n).join(', ')+'.']);
  if(giu)o.push(['rotate-ccw','#FFB067',giu.g.n+' è rimasto indietro '+(giu.n-giu.f)+' volte su '+giu.n+'.']);
  l.filter(g=>g.u==='min'&&g.obj).forEach(g=>{const s=k=>[0,1,2,3,4,5,6].reduce((a,i)=>a+REGOLE.valore(g,dayDoc(addDays(k,i))),0),a=s(ws),b=pa>=REGOLE.INIZIO?s(pa):0;if(a)o.push([g.ic||'timer',g.col,g.n+': '+minTxt(a)+(b&&a!==b?', '+minTxt(Math.abs(a-b))+(a>b?' in più':' in meno')+' della settimana prima.':'.')]);});
  const med=(f,k)=>mediaDi([0,1,2,3,4,5,6].map(i=>addDays(k,i)).filter(x=>x<t).map(f).filter(x=>x!=null)),fu=med(M_GIORNO.sigarette,ws),fp=med(M_GIORNO.sigarette,pa),so=med(M_GIORNO.sonno,ws);
  if(fu!=null)o.push(['cigarette','#8FA3B5',nIt(fu)+' sigarette al giorno'+(fp!=null&&Math.abs(fu-fp)>=.1?', '+nIt(Math.abs(fu-fp))+(fu<fp?' in meno':' in più')+' della settimana prima.':'.')]);
  if(so!=null)o.push(['moon','#B7A2FF','Hai dormito '+oreTxt(so)+' a notte.']);
  return o;
}

/* ---- Apple Salute: sonno e peso di ogni giorno (solo nell'app, solo se l'hai collegata) ---- */
async function saluteSync(giorni){
  if(!APP)return false;let r;
  try{r=await nativoApp({tipo:'salute',giorni:giorni||14});}catch(e){return false;}
  const g=(r&&r.giorni)||{};let n=0;
  Object.entries(g).forEach(([k,v])=>{if(!/^\d{4}-\d\d-\d\d$/.test(k))return;n++;const x=Object.assign({},DB.get('salute',k)),y=Object.assign({},x);if(v.sonno)y.sonno=Math.round(v.sonno*60)/60;if(v.peso)y.peso=Math.round(v.peso*10)/10;if(JSON.stringify(x)!==JSON.stringify(y))DB.put('salute',k,y);});
  return n>0;
}
let saluteT=0;
function saluteAuto(){if(!(DB.get('impostazioni','salute')||{}).attiva||Date.now()-saluteT<30*60000)return;saluteT=Date.now();saluteSync(14);}
