'use strict';
/* =========================================================================
   MyLife · sezione Allenamento (programma di GymApp).
   File separato da index.html, così la sezione si può modificare a parte.
   Usa le funzioni comuni definite in index.html (DB, HABITS, bar, goalRow,
   toast, esc, date…) e deve essere caricato PRIMA dello script principale.
   Espone: vAllenamento, vEsercizio, loadPiano, gymSessOf, sessione,
   titoloSess, PIANO, gymSel.
   Contiene anche: l'omino animato della pagina Esecuzione (motore SVG,
   pose di ogni esercizio, muscoli al lavoro), le serie da spuntare con
   kg e ripetizioni e il timer di recupero. Lo stile della sezione è
   aggiunto da qui (classi gx-*) con le variabili di colore dell'app.
   ========================================================================= */
/* Il piano viene da GymApp (mylife/strumenti/converti_gymapp.py -> /piano-allenamento.json).
   Le sessioni 1-4 di ogni settimana cadono di lunedì, martedì, giovedì e venerdì,
   contando le settimane dalla data di inizio scelta in Impostazioni del programma. */
let PIANO=null;
async function loadPiano(){
  if(PIANO)return PIANO;
  try{const r=await fetch('/piano-allenamento.json',{cache:'no-cache'});if(r.ok){PIANO=await r.json();try{localStorage.setItem('mylife.piano',JSON.stringify(PIANO));}catch(e){}}}catch(e){}
  if(!PIANO){try{PIANO=JSON.parse(localStorage.getItem('mylife.piano')||'null');}catch(e){}}
  return PIANO;
}
const GYM_OFF=[0,1,3,4]; // sessione -> giorni dopo il lunedì
const GSET=()=>Object.assign({inizio:'2026-12-21',carichi:{}},DB.get('impostazioni','allenamento')||{});
const dayDiff=(a,b)=>Math.round((dateOf(b)-dateOf(a))/864e5);
/* le sessioni spostate a mano dal calendario: {"s1-g3":"2026-12-23"} in impostazioni/allenamento.spostamenti */
const gymMoves=()=>GSET().spostamenti||{};
const gymDateStd=(w,gi)=>addDays(weekStart(GSET().inizio),w*7+GYM_OFF[gi]);
const gymDate=(w,gi)=>gymMoves()['s'+(w+1)+'-g'+(gi+1)]||gymDateStd(w,gi);
const gymWeekOf=iso=>Math.floor(dayDiff(weekStart(GSET().inizio),iso)/7);
const gymSessOf=iso=>{const mv=gymMoves();
  for(const k in mv)if(mv[k]===iso){const m=k.match(/^s(\d+)-g(\d+)$/);if(m)return {w:+m[1]-1,gi:+m[2]-1};}
  const w=gymWeekOf(iso),gi=GYM_OFF.indexOf(dayDiff(weekStart(iso),iso));
  if(gi>=0&&mv['s'+(w+1)+'-g'+(gi+1)])return {w,gi:-1}; // la sessione di questo giorno è stata spostata
  return {w,gi};};
/* c'è una sessione del programma in questo giorno? (anche per gli Obiettivi) */
const gymIsDay=iso=>{const g=gymSessOf(iso);return g.gi>=0&&!!sessione(g.w,g.gi);};
const gNome=iso=>{const x=dateOf(iso).toLocaleDateString('it-IT',{weekday:'short'}).replace('.','');return x.charAt(0).toUpperCase()+x.slice(1);};
const sessione=(w,gi)=>PIANO&&PIANO.settimane[w]?PIANO.settimane[w].giorni[gi]||null:null;
const titoloSess=s=>s?s.titolo.replace(/^(Day\s*\d+|Session\s*\w+)\s*[–-]\s*/i,'').replace(/^Session\s*(\w+)\s*\((.*)\)$/i,'$2'):'';
/* la sessione di oggi, o se oggi è riposo la prossima */
function gymDefault(){
  const t=TODAY(),n=PIANO?PIANO.settimane.length:13;let {w,gi}=gymSessOf(t);
  if(w<0)return {w:0,gi:0,stato:'prima'};
  if(w>=n)return {w:n-1,gi:Math.max(0,(PIANO?PIANO.settimane[n-1].giorni.length:1)-1),stato:'finito'};
  if(gi>=0&&sessione(w,gi))return {w,gi,stato:'oggi'};
  for(let k=1;k<=7;k++){const s=gymSessOf(addDays(t,k));if(s.gi>=0&&sessione(s.w,s.gi))return {w:s.w,gi:s.gi,stato:'riposo'};}
  return {w,gi:0,stato:'riposo'};
}
function targetKg(c){
  if(!c)return null;const al=(PIANO.alzate||[]).find(a=>a.riga===c.riga),base=Number(GSET().carichi[c.riga]);
  const raw=GSET().carichi[c.riga];if(!al||raw==null||raw===''||isNaN(base))return null;
  let x=Math.round((base+c.n*al.inc)*100)/100;c.molt.forEach(m=>{x=Math.round(x*m*100)/100;});return x;
}
const kgFmt=x=>(Math.round(x*4)/4).toLocaleString('it-IT',{maximumFractionDigits:2})+' kg';
const logId=(w,gi)=>'s'+(w+1)+'-g'+(gi+1);
/* ---------- 🕺 omino animato: motore (adattato dalla Scheda corpo libero) ---------- */
const OM={};
(()=>{
const L={t:46,ua:26,fa:24,th:34,sh:34,n:15},R=Math.PI/180,OUT='#0b131a',SKIN='#aab6c2',GY=143;
const f=n=>n.toFixed(1);
const add2=(p,q,k=1)=>[p[0]+q[0]*k,p[1]+q[1]*k];
function ik(r,t,l1,l2,s){
  const dx=t[0]-r[0],dy=t[1]-r[1];let d=Math.hypot(dx,dy);const a=Math.atan2(dy,dx);
  d=Math.min(Math.max(d,Math.abs(l1-l2)+.01),l1+l2-.01);
  const ca=(l1*l1+d*d-l2*l2)/(2*l1*d),al=Math.acos(Math.max(-1,Math.min(1,ca)));
  const j=[r[0]+l1*Math.cos(a+s*al),r[1]+l1*Math.sin(a+s*al)];
  const ex=t[0]-j[0],ey=t[1]-j[1],el=Math.hypot(ex,ey)||1;
  return [j,[j[0]+ex/el*l2,j[1]+ey/el*l2]];
}
const lerp=(a,b,u)=>Array.isArray(a)?[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u]:a+(b-a)*u;
function norm(p,sc){return Object.assign({hd:0,arch:0,pf:sc.pf||0,pf2:sc.pf2??sc.pf??0},p,{hand2:p.hand2||p.hand,foot2:p.foot2||p.foot})}
function mix(A,B,u){const o={};for(const k in A)o[k]=lerp(A[k],B[k]??A[k],u);return o}
const pl=(...p)=>'M'+p.map(q=>f(q[0])+' '+f(q[1])).join(' L');
const pp=p=>'M'+p.map(q=>f(q[0])+' '+f(q[1])).join('L')+'Z';
/* colore muscolo: blu = a riposo, rosso chiaro → rosso scuro = intensità */
function mcol(a){if(!(a>=.12))return '#3d6fb6';const t=Math.min(1,(a-.12)/.88),c0=[246,170,160],c1=[196,18,28];return 'rgb('+c0.map((v,i)=>Math.round(v+(c1[i]-v)*t)).join(',')+')';}
function half(P,Q,side,w0,wm,w1,a){
  const d=[Q[0]-P[0],Q[1]-P[1]],len=Math.hypot(d[0],d[1])||1,nr=[-d[1]/len*side,d[0]/len*side],c=2*wm-(w0+w1)/2,pts=[P,Q];
  for(let i=8;i>=0;i--){const t=i/8,w=(1-t)*(1-t)*w0+2*t*(1-t)*c+t*t*w1;pts.push(add2(add2(P,d,t),nr,w));}
  return '<path d="'+pp(pts)+'" fill="'+mcol(a)+'" stroke="'+OUT+'" stroke-width=".7"/>';
}
function limb(P,J,E,s,act,kind){
  if(kind==='arm')return half(P,J,s,3.6,5.2,3,act.tri)+half(P,J,-s,3.4,5,2.8,act.bic)+half(J,E,s,3,3.6,2.2,act.avamb)+half(J,E,-s,3.2,4.2,2.2,act.avamb);
  return half(P,J,s,6,7.6,4.4,act.quad)+half(P,J,-s,6,6.8,4,act.fem)+half(J,E,s,3.4,3.4,2.4,0)+half(J,E,-s,3.6,5.6,2.4,act.polp);
}
function lin(tab,t){for(let i=1;i<tab.length;i++)if(t<=tab[i][0]){const[a,wa]=tab[i-1],[b,wb]=tab[i];return wa+(wb-wa)*(t-a)/(b-a);}return tab[tab.length-1][1];}
const WF=[[0,7],[.35,6.5],[.6,8.5],[.8,11],[1,7.5]],WB=[[0,8.5],[.35,7],[.6,10],[.85,10],[1,7.5]];
function torsoPart(hip,C,S,t0,t1,side,tab,a){
  const pt=t=>[(1-t)*(1-t)*hip[0]+2*t*(1-t)*C[0]+t*t*S[0],(1-t)*(1-t)*hip[1]+2*t*(1-t)*C[1]+t*t*S[1]];
  const tg=t=>{const x=2*(1-t)*(C[0]-hip[0])+2*t*(S[0]-C[0]),y=2*(1-t)*(C[1]-hip[1])+2*t*(S[1]-C[1]),l=Math.hypot(x,y)||1;return[-y/l*side,x/l*side];};
  const inner=[],outer=[];
  for(let i=0;i<=6;i++){const t=t0+(t1-t0)*i/6,p=pt(t);inner.push(p);outer.unshift(add2(p,tg(t),lin(tab,t)));}
  return '<path d="'+pp(inner.concat(outer))+'" fill="'+mcol(a)+'" stroke="'+OUT+'" stroke-width=".7"/>';
}
const PC='#4b5d6f',MET='#9fb0c0';
function props(sc){
  let s='';
  if(!sc.noGround)s+='<rect x="-60" y="'+GY+'" width="360" height="120" fill="#111b24"/><line x1="-60" y1="'+GY+'" x2="300" y2="'+GY+'" stroke="#34465a" stroke-width="1.5"/>';
  (sc.props||[]).forEach(p=>{
    if(p.t==='bench')s+='<line x1="'+(p.x+6)+'" y1="'+(p.y+8)+'" x2="'+(p.x+6)+'" y2="'+GY+'" stroke="'+PC+'" stroke-width="4"/><line x1="'+(p.x+p.w-6)+'" y1="'+(p.y+8)+'" x2="'+(p.x+p.w-6)+'" y2="'+GY+'" stroke="'+PC+'" stroke-width="4"/><rect x="'+p.x+'" y="'+(p.y+3)+'" width="'+p.w+'" height="6" rx="2" fill="#5d7084"/>';
    if(p.t==='bar')s+='<line x1="64" y1="12" x2="64" y2="200" stroke="'+PC+'" stroke-width="5"/><line x1="182" y1="12" x2="182" y2="200" stroke="'+PC+'" stroke-width="5"/><line x1="56" y1="12" x2="190" y2="12" stroke="'+MET+'" stroke-width="3.5" stroke-linecap="round"/>';
    if(p.t==='post')s+='<line x1="'+p.x+'" y1="'+p.y+'" x2="'+p.x+'" y2="'+(p.to??GY)+'" stroke="'+PC+'" stroke-width="5"/>';
    if(p.t==='hbar')s+='<circle cx="'+p.x+'" cy="'+p.y+'" r="3.5" fill="'+MET+'"/>';
    if(p.t==='seg')s+='<path d="'+pl(...p.pts)+'" stroke="'+(p.c||'#5d7084')+'" stroke-width="'+(p.w||6)+'" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
    if(p.t==='anchor')s+='<rect x="'+(p.x-3)+'" y="'+(p.y-3)+'" width="6" height="6" rx="1" fill="'+MET+'"/>';
  });
  return s;
}
function load(sc,P,h1,h2,f1,hip){
  const plate=(c,r)=>'<circle cx="'+f(c[0])+'" cy="'+f(c[1])+'" r="'+r+'" fill="#506477" stroke="'+OUT+'" stroke-width=".8"/><circle cx="'+f(c[0])+'" cy="'+f(c[1])+'" r="2.4" fill="'+MET+'"/>';
  const db=(c,o)=>'<g opacity="'+o+'"><rect x="'+f(c[0]-6.5)+'" y="'+f(c[1]-3.5)+'" width="13" height="7" rx="2.5" fill="#506477" stroke="'+OUT+'" stroke-width=".8"/></g>';
  switch(sc.load){
    case 'bb':return plate(h1,10.5);
    case 'db':return [db(h2,.5),db(h1,1)];
    case 'db1':return db(h1,1);
    case 'band':return '<path d="'+pl(sc.anchor,h1)+'" stroke="#4cc58c" stroke-width="2" opacity=".9"/>';
    case 'wheel':return '<circle cx="'+f(h1[0])+'" cy="'+f(GY-8)+'" r="8" fill="#506477" stroke="'+OUT+'" stroke-width=".8"/><circle cx="'+f(h1[0])+'" cy="'+f(GY-8)+'" r="2" fill="'+MET+'"/>';
    case 'pad':return '<circle cx="'+f(f1[0])+'" cy="'+f(f1[1]+(sc.padDy||0))+'" r="4.5" fill="#7a6a55" stroke="'+OUT+'" stroke-width=".8"/>';
    case 'belt':return plate([hip[0]+4,hip[1]+16],8);
  }
  return '';
}
function figure(sc,P,act){
  act=act||{};
  const ta=P.t*R,hip=P.hip,cf=sc.cf??1;
  const S=[hip[0]+L.t*Math.cos(ta),hip[1]+L.t*Math.sin(ta)];
  const hdir=ta+P.hd*R,H=[S[0]+(L.n-1)*Math.cos(hdir),S[1]+(L.n-1)*Math.sin(hdir)];
  const eb=sc.eb??1,kb=sc.kb??-1,eb2=sc.eb2??eb,kb2=sc.kb2??kb;
  const a1=ik(S,P.hand,L.ua,L.fa,eb),a2=ik(S,P.hand2,L.ua,L.fa,eb2);
  const l1=ik(hip,P.foot,L.th,L.sh,kb),l2=ik(hip,P.foot2,L.th,L.sh,kb2);
  const nrm=[-Math.sin(ta),Math.cos(ta)],mid=[(hip[0]+S[0])/2,(hip[1]+S[1])/2];
  const C=[mid[0]+nrm[0]*P.arch,mid[1]+nrm[1]*P.arch],back=[-nrm[0]*cf,-nrm[1]*cf];
  const foot=(F,K,s,pf)=>{const d=[F[0]-K[0],F[1]-K[1]],l=Math.hypot(d[0],d[1])||1,u=[d[0]/l,d[1]/l],n=[-u[1]*s,u[0]*s];
    const v=[n[0]*(1-pf)+u[0]*pf,n[1]*(1-pf)+u[1]*pf],vl=Math.hypot(v[0],v[1])||1,T=add2(F,[v[0]/vl,v[1]/vl],8),Hh=add2(F,[-v[0]/vl,-v[1]/vl],2);
    return '<path d="'+pl(Hh,T)+'" stroke="'+OUT+'" stroke-width="5.6" stroke-linecap="round"/><path d="'+pl(Hh,T)+'" stroke="'+SKIN+'" stroke-width="4.2" stroke-linecap="round"/>';};
  const hand=W=>'<circle cx="'+f(W[0])+'" cy="'+f(W[1])+'" r="3" fill="'+SKIN+'" stroke="'+OUT+'" stroke-width=".7"/>';
  const ld=load(sc,P,a1[1],a2[1],l1[1],hip),ldFar=Array.isArray(ld)?ld[0]:'',ldNear=Array.isArray(ld)?ld[1]:ld;
  const farG='<g opacity=".5">'+limb(hip,l2[0],l2[1],kb2,act,'leg')+foot(l2[1],l2[0],kb2,P.pf2)+limb(S,a2[0],a2[1],eb2,act,'arm')+hand(a2[1])+'</g>'+ldFar;
  const torso=torsoPart(hip,C,S,0,.58,cf,WF,act.add)+torsoPart(hip,C,S,.58,1,cf,WF,act.pett)
    +torsoPart(hip,C,S,0,.38,-cf,WB,act.lomb)+torsoPart(hip,C,S,.38,.82,-cf,WB,act.dors)+torsoPart(hip,C,S,.82,1,-cf,WB,act.trap);
  const td=[l1[0][0]-hip[0],l1[0][1]-hip[1]],tl=Math.hypot(td[0],td[1])||1,tu=[td[0]/tl,td[1]/tl];
  const G=add2(add2(hip,back,4.5),tu,3.5),gang=Math.atan2(tu[1],tu[0])/R;
  const glute='<ellipse cx="'+f(G[0])+'" cy="'+f(G[1])+'" rx="9.5" ry="7" transform="rotate('+f(gang)+' '+f(G[0])+' '+f(G[1])+')" fill="'+mcol(act.glu)+'" stroke="'+OUT+'" stroke-width=".7"/>';
  const D=add2(S,back,1),delt='<circle cx="'+f(D[0])+'" cy="'+f(D[1])+'" r="6.6" fill="'+mcol(act.delt)+'" stroke="'+OUT+'" stroke-width=".7"/>';
  const fx=[Math.cos(hdir+cf*Math.PI/2),Math.sin(hdir+cf*Math.PI/2)],eye=add2(add2(H,fx,4),[Math.cos(hdir),Math.sin(hdir)],1.5),NK=add2(S,[Math.cos(hdir),Math.sin(hdir)],3);
  const head='<path d="'+pl(S,NK)+'" stroke="'+SKIN+'" stroke-width="7" stroke-linecap="round"/><circle cx="'+f(H[0])+'" cy="'+f(H[1])+'" r="8.3" fill="'+SKIN+'" stroke="'+OUT+'" stroke-width=".7"/><circle cx="'+f(eye[0])+'" cy="'+f(eye[1])+'" r="1.3" fill="'+OUT+'"/>';
  const v=sc.view||[0,sc.oy??30,1];
  return '<g transform="translate('+v[0]+','+v[1]+') scale('+v[2]+')">'+props(sc)+farG+torso+head+limb(hip,l1[0],l1[1],kb,act,'leg')+foot(l1[1],l1[0],kb,P.pf)+glute+limb(S,a1[0],a1[1],eb,act,'arm')+hand(a1[1])+delt+ldNear+'</g>';
}
/* sequenza: elenco di tratti {a,b,d (secondi),l (fase),m (intensità)} tra le pose K */
function seqOf(sc){
  if(sc._seq)return sc._seq;
  sc._K=(sc.K||[sc.A,sc.B]).map(p=>norm(p,sc));
  if(sc.seq)sc._seq=sc.seq;
  else{const dur=sc.dur||2.6,ph=sc.ph||[.15,.35,.15,.35],lb=sc.lab||['Partenza','Movimento','Arrivo','Ritorno'],m=sc.m||[.9,1,1,.9];
    sc._seq=[{a:0,b:0,d:ph[0]*dur,l:lb[0],m:m[0]},{a:0,b:1,d:ph[1]*dur,l:lb[1],m:m[1]},{a:1,b:1,d:ph[2]*dur,l:lb[2],m:m[2]},{a:1,b:0,d:ph[3]*dur,l:lb[3],m:m[3]}];}
  sc._tot=sc._seq.reduce((x,s)=>x+s.d,0);
  sc._lv=sc.lv||sc._K.map((_,i)=>i===0?0:1);
  return sc._seq;
}
const ease=x=>(1-Math.cos(Math.PI*x))/2;
/* stato all'istante t (secondi): posa, fase, livello 0-1 lungo il movimento */
function at(sc,t){
  const seq=seqOf(sc);let x=((t%sc._tot)+sc._tot)%sc._tot,i=0;
  while(i<seq.length-1&&x>seq[i].d){x-=seq[i].d;i++;}
  const s=seq[i],u=s.a===s.b?0:ease(Math.min(1,x/(s.d||1)));
  return {P:mix(sc._K[s.a],sc._K[s.b],u),lab:s.l,m:s.m??1,lv:lerp(sc._lv[s.a],sc._lv[s.b],u),i};
}
function actAt(tab,lv,m){const o={};for(const k in tab){const v=tab[k];o[k]=(Array.isArray(v)?v[0]+(v[1]-v[0])*lv:v)*(m??1);}return o;}
/* inquadratura: il riquadro che contiene l'omino in tutte le pose (calcolato una volta nel browser) */
function fit(sc){
  if(sc._box)return sc._box;seqOf(sc);
  let x0=0,y0=0,x1=240,y1=190;
  try{const s=Object.assign({},sc,{noGround:true}),el=document.createElementNS('http://www.w3.org/2000/svg','svg');
    el.setAttribute('viewBox','0 0 240 190');el.setAttribute('style','position:absolute;left:-9999px;top:0;width:240px;height:190px');
    el.innerHTML=sc._K.map(P=>'<g>'+figure(s,P,{})+'</g>').join('');document.body.appendChild(el);
    x0=y0=1e9;x1=y1=-1e9;el.querySelectorAll('svg>g').forEach(g=>{const b=g.getBBox();x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);x1=Math.max(x1,b.x+b.width);y1=Math.max(y1,b.y+b.height);});el.remove();
    if(!(x1>x0)){x0=0;y0=0;x1=240;y1=190;}
    else if(!sc.noGround){const v=sc.view||[0,sc.oy??30,1];y1=Math.max(y1,v[1]+(GY+8)*v[2]);}
  }catch(e){x0=0;y0=0;x1=240;y1=190;}
  return sc._box=[x0-10,y0-10,x1-x0+20,y1-y0+20];
}
function vb(sc,asp){let [x,y,w,h]=fit(sc);if(w/h<asp){const n=h*asp;x-=(n-w)/2;w=n;}else if(w/h>asp*1.6){const n=w/(asp*1.6);y-=(n-h)/2;h=n;}return [x,y,w,h].map(n=>n.toFixed(1)).join(' ');}
function svg(sc,tab,t,asp){const st=at(sc,t);return '<svg viewBox="'+vb(sc,asp||1.25)+'" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">'+figure(sc,st.P,actAt(tab,st.lv,st.m))+'</svg>';}
Object.assign(OM,{figure,at,actAt,svg,mcol,seqOf,vb});
})();

/* ---------- 🕺 omino animato: esercizi del programma ---------- */
const LB={
  push:[['Braccia tese','Discesa · eccentrica','In basso','Spinta · concentrica'],[.9,.85,1,1]],
  pull:[['Braccia tese','Tirata · concentrica','In alto','Discesa · eccentrica'],[.9,1,1,.85]],
  lift:[['Partenza','Sollevamento · concentrica','Tenuta in alto','Discesa · eccentrica'],[.9,1,1,.85]],
  sq:[['In piedi','Discesa · eccentrica','In basso','Risalita · concentrica'],[.9,.85,1,1]]
};
const lb=(k,over)=>{const x=LB[k];return {lab:over||x[0],m:x[1]};};
const BAR={oy:12,noGround:true,pf:.55,props:[{t:'bar'}]};
const PULL_A={hip:[120,108],t:-90,hand:[122,12],foot:[106,155]};
const PULL_B={hip:[96,69.3],t:-80,hd:-10,hand:[122,12],foot:[82,118]};
const C2B_B={hip:[98,61.3],t:-80,hd:-10,hand:[122,12],foot:[84,110]};
const BENCH={cf:-1,eb:-1,kb:1,props:[{t:'bench',x:50,w:100,y:100}]};
const INCL={props:[{t:'seg',pts:[[91,111],[62,70]],w:7},{t:'seg',pts:[[84,113],[126,113]],w:6},{t:'post',x:104,y:114}]};
const MUK=[{hip:[118,176],t:-90,hand:[122,80],foot:[106,230]},{hip:[98,132],t:-75,hd:-10,hand:[122,80],foot:[96,188]},{hip:[105,110],t:-60,hd:10,hand:[122,80],foot:[98,168]},{hip:[118,79],t:-82,hand:[122,80],foot:[108,138]}];
const MU={view:[26,0,.78],noGround:true,pf:.55,props:[{t:'post',x:196,y:80,to:236},{t:'seg',pts:[[122,80],[196,80]],w:3.5,c:'#9fb0c0'},{t:'hbar',x:122,y:80}],K:MUK,lv:[0,.7,1,.8]};
const SCN={
 bench:Object.assign({A:{hip:[80,94],t:0,hand:[126,46],foot:[52,140]},B:{hip:[80,94],t:0,hand:[124,80],foot:[52,140]},load:'bb'},BENCH,lb('push',['Braccia tese','Discesa al petto · eccentrica','Bilanciere al petto','Spinta · concentrica'])),
 incline:Object.assign({A:{hip:[100,104],t:-125,hand:[82,18],foot:[150,140]},B:{hip:[100,104],t:-125,hand:[92,58],foot:[150,140]},load:'db'},INCL,lb('push',['Braccia tese','Discesa · eccentrica','Manubri al petto','Spinta · concentrica'])),
 ohp:Object.assign({oy:44,A:{hip:[118,72],t:-90,hand:[131,30],foot:[122,140]},B:{hip:[118,72],t:-90,hd:-4,hand:[121,-23],foot:[122,140]},load:'bb'},lb('lift',['Bilanciere alle spalle','Spinta · concentrica','Braccia tese in alto','Discesa · eccentrica'])),
 lateral:Object.assign({A:{hip:[118,72],t:-90,hand:[121,75],foot:[122,140]},B:{hip:[118,72],t:-90,hand:[160,34],foot:[122,140]},load:'db'},lb('lift',['Braccia lungo i fianchi','Apri di lato fino alle spalle','Pausa in alto','Discesa lenta · eccentrica'])),
 skull:Object.assign({A:{hip:[80,94],t:0,hand:[128,46],foot:[52,140]},B:{hip:[80,94],t:0,hand:[146,82],foot:[52,140]},load:'bb'},BENCH,lb('push',['Braccia tese','Discesa verso la fronte · eccentrica','In basso','Estensione · concentrica'])),
 bsquat:Object.assign({eb:-1,A:{hip:[120,72],t:-90,hand:[113,24],foot:[124,140],foot2:[118,140]},B:{hip:[100,110],t:-60,hand:[116,68],foot:[124,140],foot2:[118,140]},load:'bb'},lb('sq')),
 rdl:Object.assign({A:{hip:[118,72],t:-90,hand:[121,75],foot:[122,140]},B:{hip:[104,78],t:-18,hd:5,hand:[149,112],foot:[122,140]},load:'bb'},{lab:['In piedi','Discesa · anche indietro','Stiramento dei femorali','Risalita · anche avanti'],m:[.8,.85,1,1]}),
 legcurl:Object.assign({A:{hip:[96,93],t:0,hd:12,hand:[150,108],foot:[30,96]},B:{hip:[96,93],t:0,hd:12,hand:[150,108],foot:[72,56]},load:'pad',padDy:-5,props:[{t:'bench',x:40,w:120,y:100}],pf:.4},lb('lift',['Gambe tese','Flessione · concentrica','Talloni verso i glutei','Discesa · eccentrica'])),
 legext:Object.assign({A:{hip:[104,94],t:-92,hand:[110,104],foot:[140,136]},B:{hip:[104,94],t:-92,hand:[110,104],foot:[172,96]},load:'pad',props:[{t:'bench',x:70,w:60,y:100}]},lb('lift',['Ginocchia piegate','Estensione · concentrica','Contrai i quadricipiti','Discesa · eccentrica'])),
 calf:Object.assign({eb:-1,dur:2.4,A:{hip:[118,72],t:-90,hand:[113,24],foot:[124,140],pf:0},B:{hip:[118,64],t:-90,hand:[113,16],foot:[124,134],pf:.45},load:'bb'},lb('lift',['Talloni giù, stiramento','Sulle punte · concentrica','Pausa in alto','Discesa lenta'])),
 abwheel:Object.assign({dur:3.2,pf:1,A:{hip:[94,107],t:-40,hand:[133,126],foot:[57,138]},B:{hip:[119,123],t:-8,hd:-6,hand:[206,133],foot:[57,138]},load:'wheel'},{lab:['In ginocchio','Rotolata avanti · eccentrica','Massima estensione','Rientro · concentrica'],m:[.7,.9,1,1]}),
 pull:Object.assign({A:PULL_A,B:PULL_B},BAR,lb('pull',['Appeso','Tirata · concentrica','Mento sopra la sbarra','Discesa · eccentrica'])),
 wpull:Object.assign({A:PULL_A,B:PULL_B,load:'belt'},BAR,lb('pull',['Appeso con il peso','Tirata · concentrica','Mento sopra la sbarra','Discesa · eccentrica'])),
 c2b:Object.assign({A:PULL_A,B:C2B_B,dur:1.9,ph:[.3,.15,.1,.45]},BAR,lb('pull',['Appeso, corpo in hollow','Tirata esplosiva','Petto alla sbarra','Discesa controllata'])),
 hang:Object.assign({A:PULL_A,B:{hip:[121,109],t:-91,hand:[122,12],foot:[108,156]},dur:4,lab:['Sospensione','Sospensione','Sospensione','Sospensione'],m:[1,1,1,1]},BAR),
 bbrow:Object.assign({A:{hip:[100,76],t:-25,hand:[143,106],foot:[118,140]},B:{hip:[100,76],t:-25,hand:[124,84],foot:[118,140]},load:'bb'},lb('pull',['Braccia tese','Tirata · concentrica','Bilanciere all’addome','Discesa · eccentrica'])),
 dbrow:Object.assign({A:{hip:[100,80],t:-8,hand:[143,121],hand2:[152,121],foot:[72,140],foot2:[126,140]},B:{hip:[100,80],t:-10,hand:[124,92],hand2:[152,121],foot:[72,140],foot2:[126,140]},load:'db1',props:[{t:'bench',x:132,w:62,y:118}]},lb('pull',['Braccio teso','Tirata · gomito verso l’anca','Manubrio al fianco','Discesa · eccentrica'])),
 sapd:Object.assign({oy:38,A:{hip:[112,72],t:-80,hand:[159,-2],foot:[124,140]},B:{hip:[112,72],t:-80,hand:[126,74],foot:[124,140]},load:'band',anchor:[212,-8],props:[{t:'post',x:216,y:-20},{t:'anchor',x:212,y:-8}]},lb('lift',['Braccia in alto','Braccia verso le cosce · concentrica','Contrai i dorsali','Ritorno · eccentrica'])),
 facepull:Object.assign({A:{hip:[118,72],t:-90,hand:[167,24],foot:[124,140]},B:{hip:[118,72],t:-92,hand:[134,10],foot:[124,140]},load:'band',anchor:[212,22],props:[{t:'post',x:216,y:-30},{t:'anchor',x:212,y:22}]},lb('pull',['Braccia tese avanti','Tirata verso il viso','Gomiti alti, scapole strette','Ritorno · eccentrica'])),
 curl:Object.assign({A:{hip:[118,72],t:-90,hand:[121,75],foot:[122,140]},B:{hip:[118,72],t:-90,hand:[140,34],foot:[122,140]},load:'bb'},lb('lift',['Braccia tese','Flessione · concentrica','Contrai in alto','Discesa · eccentrica'])),
 hammer:Object.assign({A:{hip:[118,72],t:-90,hand:[121,75],foot:[122,140]},B:{hip:[118,72],t:-90,hand:[140,34],foot:[122,140]},load:'db'},lb('lift',['Braccia tese, presa neutra','Flessione · concentrica','Contrai in alto','Discesa · eccentrica'])),
 icurl:Object.assign({A:{hip:[104,100],t:-115,hand:[86,108],foot:[150,140]},B:{hip:[104,100],t:-115,hand:[104,66],foot:[150,140]},load:'db',props:[{t:'seg',pts:[[96,108],[76,63]],w:7},{t:'seg',pts:[[88,110],[128,110]],w:6},{t:'post',x:106,y:111}]},lb('lift',['Braccia tese, stiramento','Flessione · concentrica','Contrai in alto','Discesa lenta · eccentrica'])),
 dip:Object.assign({noGround:true,oy:22,kb:-1,A:{hip:[112,82],t:-80,hand:[126,84],foot:[96,138]},B:{hip:[111,104],t:-60,hand:[126,84],foot:[92,156]},props:[{t:'post',x:190,y:84,to:160},{t:'seg',pts:[[126,84],[190,84]],w:3.5,c:'#9fb0c0'},{t:'hbar',x:126,y:84}],pf:.55},lb('push',['Braccia tese sopra la sbarra','Discesa · eccentrica','In basso','Spinta · concentrica'])),
 mu:Object.assign({},MU,{seq:[{a:0,b:0,d:.5,l:'Appeso, corpo in hollow',m:.8},{a:0,b:1,d:.6,l:'Tirata esplosiva',m:1},{a:1,b:2,d:.5,l:'Transizione: petto sopra la sbarra',m:1},{a:2,b:3,d:.6,l:'Spinta fino a braccia tese',m:.9},{a:3,b:3,d:.6,l:'In alto, sopra la sbarra',m:.8},{a:3,b:0,d:1.4,l:'Discesa controllata',m:.7}]}),
 muneg:Object.assign({},MU,{seq:[{a:3,b:3,d:.7,l:'In alto, sopra la sbarra',m:.8},{a:3,b:2,d:1.6,l:'Scendi lento nella transizione',m:1},{a:2,b:1,d:1.6,l:'Controlla fino al petto',m:1},{a:1,b:0,d:1.6,l:'Discesa lenta · eccentrica',m:.9},{a:0,b:0,d:.5,l:'Appeso',m:.6},{a:0,b:3,d:1.1,l:'Torna in alto (salto o elastico)',m:.3}]}),
 trans:Object.assign({},MU,{seq:[{a:1,b:1,d:.5,l:'Petto alla sbarra',m:.9},{a:1,b:2,d:1.3,l:'Transizione lenta, gomiti stretti',m:1},{a:2,b:3,d:1,l:'Spinta fino a braccia tese',m:.9},{a:3,b:3,d:.5,l:'In alto',m:.8},{a:3,b:2,d:1.6,l:'Negativa lenta fino al dip',m:1},{a:2,b:1,d:1,l:'Ritorno sotto la sbarra',m:.8}]})
};
/* attivazione 0–1: numero = costante, [A,B] = dalla posizione di partenza a quella di arrivo */
const MACT={
 bench:{pett:[.5,1],tri:[.55,.85],delt:[.4,.8],avamb:.3,add:.3,quad:.2},
 incline:{pett:[.5,1],delt:[.5,.9],tri:[.5,.8],avamb:.3,add:.3},
 ohp:{delt:[.55,1],tri:[.4,.9],trap:[.3,.8],add:.5,glu:.35,pett:[.35,.3],avamb:.3,quad:.2},
 lateral:{delt:[.2,1],trap:[.2,.5],avamb:.2,add:.2},
 skull:{tri:[.5,1],avamb:.3,delt:.3,pett:.15},
 bsquat:{quad:[.15,1],glu:[.1,.9],fem:[.05,.4],add:[.3,.55],lomb:[.3,.6],trap:.3,polp:.25,avamb:.2},
 rdl:{fem:[.2,1],glu:[.25,.85],lomb:[.45,.8],dors:.35,trap:.45,avamb:.6,add:.3},
 legcurl:{fem:[.2,1],polp:[.2,.6],glu:.2},
 legext:{quad:[.2,1]},
 calf:{polp:[.2,1],quad:.2,trap:.3,add:.3},
 abwheel:{add:[.5,1],dors:[.25,.65],delt:[.3,.7],tri:.4,pett:[.2,.5],quad:.3,glu:.3},
 pull:{dors:[.5,1],bic:[.3,.85],trap:[.4,.8],avamb:.7,delt:[.15,.5],add:.35},
 wpull:{dors:[.6,1],bic:[.4,.9],trap:[.45,.85],avamb:.8,delt:[.2,.5],add:.45},
 c2b:{dors:[.6,1],bic:[.4,.9],trap:[.5,.9],avamb:.8,add:.6,delt:.4},
 hang:{dors:.7,avamb:1,pett:.3,delt:.4,trap:.3},
 bbrow:{dors:[.45,.95],trap:[.4,1],bic:[.3,.75],delt:[.2,.6],avamb:.5,lomb:.55,fem:.4,glu:.3,add:.35},
 dbrow:{dors:[.4,1],trap:[.4,.9],bic:[.3,.7],delt:[.2,.6],avamb:.5,add:.4},
 sapd:{dors:[.3,1],tri:.4,add:[.3,.6],delt:.3,pett:[.1,.3]},
 facepull:{delt:[.2,1],trap:[.3,1],bic:.3,avamb:.3},
 curl:{bic:[.3,1],avamb:[.4,.8],delt:.2,add:.2},
 hammer:{bic:[.3,.9],avamb:[.5,1],delt:.2,add:.2},
 icurl:{bic:[.4,1],avamb:[.4,.7]},
 dip:{tri:[.6,1],pett:[.3,.7],delt:[.35,.75],add:.3,avamb:.3},
 mu:{dors:[.3,1],bic:[.2,.8],tri:[.1,1],pett:[.1,.8],delt:[.3,.9],add:.6,avamb:.8,trap:[.3,.7]},
 muneg:{dors:[.3,1],bic:[.2,.8],tri:[.1,1],pett:[.1,.8],delt:[.3,.9],add:.6,avamb:.8,trap:[.3,.7]},
 trans:{dors:[.3,1],bic:[.2,.8],tri:[.1,1],pett:[.1,.8],delt:[.3,.9],add:.6,avamb:.8,trap:[.3,.7]}
};
const MUSN={pett:'Pettorali',delt:'Deltoidi (spalle)',tri:'Tricipiti',bic:'Bicipiti',avamb:'Avambracci e presa',dors:'Dorsali',trap:'Trapezio e romboidi',lomb:'Lombari',add:'Addome e obliqui',glu:'Glutei',quad:'Quadricipiti',fem:'Femorali',polp:'Polpacci'};
/* scheda del programma -> animazione */
const ANIM_DI={'barbell bench press':'bench','close grip bench press':'bench','bench press light':'bench','incline dumbbell press':'incline','overhead press barbell':'ohp',
 'lateral raise db band':'lateral','lateral raise pump':'lateral','lateral raise':'lateral','skull crushers db bar':'skull','back squat':'bsquat','romanian deadlift':'rdl',
 'leg curl bench attachment':'legcurl','leg extension':'legext','standing calf raise barbell':'calf','ab wheel':'abwheel','weighted pull up':'wpull','pull up easy':'pull',
 'barbell row':'bbrow','1 arm db row bench supported':'dbrow','band lat pulldown straight arm':'sapd','face pull band':'facepull','barbell curl':'curl','hammer curl db':'hammer',
 'incline db curl':'icurl','overgrip false grip hang':'hang','chest to bar pull up band if n':'c2b','explosive chest to bar pull up':'c2b','explosive pull up high pull':'c2b',
 'explosive pull up speed':'c2b','explosive pull up primer':'c2b','straight bar dip use rack bar':'dip','straight bar dip weighted if p':'dip','straight bar dip':'dip','straight bar dip easy':'dip',
 'banded bar muscle up transition':'trans','transition drill band slow ne':'trans','banded bar muscle up attempts':'mu','banded muscle up attempts':'mu','muscle up attempts':'mu','eccentric bar muscle up negati':'muneg'};
/* ---------- 🔥 riscaldamento: esercizi (pose dalla Scheda corpo libero) ---------- */
const W_PLANK={hip:[105.4,125.2],t:-14.1,hand:[174,140],foot:[46,140]},W_QUAD={hip:[110,106],t:-19,hand:[155,140],foot:[76,140]};
Object.assign(SCN,{
 w_circle:{oy:44,K:[{hip:[118,72],t:-90,hand:[118,-24],hand2:[118,76],foot:[122,140]},{hip:[118,72],t:-90,hand:[167,24],hand2:[69,28],foot:[122,140]},{hip:[118,72],t:-90,hand:[121,76],hand2:[118,-24],foot:[122,140]},{hip:[118,72],t:-90,hand:[69,28],hand2:[167,24],foot:[122,140]}],lv:[1,.7,.4,.7],
   seq:[{a:0,b:1,d:.45,l:'Cerchi ampi con le braccia'},{a:1,b:2,d:.45,l:'Cerchi ampi con le braccia'},{a:2,b:3,d:.45,l:'Cerchi ampi con le braccia'},{a:3,b:0,d:.45,l:'Cerchi ampi con le braccia'}]},
 w_catcow:{pf:1,A:Object.assign({},W_QUAD,{hd:-40,arch:12}),B:Object.assign({},W_QUAD,{hip:[110,104],t:-21,hd:60,arch:-13}),dur:4,ph:[.1,.4,.1,.4],lab:['Mucca · inspira','Passaggio','Gatto · espira','Passaggio'],m:[1,1,1,1]},
 w_yraise:{pf:1,A:{hip:[110,131],t:0,hand:[204,129],foot:[42,134]},B:{hip:[110,131],t:-6,hd:-10,hand:[197,106],foot:[42,134]},dur:3,ph:[.15,.25,.35,.25],lab:['Braccia a terra','Solleva le braccia','Tieni 2 secondi','Scendi piano'],m:[.9,1,1,.85]},
 w_wgs:{A:{hip:[118,112],t:-25,hand:[155,140],hand2:[158,140],foot:[165,140],foot2:[60,140]},B:{hip:[118,112],t:-25,hd:-40,hand:[155,140],hand2:[166,44],foot:[165,140],foot2:[60,140]},eb2:-1,dur:4,lab:['Affondo, mani a terra','Ruota il busto','Braccio al cielo','Ritorno'],m:[1,1,1,1]},
 w_push:{A:{hip:[119,110],t:-26,hand:[161,140],foot:[58,140]},B:{hip:[127.3,123],t:-13.8,hand:[161,140],foot:[58,140]},dur:3.2,ph:[.1,.45,.1,.35],lab:['Braccia tese','Discesa lenta (3 s)','In basso','Spinta'],m:[.9,.85,1,1]},
 w_pike:{A:{hip:[118,80],t:40.6,hand:[188,140],foot:[85,140]},B:{hip:[124,84],t:50,hand:[188,140],foot:[85,140]},eb:-1,lab:['Braccia tese','Discesa · eccentrica','Testa vicino a terra','Spinta · concentrica'],m:[.9,.85,1,1]},
 w_squat:{A:{hip:[120,72],t:-90,hand:[168,30],foot:[124,140],foot2:[118,140]},B:{hip:[100,110],t:-60,hand:[170,74],foot:[124,140],foot2:[118,140]},dur:3.2,lab:['In piedi','Discesa lenta','In basso','Risalita'],m:[.9,.85,1,1]},
 w_lunge:{A:{hip:[120,72],t:-90,hand:[124,120],foot:[122,140],foot2:[118,140]},B:{hip:[118,105],t:-90,hand:[122,150],foot:[160,140],foot2:[75,140]},lab:['In piedi','Passo avanti e giù','Ginocchio vicino a terra','Ritorno'],m:[.9,.85,1,1]},
 w_hipflex:{pf:0,pf2:.9,A:{hip:[110,107],t:-90,hand:[140,100],foot:[160,140],foot2:[66,140]},B:{hip:[122,112],t:-95,hd:-10,hand:[114,17],foot:[160,140],foot2:[66,140]},dur:4.5,ph:[.1,.3,.35,.25],lab:['Affondo basso','Bacino avanti, braccia su','Allungamento','Ritorno'],m:[1,1,1,1]},
 w_fold:{A:{hip:[120,72],t:-90,hand:[122,75],foot:[124,140]},B:{hip:[112,74],t:20,hd:15,hand:[156,140],foot:[124,140]},dur:4.5,ph:[.1,.3,.35,.25],lab:['In piedi','Piegati dalle anche','Allungamento','Risali lentamente'],m:[1,1,1,1]},
 w_bridge:{A:{hip:[116,134],t:180,hd:15,hand:[118,139],foot:[150,140],foot2:[150,140]},B:{hip:[112,112],t:151,hd:49,hand:[118,139],foot:[150,140],foot2:[150,140]},dur:2.8,ph:[.15,.3,.25,.3],lab:['Supino, piedi a terra','Spingi con i talloni','Bacino alto, stringi i glutei','Scendi piano'],m:[.9,1,1,.85]},
 w_deadbug:{pf:.3,cf:-1,A:{hip:[100,132],t:0,hd:-10,hand:[146,84],foot:[66,98]},B:{hip:[100,132],t:0,hd:-10,hand:[146,84],hand2:[192,126],foot:[66,98],foot2:[36,126]},kb:1,dur:3,lab:['Tavolino','Distendi braccio e gamba opposti','Tenuta in fondo','Ritorno al tavolino'],m:[.9,1,1,.9]},
 w_scap:Object.assign({A:{hip:[120,110],t:-90,hand:[122,12],foot:[106,157]},B:{hip:[120,104],t:-90,hand:[122,12],foot:[106,151]},dur:2.2,lab:['Appeso passivo','Scapole giù e indietro','Scapole attive','Rilascio controllato'],m:[.8,1,1,.9]},BAR),
 w_hang:Object.assign({A:PULL_A,B:{hip:[121,109],t:-91,hand:[122,12],foot:[108,156]},dur:4,lab:['Sospensione, spalle rilassate','Sospensione, spalle rilassate','Sospensione, spalle rilassate','Sospensione, spalle rilassate'],m:[1,1,1,1]},BAR),
 w_child:{pf:1,A:W_QUAD,B:{hip:[88,112],t:15,hd:10,hand:[180,138],foot:[80,140]},dur:5,ph:[.1,.3,.35,.25],lab:['Quattro zampe','Glutei verso i talloni','Allungamento','Ritorno'],m:[1,1,1,1]},
 w_hollow:{pf:1,cf:-1,A:{hip:[110,134],t:-20,hd:-5,hand:[200,105],foot:[45,120]},B:{hip:[110,134],t:-24,hd:-5,hand:[198,98],foot:[46,116]},dur:4,lab:['Tenuta isometrica','Tenuta isometrica','Tenuta isometrica','Tenuta isometrica'],m:[1,1,1,1]}
});
Object.assign(MACT,{
 w_circle:{delt:[.2,.6],trap:.3,pett:.2,dors:.2},
 w_catcow:{lomb:[.6,.3],add:[.3,.5],trap:[.2,.6],dors:[.2,.5]},
 w_yraise:{delt:[.2,.85],trap:[.25,1],lomb:[.3,.5],dors:.2,glu:.2},
 w_wgs:{quad:.55,glu:.5,add:[.2,.5],pett:[.2,.8],delt:[.2,.6],fem:.4},
 w_push:{pett:[.45,.8],tri:[.5,.7],delt:[.35,.6],add:.4,glu:.25,quad:.25},
 w_pike:{delt:[.5,.8],tri:[.5,.7],trap:[.3,.5],add:.3},
 w_squat:{quad:[.1,.7],glu:[.1,.6],fem:[.05,.3],add:.3,lomb:.25},
 w_lunge:{quad:[.1,.7],glu:[.1,.65],fem:[.05,.35],add:.3,polp:.25},
 w_hipflex:{quad:[.4,.9],add:[.2,.5],glu:.35,dors:[0,.5],pett:[0,.3]},
 w_fold:{fem:[.1,1],polp:[.05,.7],lomb:[.1,.6],glu:[.05,.4]},
 w_bridge:{glu:[.2,.8],fem:[.2,.6],lomb:[.2,.4],add:.3},
 w_deadbug:{add:[.6,.85],quad:[.3,.5],delt:.3},
 w_scap:{trap:[.3,.95],dors:[.3,.6],avamb:.7,delt:.2,add:.3},
 w_hang:{dors:.6,avamb:.8,pett:.3,delt:.4,trap:.3},
 w_child:{dors:[.3,.9],lomb:[.2,.8],glu:[.2,.5],delt:[.2,.5],trap:[.2,.5],quad:[.2,.4]},
 w_hollow:{add:[.85,.95],quad:.4,delt:.25,pett:.15}
});
/* esercizi del riscaldamento: [nome, a cosa serve, come si fa, punti chiave] */
const WEX={
 w_circle:['Cerchi con le braccia','Scalda l’articolazione della spalla e porta sangue a petto e dorso.','In piedi, braccia tese. Disegna cerchi ampi e lenti: 15 secondi in avanti, 15 indietro.',['Braccia tese, movimento ampio','Spalle lontane dalle orecchie','Respira normalmente']],
 w_catcow:['Gatto-mucca','Mobilizza tutta la colonna prima di caricarla.','A quattro zampe, mani sotto le spalle e ginocchia sotto le anche. Inspirando abbassa la pancia e alza lo sguardo (mucca); espirando arrotonda la schiena e porta il mento al petto (gatto).',['Muovi una vertebra alla volta','Segui il respiro','Cerca ampiezza, mai dolore']],
 w_yraise:['Alzate a Y a terra','Attiva la parte posteriore delle spalle e il trapezio basso, che proteggono la spalla nelle spinte e nelle trazioni.','A pancia in giù, braccia tese avanti a formare una Y, pollici in alto. Solleva le braccia da terra, tieni 2 secondi e scendi.',['Abbassa le scapole prima di alzare','Pollici verso il soffitto','Fronte vicina al pavimento']],
 w_wgs:['World’s greatest stretch','Apre in un solo esercizio anche, torace e dorsale.','In affondo profondo, appoggia a terra la mano opposta alla gamba avanti. Ruota il busto aprendo l’altro braccio verso il soffitto e segui la mano con lo sguardo. Torna giù e cambia lato.',['Gamba dietro tesa','Ruota dal torace, non dalla lombare','2–3 secondi per posizione']],
 w_push:['Piegamenti lenti','Scaldano petto, spalle e tricipiti con lo stesso movimento della panca.','Mani poco più larghe delle spalle, corpo in linea. Scendi in 3 secondi fino a sfiorare il pavimento e risali.',['Gomiti a circa 45° dal busto','Addome e glutei contratti','Niente fatica: è solo riscaldamento']],
 w_pike:['Pike push-up leggeri','Preparano le spalle alle spinte sopra la testa.','Bacino alto, corpo a V rovesciata. Piega poco i gomiti portando la testa verso il pavimento e risali.',['Movimento ridotto','Gomiti indietro, non aperti','Lento e controllato']],
 w_squat:['Squat a corpo libero lenti','Scaldano ginocchia, anche e caviglie prima dello squat con il bilanciere.','Piedi alla larghezza delle spalle, punte un po’ in fuori. Scendi lentamente portando il bacino indietro, fino alle cosce parallele, e risali.',['Talloni sempre a terra','Ginocchia nella direzione delle punte','Petto alto']],
 w_lunge:['Affondi alternati','Allungano i flessori dell’anca e attivano glutei e quadricipiti.','Fai un passo lungo in avanti e scendi finché il ginocchio dietro sfiora il pavimento. Torna su e cambia gamba.',['Busto dritto','Ginocchio avanti sopra il piede','Passo lungo']],
 w_hipflex:['Allungamento flessori dell’anca','Libera le anche, che restano rigide stando seduti, per uno squat più profondo.','In affondo con il ginocchio dietro a terra. Contrai il gluteo della gamba dietro e porta il bacino in avanti; alza le braccia per aumentare l’allungamento. 30 secondi per lato.',['Bacino in retroversione','Busto dritto','Asciugamano sotto il ginocchio']],
 w_fold:['Allungamento posteriori','Prepara femorali e polpacci, soprattutto prima dello stacco rumeno.','In piedi, piega il busto in avanti partendo dalle anche con la schiena dritta, finché senti tirare dietro le cosce. A ogni espirazione scendi un po’ di più.',['Piega dalle anche, non dalla schiena','Ginocchia morbide se serve','Non molleggiare']],
 w_bridge:['Ponte glutei','Attiva i glutei prima di squat e stacchi.','Supino, piedi a terra vicino ai glutei. Spingi con i talloni e solleva il bacino fino ad allineare spalle, anche e ginocchia, poi scendi.',['Spingi con i talloni','Stringi i glutei in alto','Non inarcare la schiena']],
 w_deadbug:['Dead bug','Accende il core profondo e insegna a tenere la schiena ferma sotto carico.','Supino, braccia verso il soffitto e ginocchia a 90° sopra le anche. Distendi braccio e gamba opposti verso terra senza staccare la lombare, torna e cambia lato.',['Lombare schiacciata a terra','Espira mentre distendi','Lento']],
 w_scap:['Scapular pull-up','Attiva le scapole: è la base di trazioni e muscle-up.','Appeso a braccia tese, senza piegare i gomiti, abbassa e avvicina le scapole: il corpo sale di pochi centimetri. Poi torna giù.',['Braccia sempre tese','Il movimento parte dalle scapole','Lento e controllato']],
 w_hang:['Sospensione alla sbarra','Allunga spalle e dorsali e scalda la presa.','Appeso alla sbarra a braccia tese, spalle rilassate: lascia che il peso allunghi spalle e schiena.',['Respira lentamente','Se la presa cede, scendi e riprendi','Gambe rilassate']],
 w_child:['Posizione del bambino','Allunga dorsali e zona lombare prima delle tirate.','Da quattro zampe porta i glutei sui talloni e allunga le braccia avanti a terra. Appoggia la fronte e respira lentamente.',['Ginocchia larghe se l’anca è rigida','Spingi le mani lontano','Respira “nella schiena”']],
 w_hollow:['Hollow body hold','Accende l’addome e la tensione del corpo che servono nel muscle-up.','Supino, schiaccia la zona lombare a terra e solleva spalle e gambe tese, braccia sopra la testa: il corpo forma una “banana”. 2 tenute da 20 secondi.',['La lombare non si stacca','Gambe più alte se la schiena si inarca','Respiri corti']]
};
/* il riscaldamento di ogni tipo di sessione: [esercizio, quanto, secondi] (~5 minuti) */
const WU={
 push:{t:'Spalle, petto e tricipiti',v:[['w_circle','30 s',30],['w_catcow','40 s',40],['w_yraise','10 ripetizioni',40],['w_wgs','2 per lato',60],['w_push','8–10 lenti',45],['w_pike','6 ripetizioni',30],[null,'2 serie',55]],
   av:'Prima del primo esercizio col bilanciere: 10 ripetizioni con il bilanciere vuoto (o il 40% del carico), poi 5 al 60%.'},
 lower:{t:'Anche, gambe e core',v:[['w_squat','10 lenti',40],['w_lunge','6 per gamba',45],['w_hipflex','30 s per lato',60],['w_fold','30 s',30],['w_bridge','12 ripetizioni',40],['w_deadbug','8 per lato',40],[null,'2 serie',55]],
   av:'Prima dello squat: 10 ripetizioni con il bilanciere vuoto, poi 5 al 60% del carico di lavoro.'},
 pull:{t:'Spalle, scapole e dorso',v:[['w_circle','30 s',30],['w_catcow','40 s',40],['w_hang','30 s',30],['w_scap','8 ripetizioni',40],['w_yraise','10 ripetizioni',40],['w_child','40 s',40],[null,'1–2 serie',60]],
   av:'Prima delle trazioni con il peso: 1–2 serie da 3–5 trazioni a corpo libero, lontano dalla fatica.'},
 mu:{t:'Spalle, presa e core per il muscle-up',v:[['w_circle','30 s',30],['w_catcow','30 s',30],['w_hang','30 s',30],['w_scap','8 ripetizioni',40],['w_hollow','2 × 20 s',50],['w_push','10 lenti',40],[null,'3 + 3',60]],
   av:'3 trazioni veloci e facili e 3 dip lenti a corpo libero, con recupero completo.'}
};
const wuTipo=tit=>/lower|leg/i.test(tit)?'lower':/muscle/i.test(tit)?'mu':/pull/i.test(tit)?'pull':'push';
function animOf(scheda,nome){
  if(ANIM_DI[scheda])return ANIM_DI[scheda];
  const n=(nome||scheda||'').toLowerCase();
  const re=[[/muscle/, 'mu'],[/dip/,'dip'],[/pull.?up|chin/,'pull'],[/bench|press.*chest/,'bench'],[/overhead|ohp|military/,'ohp'],[/lateral/,'lateral'],[/squat/,'bsquat'],[/deadlift|rdl/,'rdl'],[/row/,'bbrow'],[/curl/,'curl'],[/hang/,'hang']];
  for(const [r,k] of re)if(r.test(n))return k;
  return null;
}

/* ---------- stile della sezione (stessi colori e forme del resto dell'app) ---------- */
(()=>{if(document.getElementById('gx-css'))return;const st=document.createElement('style');st.id='gx-css';st.textContent=`
.gx-exh{display:flex;align-items:center;gap:12px}
.gx-th{width:64px;height:51px;flex:none;border-radius:12px;background:var(--page);border:1px solid var(--line);overflow:hidden;display:block}
.gx-th svg{width:100%;height:100%;display:block}
.gx-ext{flex:1}
.gx-ext b{display:block;font:700 16px Sora,Inter,sans-serif;line-height:1.25}
.gx-ext span{display:block;font-size:13px;color:var(--muted);margin-top:2px}
.gx-ext span em{font-style:normal;color:var(--ok)}
.gx-exec{flex:none;display:inline-flex;align-items:center;gap:4px;min-height:36px;padding:6px 9px;border-radius:10px;background:var(--sea2);color:var(--sea);font-weight:700;font-size:12px;text-decoration:none}
.gx-note{margin:12px -16px 0;padding:8px 16px;background:var(--sun2);color:var(--sun);font-size:13px;font-weight:600;border-top:1px solid #6b5520;border-bottom:1px solid #6b5520}
.gx-tab{margin-top:10px}
.gx-row{display:grid;grid-template-columns:32px minmax(0,1fr) 64px 56px 42px;gap:6px;align-items:center}
.gx-hd{font-size:12px;font-weight:700;color:var(--muted);text-align:center;padding:4px 0}
.gx-hd span:first-child{text-align:left}
.gx-set{padding:4px 0;border-radius:12px;transition:background .15s}
.gx-set.ok{background:var(--okbg)}
.gx-n{width:30px;height:30px;border-radius:9px;background:var(--page);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px}
.gx-set.ok .gx-n{background:transparent;color:var(--ok)}
.gx-prev{border:0;background:none;color:var(--muted);font-size:13px;text-align:center;padding:6px 0;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gx-in{width:100%;height:38px;border-radius:10px;border:1.5px solid var(--line);background:var(--page);text-align:center;font-weight:700;font-size:16px;padding:0 2px}
.gx-in:focus{outline:none;border-color:var(--sea)}
.gx-in::placeholder{color:#5f6f7d;font-weight:600}
.gx-set.ok .gx-in{border-color:transparent;background:transparent;color:var(--ok)}
.gx-ck{width:42px;height:38px;border-radius:10px;border:1.5px solid var(--line);background:var(--page);font-size:18px;font-weight:800;color:var(--muted);cursor:pointer}
.gx-set.ok .gx-ck{background:var(--ok);border-color:var(--ok);color:#06201b}
.gx-rest{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;padding:3px 0;cursor:pointer;color:var(--sea);font-weight:700;font-size:13px}
.gx-rest i{flex:1;height:4px;border-radius:99px;background:var(--sea2);position:relative;overflow:hidden}
.gx-rest i b{position:absolute;inset:0 auto 0 0;width:0;background:var(--sea);border-radius:99px}
.gx-rest.on{color:var(--sun)}
.gx-rest.on i b{background:var(--sun)}
.gx-rest.done{color:var(--muted);font-weight:600}
.gx-add{display:flex;gap:8px;margin-top:6px}
.gx-add button{flex:1;min-height:40px;border-radius:12px;border:1.5px solid var(--line);background:var(--page);font-weight:700;font-size:14px;cursor:pointer}
.gx-add button.rm{flex:none;width:44px;color:var(--muted)}
.gx-cmp{font-size:13px;color:var(--sea);margin-top:8px;min-height:1em}
.gx-ex details summary{font-size:13px;padding:8px 0 0}
.gx-sess{display:flex;align-items:center;gap:12px}
.gx-sess .tx{flex:1}
.gx-clock{font:700 26px Sora,Inter,sans-serif;font-variant-numeric:tabular-nums;line-height:1.1}
.btn.gx-go{background:var(--ok);color:#06201b}
.gx-rb{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(12px + env(safe-area-inset-bottom));width:min(608px,calc(100% - 24px));background:var(--card2);border:1.5px solid var(--sun);border-radius:18px;padding:10px 12px;z-index:9;box-shadow:0 10px 30px rgba(0,0,0,.45);display:none}
.gx-rb.on{display:block}
.gx-rb .r1{display:flex;align-items:center;gap:8px}
.gx-rb .t{font:700 28px Sora,Inter,sans-serif;font-variant-numeric:tabular-nums;min-width:78px;color:var(--sun)}
.gx-rb .l{flex:1;font-size:12px;color:var(--muted);line-height:1.3}
.gx-rb .l b{display:block;color:var(--ink);font-size:13px}
.gx-rb button{min-width:44px;height:40px;border-radius:12px;border:1.5px solid var(--line);background:var(--page);font-weight:700;font-size:13px;cursor:pointer;padding:0 8px}
.gx-rb button.sk{background:var(--sun);border-color:var(--sun);color:#2b1d00}
.gx-rb .m{height:5px;border-radius:99px;background:var(--line);margin-top:8px;overflow:hidden}
.gx-rb .m i{display:block;height:100%;background:var(--sun);border-radius:99px}
body.gx-resting .wrap{padding-bottom:130px}
/* con la barra delle sezioni in basso (#tabbar) il recupero sta sopra di lei */
body:has(#tabbar) .gx-rb{bottom:calc(92px + env(safe-area-inset-bottom))}
body.gx-resting:has(#tabbar) .wrap{padding-bottom:calc(210px + env(safe-area-inset-bottom))}
.gx-calbtn{width:44px;height:44px;flex:none;border-radius:50%;border:1.5px solid var(--line);background:var(--bg);display:flex;align-items:center;justify-content:center;font-size:21px;text-decoration:none}
.gx-calbtn:active{background:var(--card2)}
.gx-wu summary{list-style:none;display:flex;align-items:center;gap:10px;cursor:pointer}
.gx-wu summary::-webkit-details-marker{display:none}
.gx-wu summary .tx{flex:1}
.gx-wu summary .tx b{display:block;font:700 16px Sora,Inter,sans-serif}
.gx-wu summary .tx span{display:block;font-size:13px;color:var(--muted)}
.gx-wu summary::after{content:'▾';color:var(--muted);font-size:18px}
.gx-wu[open] summary::after{content:'▴'}
.gx-wi{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line)}
.gx-wi:first-of-type{margin-top:10px}
.gx-wi .gx-th{width:56px;height:44px}
.gx-wi .tx{flex:1}
.gx-wi .tx b{display:block;font-weight:600;font-size:15px;line-height:1.3}
.gx-wi .tx span{display:block;font-size:13px;color:var(--muted)}
.gx-wi .ic{width:56px;height:44px;flex:none;border-radius:12px;background:var(--page);border:1px solid var(--line);display:flex;align-items:center;justify-content:center;font-size:22px}
.gx-wi.ok .tx b{color:var(--muted);text-decoration:line-through;text-decoration-color:#6b7a87}
.gx-wi .gx-ck{flex:none}
.gx-wi.ok .gx-ck{background:var(--ok);border-color:var(--ok);color:#06201b}
.gx-wg{margin-top:12px;border:1.5px solid var(--sun);border-radius:16px;overflow:hidden;background:var(--page)}
.gx-wg .gx-stage{border:0;border-radius:0;margin:0}
.gx-wg .in{padding:12px}
.gx-wg .r1{display:flex;align-items:center;gap:10px}
.gx-wg .r1 .tx{flex:1}
.gx-wg .r1 b{display:block;font:700 17px Sora,Inter,sans-serif}
.gx-wg .r1 span{display:block;font-size:13px;color:var(--muted)}
.gx-wg .cd{font:700 34px Sora,Inter,sans-serif;color:var(--sun);font-variant-numeric:tabular-nums}
.gx-wg .bt{display:flex;gap:8px;margin-top:10px}
.gx-wg .bt .btn{flex:1;min-height:42px;padding:8px}
.gx-wg .how{font-size:13px;color:var(--muted);margin-top:8px}
.gx-wg .m{height:5px;border-radius:99px;background:var(--line);margin-top:10px;overflow:hidden}
.gx-wg .m i{display:block;height:100%;background:var(--sun)}
.gx-del{display:block;width:100%;margin-top:10px;background:none;border:0;color:var(--red);font-weight:600;font-size:14px;cursor:pointer;padding:6px}
.gx-cal{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;text-align:center;font-size:13px}
.gx-cal .dw{color:var(--muted);font-size:11px;font-weight:700;padding-bottom:2px}
.gx-cal button{aspect-ratio:1;border-radius:10px;border:1.5px solid transparent;background:var(--page);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:0;font-size:13px;font-weight:600}
.gx-cal button i{font-style:normal;font-size:9px;font-weight:700;line-height:1;color:var(--muted);height:9px}
.gx-cal button.plan{border-color:var(--sea2)}
.gx-cal button.plan i{color:var(--sea)}
.gx-cal button.done{background:var(--ok);border-color:var(--ok);color:#06201b}
.gx-cal button.done i{color:#06201b}
.gx-cal button.part{background:var(--sun2);border-color:#6b5520;color:var(--sun)}
.gx-cal button.part i{color:var(--sun)}
.gx-cal button.miss{border-color:#5a2a25}
.gx-cal button.skip{background:var(--page);color:var(--muted);border-style:dashed;border-color:var(--line)}
.gx-cal button.skip i{color:var(--muted)}
.gx-cal button.t{outline:2px solid var(--ink);outline-offset:-2px}
.gx-cal button.sel{box-shadow:0 0 0 3px var(--sea)}
.gx-cal button.fut{opacity:.6}
.gx-lg{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--muted);margin-top:10px}
.gx-lg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px;border:1.5px solid var(--line)}
.gx-acts{display:flex;flex-direction:column;gap:8px;margin-top:12px}
.gx-mvl{border:0;background:var(--sea2);color:var(--sea);font-weight:700;font-size:12px;letter-spacing:0;text-transform:none;border-radius:999px;padding:5px 10px;cursor:pointer;flex:none}
.gx-mvp{margin-top:12px;padding:12px;border-radius:14px;background:var(--page);border:1.5px solid var(--sea)}
.gx-mvd{display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin-top:10px}
.gx-mvd button{min-height:62px;border-radius:10px;border:1.5px solid var(--line);background:var(--card);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:2px;font-size:12px}
.gx-mvd button b{font-size:15px}
.gx-mvd button i{font-style:normal;font-size:10px;font-weight:700;color:var(--sea);min-height:12px}
.gx-mvd button.cur{border-color:var(--sun);background:var(--sun2);color:var(--sun);cursor:default}
.gx-mvd button.cur i{color:var(--sun)}
.gx-mvd button.std{border-style:dashed}
.gx-stage{position:relative;padding:0;overflow:hidden;background:radial-gradient(ellipse at 50% 30%,#1d3340,var(--card))}
.gx-stage svg{display:block;width:100%;height:auto;max-height:360px;margin:0 auto}
.gx-ph{position:absolute;left:10px;top:10px;font-size:12px;font-weight:700;background:rgba(13,21,29,.8);border:1px solid var(--line);border-radius:8px;padding:3px 8px}
.gx-ctl{display:flex;justify-content:flex-end;gap:6px;padding:0 10px 10px}
.gx-ctl button{background:rgba(13,21,29,.85);border:1px solid var(--line);border-radius:10px;padding:6px 11px;font-weight:700;font-size:12px;cursor:pointer}
.gx-ctl button.on{border-color:var(--sea);color:var(--sea)}
.gx-mrow{display:grid;grid-template-columns:1fr 90px 38px;align-items:center;gap:8px;font-size:13px;padding:3px 0}
.gx-mrow em{font-style:normal;font-size:10px;color:var(--red);border:1px solid #5a2a25;border-radius:6px;padding:0 4px;margin-left:4px}
.gx-mbar{height:7px;background:var(--page);border-radius:4px;overflow:hidden}
.gx-mbar i{display:block;height:100%;width:0;border-radius:4px}
.gx-mv{text-align:right;color:var(--muted);font-size:12px;font-variant-numeric:tabular-nums}
.gx-leg{font-size:11px;color:var(--muted)}
.gx-leg i{display:inline-block;width:9px;height:9px;border-radius:2px;margin:0 3px 0 8px;vertical-align:-1px}
.gx-hist .it .tx span{display:block;font-size:13px;color:var(--muted)}
`;document.head.appendChild(st);})();

/* ---------- lettura del programma ---------- */
function parseSerie(s){
  s=String(s||'');let m=s.match(/^(\d+)\s*[×x]\s*(\d+)(?:\s*[–-]\s*(\d+))?\s*(s\b)?/i);
  if(m)return {n:+m[1],lo:+m[2],hi:+(m[3]||m[2]),sec:!!m[4],lato:/\/\s*side/i.test(s)};
  m=s.match(/^(\d+)(?:\s*[–-]\s*(\d+))?\s*singles/i);if(m)return {n:+m[1],lo:1,hi:1,sec:false,lato:false};
  return {n:3,lo:0,hi:0,sec:false,lato:false};
}
const recSec=r=>{if(!r)return 90;if(/full/i.test(r))return 180;const m=String(r).match(/\d+/);return m?+m[0]:90;};
const isBW=n=>/pull.?up|chin|dip|muscle|hang|ab wheel|transition/i.test(n);
const mmss=s=>{s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0');};
const num=v=>{const x=parseFloat(String(v??'').replace(',','.'));return isNaN(x)?null:x;};
const kgTxt=x=>x==null?'':(Math.round(x*100)/100).toLocaleString('it-IT',{maximumFractionDigits:2});
const setsOf=L=>L?(L.serie&&L.serie.length?L.serie:(L.kg?[{kg:L.kg,rip:'',ok:true}]:[])):[];
/* l'ultima volta che hai fatto questo esercizio (prima della data indicata) */
/* famiglia dell'esercizio: lo stesso movimento con un nome diverso in un'altra settimana (es. Straight bar dip / Straight bar dip (weighted)) */
let NOME2SCHEDA=null;
function famiglia(nome){
  if(!NOME2SCHEDA&&PIANO){NOME2SCHEDA={};PIANO.settimane.forEach(w=>w.giorni.forEach(g=>g.esercizi.forEach(e=>{NOME2SCHEDA[e.nome]=e.scheda;})));}
  const k=animOf((NOME2SCHEDA||{})[nome]||'',nome);if(!k)return 'n:'+nome;
  return k+(k==='bench'&&/close/i.test(nome)?'-cg':'')+(k==='c2b'&&/explosive/i.test(nome)?'-x':'');
}
function prevSets(nome,iso){
  const pick=match=>{let best=null;Object.values(DB.all('allenamenti')).forEach(l=>{if(!l||!l.data||l.data>=iso)return;
    Object.entries(l.esercizi||{}).forEach(([n,L])=>{if(!match(n))return;const ss=setsOf(L).filter(x=>x.ok!==false&&(x.kg!==''||x.rip!==''));
      if(ss.length&&(!best||l.data>best.data))best={data:l.data,serie:ss,imp:!!l.importato,nome:n};});});return best;};
  const fm=famiglia(nome);
  return pick(n=>n===nome)||pick(n=>famiglia(n)===fm);
}
const topSet=ss=>ss.reduce((b,x)=>{const k=num(x.kg);return k!=null&&(b==null||k>b)?k:b;},null);
const volume=ss=>ss.reduce((v,x)=>v+(num(x.kg)||0)*(num(x.rip)||0),0);

/* ---------- 📥 ultimi allenamenti fatti con Strong (marzo 2026): migliore serie di ogni esercizio ---------- */
/* [nome nel programma (o di Strong se non c'è), serie fatte, kg, ripetizioni, nota] */
const STRONG=[
 {id:'strong-2026-03-09',data:'2026-03-09',sessione:'Monday - Upper Push',durata:72,volume:4623,es:[
  ['Barbell Bench Press',5,'50','7'],['Incline Dumbbell Press',3,'35','12','Su Strong: Incline Bench Press'],['Overhead Press (barbell)',4,'30','7'],
  ['Lateral Raise (DB/band)',4,'7,2','15'],['Triceps Pushdown',4,'5','20'],['Skull Crushers (DB/bar)',3,'5','12']]},
 {id:'strong-2026-03-10',data:'2026-03-10',sessione:'Tuesday - Lower + Core',durata:87,volume:11931,es:[
  ['Back Squat',5,'50','6'],['Romanian Deadlift',4,'60','6'],['Leg Curl (bench attachment)',4,'17,5','15','Su Strong: Lying Leg Curl'],
  ['Leg Extension',3,'20','15'],['Standing Calf Raise (barbell)',5,'40','15'],['Ab Wheel',5,'','12']]},
 {id:'strong-2026-03-12',data:'2026-03-12',sessione:'Thursday - Upper Pull',durata:86,volume:9601,es:[
  ['Weighted Pull-Up',6,'0','5','Su Strong: Pull Up a corpo libero'],['Barbell Row',4,'50','8','Su Strong: Pendlay Row'],['Lat Pulldown (cavo)',3,'30','20'],
  ['Face Pull (band)',3,'15','25','Su Strong: Face Pull al cavo'],['Shrug (bilanciere)',4,'50','12'],['Barbell Curl',3,'20','12'],['Hammer Curl (DB)',3,'7,2','13']]},
 {id:'strong-2026-03-14',data:'2026-03-14',sessione:'Friday - Muscle Up + Arms',durata:91,volume:1917,es:[
  ['Chest-to-bar pull-up (band if needed)',5,'0','4'],['Straight bar dip (use rack bar)',4,'0','6'],['Muscle-up attempts',7,'','1','Su Strong: Muscle Up'],
  ['Close-Grip Bench Press',3,'40','10'],['Incline DB Curl',3,'7,2','15'],['Lateral Raise (pump)',2,'7,2','20']]}
];
function gymImportaStrong(){
  try{if(!Object.keys(DB.all('giorni')||{}).length)return;          // dati non ancora caricati
    const f=DB.get('impostazioni','allenamento-import')||{};if(f.strong)return;
    STRONG.forEach(x=>{if(DB.get('allenamenti',x.id))return;const fine=new Date(x.data+'T19:00:00'),ini=new Date(fine-x.durata*60000);
      DB.put('allenamenti',x.id,{importato:'Strong',sessione:x.sessione,data:x.data,inizio:ini.toISOString(),fine:fine.toISOString(),volume:x.volume,riscaldamento:{voci:[],fatto:true},
        esercizi:Object.fromEntries(x.es.map(e=>[e[0],{serie:[{kg:e[2],rip:e[3],ok:true}],kg:e[2],nserie:e[1],note:'Da Strong: '+e[1]+' serie, qui la migliore.'+(e[4]?' '+e[4]+'.':'')}]))});});
    DB.put('impostazioni','allenamento-import',Object.assign({},f,{strong:new Date().toISOString()}));
  }catch(e){}
}

/* ---------- 🔔 recupero e cronometro della sessione ---------- */
let REST=null,actx=null;
try{REST=JSON.parse(localStorage.getItem('mylife.gx.rest')||'null');}catch(e){}
const saveRest=()=>{try{REST?localStorage.setItem('mylife.gx.rest',JSON.stringify(REST)):localStorage.removeItem('mylife.gx.rest');}catch(e){}};
function unlockAudio(){try{if(!actx)actx=new (window.AudioContext||window.webkitAudioContext)();if(actx.state==='suspended')actx.resume();}catch(e){}}
function beep(n){try{if(!actx)return;for(let i=0;i<n;i++){const o=actx.createOscillator(),g=actx.createGain(),t=actx.currentTime+i*.25;o.frequency.value=880;o.connect(g);g.connect(actx.destination);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.3,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.18);o.start(t);o.stop(t+.2);}}catch(e){}}
function startRest(sec,key,nome){unlockAudio();REST={end:Date.now()+sec*1000,tot:sec,key,nome};saveRest();tick();}
function stopRest(){REST=null;saveRest();tick();}
function restBar(){
  let el=document.getElementById('gx-rb');
  if(!el){el=document.createElement('div');el.id='gx-rb';el.className='gx-rb';
    el.innerHTML='<div class="r1"><span class="t" id="gx-rt">0:00</span><span class="l"><b>Recupero</b><span id="gx-rn"></span></span><button type="button" data-d="-15">−15</button><button type="button" data-d="15">+15</button><button type="button" class="sk" id="gx-rs">Salta</button></div><div class="m"><i id="gx-rm"></i></div>';
    document.body.appendChild(el);
    el.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{if(!REST)return;const d=+b.dataset.d;REST.end+=d*1000;REST.tot=Math.max(1,REST.tot+d);saveRest();tick();});
    el.querySelector('#gx-rs').onclick=stopRest;}
  return el;
}
function tick(){
  const el=restBar(),now=Date.now();
  if(REST&&now>=REST.end){const was=REST;stopRest();beep(3);try{navigator.vibrate&&navigator.vibrate([200,100,200]);}catch(e){}
    if(Date.now()-was.end<5000)toast('⏰ Recupero finito: tocca alla prossima serie');return;}
  el.classList.toggle('on',!!REST);document.body.classList.toggle('gx-resting',!!REST);
  document.querySelectorAll('.gx-rest').forEach(b=>{const on=REST&&b.dataset.key===REST.key;b.classList.toggle('on',!!on);
    const bar=b.querySelector('i b'),lab=b.querySelector('span');
    if(on){const left=(REST.end-now)/1000;bar.style.width=(100*left/REST.tot)+'%';lab.textContent=mmss(left);}else{bar.style.width='0';lab.textContent=mmss(+b.dataset.sec);}});
  if(REST){const left=(REST.end-now)/1000;$('#gx-rt').textContent=mmss(left);$('#gx-rn').textContent=REST.nome||'';$('#gx-rm').style.width=(100*left/REST.tot)+'%';}
  const c=document.getElementById('gx-clock');if(c&&c.dataset.t)c.textContent=mmss((now-(+c.dataset.t))/1000);
}
setInterval(tick,250);
document.addEventListener('pointerdown',unlockAudio,{once:true});

/* ---------- 🏋️ pagina Allenamento ---------- */
let gymSel=null,gymT=null,gymFlush=null;
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&gymFlush){clearTimeout(gymT);gymFlush();}});
function animThumb(e){const k=animOf(e.scheda,e.nome);if(!k)return '';const sc=SCN[k],q=OM.seqOf(sc);return OM.svg(sc,MACT[k],q[0].d+q[1].d-.01);}
async function vAllenamento(){
  gymImportaStrong();
  if(/^#\/allenamento\/calendario/.test(location.hash))return vGymCal();
  if(!PIANO){app.innerHTML=bar('Allenamento')+'<div class="card empty">Carico il programma…</div>';await loadPiano();if(lastView!=='allenamento')return;
    if(!PIANO){app.innerHTML=bar('Allenamento')+'<div class="card empty">Non riesco a caricare il programma. Riprova con la rete.</div>';return;}}
  const def=gymDefault();if(!gymSel)gymSel={w:def.w,gi:def.gi};
  const {w,gi}=gymSel,S=PIANO.settimane[w],sess=sessione(w,gi),iso=gymDate(w,gi),t=TODAY(),isToday=iso===t,id=logId(w,gi);
  const h=HABITS.find(x=>x.id==='allenamento'),done=habitDone(iso,h);
  const log=JSON.parse(JSON.stringify(DB.get('allenamenti',id)||{esercizi:{}}));log.esercizi=log.esercizi||{};
  let avviso='';
  if(def.stato==='prima')avviso='Il programma inizia '+fmtLong(GSET().inizio).toLowerCase()+'. Intanto puoi guardare le sessioni.';
  else if(def.stato==='finito')avviso='Hai finito le 13 settimane del programma. Puoi ripartire cambiando la data di inizio qui sotto.';
  else if(def.stato==='riposo'&&gymSel.w===def.w&&gymSel.gi===def.gi)avviso='🧘 Oggi riposo. Ecco la prossima sessione.';
  const chips=S.giorni.map((g,i)=>[g,i,gymDate(w,i)]).sort((a,b)=>a[2].localeCompare(b[2])).map(([g,i,d])=>{const dn=habitDone(d,h);
    return '<button type="button" class="gchip'+(i===gi?' on':'')+(d===t?' today':'')+'" data-gi="'+i+'"><b>'+gNome(d)+' '+dateOf(d).getDate()+'</b><span>'+esc(titoloSess(g))+'</span>'+(dn?'<i>✓</i>':'')+'</button>';}).join('');
  /* righe delle serie di ogni esercizio */
  const info=sess.esercizi.map(e=>{const p=parseSerie(e.serie),L=log.esercizi[e.nome]||{},prev=prevSets(e.nome,iso);
    const serie=setsOf(L).map(x=>Object.assign({kg:'',rip:'',ok:false},x));while(serie.length<p.n)serie.push({kg:'',rip:'',ok:false});
    const tk=targetKg(e.carico),p0=prev&&prev.serie[0];
    const base={kg:p0&&p0.kg!==''?p0.kg:(tk!=null?kgTxt(Math.round(tk*4)/4):''),rip:p0&&p0.rip!==''?p0.rip:(p.lo?(p.lo===p.hi?String(p.lo):p.lo+'–'+p.hi):'')};
    return {e,p,L,prev,serie,tk,base,rec:recSec(e.rec)};});
  /* valori proposti (in grigio): la serie 1 propone quelli dell'ultima volta, ogni serie successiva quelli della serie prima */
  const proposti=x=>{const out=[];let k=x.base.kg,r=x.base.rip;x.serie.forEach(s=>{out.push({kg:k,rip:r});if(s.kg!=='')k=s.kg;if(s.rip!=='')r=s.rip;});return out;};
  const totSets=info.reduce((a,x)=>a+x.serie.length,0),okSets=info.reduce((a,x)=>a+x.serie.filter(s=>s.ok).length,0);
  const ex=info.map((x,i)=>{const {e,p,prev,serie,tk,rec}=x,link=e.scheda&&(PIANO.schede[e.scheda]||animOf(e.scheda,e.nome))?'#/esercizio/'+encodeURIComponent(e.scheda):'';
    const sub=[esc(e.serie)+(p.lato?' per lato':''),'⏱️ '+mmss(rec)];if(tk!=null)sub.push('<em>🎯 '+kgFmt(tk)+'</em>');else if(e.carico)sub.push('🎯 carico da impostare');
    const ph=proposti(x);
    const rows=serie.map((s,j)=>{const pv=prev&&(prev.serie[j]||(prev.imp?prev.serie[0]:null)),pvTxt=pv?((pv.kg!==''?pv.kg+' kg':'')+(pv.rip!==''?' × '+pv.rip:'')).trim():'—';
      const phKg=ph[j].kg,phRip=ph[j].rip;
      return '<div class="gx-row gx-set'+(s.ok?' ok':'')+'" data-x="'+i+'" data-j="'+j+'"><span class="gx-n">'+(j+1)+'</span>'+
        '<button type="button" class="gx-prev" data-pk="'+esc(pv?pv.kg:'')+'" data-pr="'+esc(pv?pv.rip:'')+'"'+(pv?' title="Copia i valori dell’ultima volta"':' disabled')+'>'+esc(pvTxt)+'</button>'+
        '<input class="gx-in" data-f="kg" inputmode="decimal" enterkeyhint="next" value="'+esc(s.kg)+'" placeholder="'+esc(phKg)+'" aria-label="Kg serie '+(j+1)+'">'+
        '<input class="gx-in" data-f="rip" inputmode="numeric" enterkeyhint="done" value="'+esc(s.rip)+'" placeholder="'+esc(phRip)+'" aria-label="'+(p.sec?'Secondi':'Ripetizioni')+' serie '+(j+1)+'">'+
        '<button type="button" class="gx-ck" aria-label="Serie '+(j+1)+' fatta" aria-pressed="'+(s.ok?'true':'false')+'">✓</button></div>'+
        '<button type="button" class="gx-rest" data-key="'+i+'#'+j+'" data-sec="'+rec+'" data-x="'+i+'"><i><b></b></i><span>'+mmss(rec)+'</span><i><b></b></i></button>';}).join('');
    return '<div class="card gx-ex" data-x="'+i+'"><div class="gx-exh">'+(link?'<a class="gx-th" href="'+link+'" aria-label="Esecuzione">'+animThumb(e)+'</a>':'<span class="num">'+(i+1)+'</span>')+
      '<div class="gx-ext"><b>'+esc(e.nome)+'</b><span>'+sub.join(' · ')+'</span></div>'+(link?'<a class="gx-exec" href="'+link+'">▶ Esecuzione</a>':'')+'</div>'+
      (e.note?'<div class="gx-note">'+esc(e.note)+'</div>':'')+
      '<div class="gx-tab"><div class="gx-row gx-hd"><span>Serie</span><span>Precedente</span><span>'+(isBW(e.nome)?'+kg':'kg')+'</span><span>'+(p.sec?'Sec.':'Rip.')+'</span><span>✓</span></div>'+rows+'</div>'+
      '<div class="gx-add"><button type="button" data-add="'+i+'">+ Aggiungi serie ('+mmss(rec)+')</button>'+(serie.length>p.n?'<button type="button" class="rm" data-rm="'+i+'" aria-label="Togli l’ultima serie">−</button>':'')+'</div>'+
      '<div class="gx-cmp" data-cmp="'+i+'"></div>'+
      '<details'+(x.L.note?' open':'')+'><summary>📝 Note (esecuzione, RIR, sensazioni)</summary><textarea class="t" data-note="'+i+'" placeholder="Scrivi qui…" style="margin-top:8px">'+esc(x.L.note||'')+'</textarea></details></div>';}).join('');
  /* testata della sessione: inizia / cronometro / completata */
  const vol=info.reduce((v,x)=>v+volume(x.serie.filter(s=>s.ok)),0);
  const skip=typeof isSkipped==='function'&&isSkipped(iso,'allenamento');
  let head;
  if(skip&&!done&&!log.fine)head='<div class="gx-sess"><div class="tx"><b>⏭ Allenamento saltato</b><div class="small muted">Non conta negli obiettivi di oggi</div></div><button type="button" class="btn sec" id="gx-unskip">Annulla</button></div>';
  else if(done&&!log.fine)head='<div class="gx-sess"><div class="tx"><b>✓ Allenamento fatto</b><div class="small muted">'+(okSets?okSets+' serie · ':'')+'segnato come fatto</div></div><button type="button" class="btn sec" id="gx-reopen">Riapri</button></div>';
  else if(log.fine)head='<div class="gx-sess"><div class="tx"><b>✓ Allenamento completato</b><div class="small muted">'+(log.inizio?'Durata '+mmss((new Date(log.fine)-new Date(log.inizio))/1000)+' · ':'')+okSets+' serie'+(vol?' · '+Math.round(vol).toLocaleString('it-IT')+' kg di volume':'')+'</div></div><button type="button" class="btn sec" id="gx-reopen">Riapri</button></div>';
  else if(log.inizio)head='<div class="gx-sess"><div class="tx"><div class="gx-clock" id="gx-clock" data-t="'+new Date(log.inizio).getTime()+'">0:00</div><div class="small muted">'+okSets+' di '+totSets+' serie fatte</div></div><button type="button" class="btn gx-go" id="gx-end">Termina</button></div>';
  else head='<button type="button" class="btn full" id="gx-start">▶ Inizia allenamento</button><div class="small muted" style="margin-top:8px">Il cronometro parte anche da solo quando spunti la prima serie.</div>';
  const s=GSET();
  app.innerHTML=bar('Allenamento').replace('</h1></div>','</h1><a class="gx-calbtn" href="#/allenamento/calendario" aria-label="Calendario e storico" title="Calendario e storico">📅</a></div>')+
    (avviso?'<div class="card small" style="border-color:#6b5520">'+avviso+'</div>':'')+
    '<div class="card"><div class="calh"><button type="button" id="wp" aria-label="Settimana precedente"'+(w===0?' disabled':'')+'>‹</button><div style="text-align:center"><b>Settimana '+S.n+' di '+PIANO.settimane.length+'</b><div class="small muted">Fase '+esc(S.fase)+' · '+fmtShort(gymDate(w,0))+'</div></div><button type="button" id="wn" aria-label="Settimana successiva"'+(w>=PIANO.settimane.length-1?' disabled':'')+'>›</button></div>'+
      '<div class="gchips">'+chips+'</div>'+
      (w!==def.w||gi!==def.gi?'<button type="button" class="btn sec full" id="goToday" style="margin-top:10px">↩︎ Torna '+(def.stato==='oggi'?'a oggi':'alla prossima sessione')+'</button>':'')+'</div>'+
    '<div class="ghd" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>'+esc(fmtLong(iso))+(gymMoves()[id]?' · spostato':'')+'</span><button type="button" class="gx-mvl" id="gx-mv">↔︎ Cambia giorno</button></div><h2 style="margin:0 0 10px">'+esc(sess.titolo)+'</h2>'+
    '<div class="card">'+head+(gymHasData(log)||done?'<button type="button" class="gx-del" id="gx-del">🗑 Elimina questo allenamento</button>':'')+'</div>'+
    wuHtml(sess,log,id)+
    ex+
    '<details class="more card"><summary>⚙️ Impostazioni del programma</summary>'+
      '<label class="f">Data di inizio (settimana 1)</label><input class="t" type="date" id="g_ini" value="'+esc(s.inizio)+'">'+
      '<div class="small muted" style="margin-top:6px">Le 4 sessioni cadono di lunedì, martedì, giovedì e venerdì.</div>'+
      '<label class="f">Carichi della settimana 1 (kg)</label>'+PIANO.alzate.map(a=>'<div class="hrow" style="align-items:center"><span><b>'+esc(a.nome)+'</b><div class="small muted">+'+String(a.inc).replace('.',',')+' kg a settimana</div></span><input class="t" style="width:96px" inputmode="decimal" data-al="'+a.riga+'" value="'+esc(s.carichi[a.riga]??'')+'"></div>').join('')+
      '<div style="margin-top:12px"><button class="btn full" id="g_save" type="button">Salva</button></div>'+
      '<div class="small muted" style="margin-top:10px">'+esc(PIANO.titolo)+'. '+PIANO.note.map(esc).join(' ')+'</div></details>';
  /* salvataggio */
  const salva=()=>{gymFlush=null;info.forEach((x,i)=>{const sv=x.serie.map(q=>({kg:q.kg,rip:q.rip,ok:!!q.ok})),note=x.L.note||'';
      const used=sv.some(q=>q.ok||q.kg!==''||q.rip!=='');
      if(used||note){const t=topSet(sv.filter(q=>q.ok));log.esercizi[x.e.nome]={serie:sv,note,kg:t!=null?kgTxt(t):''};}else delete log.esercizi[x.e.nome];});
    DB.put('allenamenti',id,Object.assign(log,{settimana:w+1,sessione:sess.titolo,data:iso}));};
  const salvaPresto=()=>{clearTimeout(gymT);gymFlush=salva;gymT=setTimeout(salva,500);};
  const confronto=i=>{const x=info[i],el=app.querySelector('[data-cmp="'+i+'"]');if(!el)return;const ok=x.serie.filter(s=>s.ok),t=topSet(ok),v=volume(ok);
    if(!ok.length){el.textContent=x.prev?'Ultima volta ('+fmtShort(x.prev.data)+'): '+x.prev.serie.map(s=>(s.kg!==''?s.kg:'0')+'×'+(s.rip||'?')).join(', '):'';return;}
    const pt=x.prev?topSet(x.prev.serie):null,pv=x.prev?volume(x.prev.serie):0;let tx=ok.length+' di '+x.serie.length+' serie';
    if(t!=null&&pt!=null){const d=Math.round((t-pt)*100)/100;tx+=' · carico max '+kgTxt(t)+' kg'+(d?(d>0?' (+':' (')+kgTxt(d)+' kg)':' (uguale)');}
    if(v&&pv){const d=Math.round(v-pv);tx+=' · volume '+(d>=0?'+':'')+d.toLocaleString('it-IT')+' kg';}
    el.textContent=tx;};
  info.forEach((_,i)=>confronto(i));
  /* eventi */
  $('#wp').onclick=()=>{if(w>0){gymSel={w:w-1,gi:Math.min(gi,PIANO.settimane[w-1].giorni.length-1)};vAllenamento();window.scrollTo(0,0);}};
  $('#wn').onclick=()=>{if(w<PIANO.settimane.length-1){gymSel={w:w+1,gi:Math.min(gi,PIANO.settimane[w+1].giorni.length-1)};vAllenamento();window.scrollTo(0,0);}};
  app.querySelectorAll('.gchip').forEach(b=>b.onclick=()=>{gymSel={w,gi:+b.dataset.gi};vAllenamento();});
  const gt=$('#goToday');if(gt)gt.onclick=()=>{gymSel=null;vAllenamento();window.scrollTo(0,0);};
  const us=$('#gx-unskip');if(us)us.onclick=()=>{setSkip(iso,'allenamento',false);vAllenamento();};
  const avvia=()=>{if(!log.inizio&&!log.fine){log.inizio=new Date().toISOString();return true;}return false;};
  const st=$('#gx-start');if(st)st.onclick=()=>{unlockAudio();avvia();salva();vAllenamento();};
  const en=$('#gx-end');if(en)en.onclick=()=>{const left=totSets-okSets;
    if(left&&!confirm('Hai ancora '+left+(left===1?' serie non spuntata':' serie non spuntate')+'. Vuoi terminare lo stesso?'))return;
    log.fine=new Date().toISOString();salva();setHabit(iso,'allenamento',true);if(skip)setSkip(iso,'allenamento',false);if(REST)stopRest();toast('💪 Allenamento salvato');vAllenamento();window.scrollTo(0,0);};
  const ro=$('#gx-reopen');if(ro)ro.onclick=()=>{delete log.fine;salva();setHabit(iso,'allenamento',false);toast('↩︎ Allenamento riaperto: non è più segnato come fatto');vAllenamento();};
  const dl=$('#gx-del');if(dl)dl.onclick=()=>gymElimina(w,gi);
  $('#gx-mv').onclick=()=>{gymCalSel=iso;gymCalM=iso.slice(0,7);gymMoveOpen=true;location.hash='#/allenamento/calendario';};
  wuBind(sess,log,id,salva);
  const aggiornaProposti=i=>{const ph=proposti(info[i]);app.querySelectorAll('.gx-set[data-x="'+i+'"]').forEach(r=>{const j=+r.dataset.j;if(!ph[j])return;
    r.querySelector('[data-f=kg]').placeholder=ph[j].kg;r.querySelector('[data-f=rip]').placeholder=ph[j].rip;});};
  app.querySelectorAll('.gx-set').forEach(r=>{const i=+r.dataset.x,j=+r.dataset.j,x=info[i],sv=x.serie[j];
    r.querySelectorAll('.gx-in').forEach(inp=>inp.addEventListener('input',()=>{sv[inp.dataset.f]=inp.value.trim();salvaPresto();
      aggiornaProposti(i);}));
    r.querySelector('.gx-prev').onclick=b=>{const bt=b.currentTarget;if(bt.dataset.pk!==''){sv.kg=bt.dataset.pk;r.querySelector('[data-f=kg]').value=sv.kg;}if(bt.dataset.pr!==''){sv.rip=bt.dataset.pr;r.querySelector('[data-f=rip]').value=sv.rip;}aggiornaProposti(i);salvaPresto();};
    r.querySelector('.gx-ck').onclick=()=>{unlockAudio();
      if(!sv.ok){const ik=r.querySelector('[data-f=kg]'),ir=r.querySelector('[data-f=rip]');
        if(sv.kg===''&&ik.placeholder){sv.kg=ik.placeholder;ik.value=sv.kg;}
        if(sv.rip===''&&ir.placeholder){sv.rip=String(ir.placeholder).split('–').pop();ir.value=sv.rip;}
        if(sv.rip===''){ir.focus();toast(x.p.sec?'Scrivi quanti secondi hai tenuto':'Scrivi quante ripetizioni hai fatto');return;}}
      sv.ok=!sv.ok;r.classList.toggle('ok',sv.ok);r.querySelector('.gx-ck').setAttribute('aria-pressed',sv.ok?'true':'false');
      const nuovo=sv.ok&&avvia();clearTimeout(gymT);salva();confronto(i);
      if(sv.ok)startRest(x.rec,i+'#'+j,x.e.nome+' · serie '+(j+1)+' fatta');else if(REST&&REST.key===i+'#'+j)stopRest();
      if(nuovo)vAllenamento();else{const c=$('#gx-clock');if(c){const k=c.nextElementSibling;if(k)k.textContent=info.reduce((a,y)=>a+y.serie.filter(q=>q.ok).length,0)+' di '+totSets+' serie fatte';}}};
  });
  app.querySelectorAll('.gx-rest').forEach(b=>b.onclick=()=>{if(REST&&REST.key===b.dataset.key){stopRest();return;}const x=info[+b.dataset.x];startRest(+b.dataset.sec,b.dataset.key,x.e.nome);});
  app.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{const x=info[+b.dataset.add],l=x.serie[x.serie.length-1]||{};x.serie.push({kg:l.kg||'',rip:'',ok:false});clearTimeout(gymT);salva();vAllenamento();});
  app.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{const x=info[+b.dataset.rm];if(x.serie.length>x.p.n){x.serie.pop();clearTimeout(gymT);salva();vAllenamento();}});
  app.querySelectorAll('[data-note]').forEach(tx=>tx.addEventListener('input',()=>{info[+tx.dataset.note].L.note=tx.value.trim();salvaPresto();}));
  $('#g_save').onclick=()=>{const ini=$('#g_ini').value;if(!ini){toast('Scegli la data di inizio');return;}
    const car={};app.querySelectorAll('[data-al]').forEach(i=>{const v=i.value.trim().replace(',','.');if(v!==''&&!isNaN(+v))car[i.dataset.al]=+v;});
    const old=GSET(),mvs=Object.keys(old.spostamenti||{}).length;
    if(ini!==old.inizio&&mvs&&!confirm('Cambiando la data di inizio, le '+mvs+' sessioni spostate a mano tornano ai loro giorni normali. Continuare?'))return;
    DB.put('impostazioni','allenamento',{inizio:ini,carichi:car,spostamenti:ini===old.inizio?(old.spostamenti||{}):{}});gymSel=null;toast('✓ Programma aggiornato');vAllenamento();};
  tick();
}

/* ---------- 🗑 eliminare un allenamento ---------- */
const gymHasData=l=>!!(l&&(l.inizio||l.fine||(l.riscaldamento&&l.riscaldamento.voci&&l.riscaldamento.voci.some(Boolean))||Object.values(l.esercizi||{}).some(v=>v.note||setsOf(v).some(x=>x.ok||x.kg!==''||x.rip!==''))));
function gymElimina(w,gi,dopo){
  const id=logId(w,gi),iso=gymDate(w,gi),h=HABITS.find(x=>x.id==='allenamento'),old=DB.get('allenamenti',id),wasDone=habitDone(iso,h);
  if(!confirm('Eliminare l’allenamento di '+fmtLong(iso).toLowerCase()+'? Si cancellano serie, kg, note e durata e si toglie la spunta “fatto”.'))return;
  if(old)DB.del('allenamenti',id);if(wasDone)setHabit(iso,'allenamento',false);
  if(REST&&gymSel&&gymSel.w===w&&gymSel.gi===gi)stopRest();if(WUG&&WUG.id===id)WUG=null;
  toast('🗑 Allenamento eliminato',()=>{if(old)DB.put('allenamenti',id,old);if(wasDone)setHabit(iso,'allenamento',true);(dopo||vAllenamento)();});
  (dopo||vAllenamento)();
}

/* ---------- 🔥 riscaldamento di 5 minuti, guidato ---------- */
let WUG=null,wuRaf=null; // {id,k,end,left,paused}
function wuHtml(sess,log,id){
  const W=WU[wuTipo(sess.titolo)],wr=log.riscaldamento||{voci:[]},tot=W.v.reduce((a,v)=>a+v[2],0),n=wr.voci.filter(Boolean).length;
  const righe=W.v.map((v,k)=>{const ok=!!wr.voci[k];
    if(!v[0])return '<div class="gx-wi'+(ok?' ok':'')+'"><span class="ic">🏋️</span><div class="tx"><b>Serie di avvicinamento · '+esc(v[1])+'</b><span>'+esc(W.av)+'</span></div><button type="button" class="gx-ck" data-wk="'+k+'" aria-pressed="'+ok+'" aria-label="Fatto">✓</button></div>';
    const e=WEX[v[0]];return '<div class="gx-wi'+(ok?' ok':'')+'"><a class="gx-th" href="#/esercizio/wu:'+v[0]+'" aria-label="Esecuzione: '+esc(e[0])+'">'+OM.svg(SCN[v[0]],MACT[v[0]],OM.seqOf(SCN[v[0]])[0].d+OM.seqOf(SCN[v[0]])[1].d-.01)+'</a>'+
      '<div class="tx"><b>'+esc(e[0])+'</b><span>'+esc(v[1])+' · <a href="#/esercizio/wu:'+v[0]+'">▶ Esecuzione</a></span></div><button type="button" class="gx-ck" data-wk="'+k+'" aria-pressed="'+ok+'" aria-label="Fatto">✓</button></div>';}).join('');
  return '<details class="card gx-wu"'+(wr.fatto&&!(WUG&&WUG.id===id)?'':' open')+'><summary><span style="font-size:24px">🔥</span><span class="tx"><b>Riscaldamento · '+Math.round(tot/60)+' min</b><span>'+esc(W.t)+(n&&!wr.fatto?' · '+n+' di '+W.v.length:'')+'</span></span>'+(wr.fatto?'<span class="pill ok">✓ fatto</span>':'')+'</summary>'+
    '<div id="gx-wg"></div>'+righe+
    (WUG&&WUG.id===id?'':'<button type="button" class="btn full" id="gx-wustart" style="margin-top:12px">▶ '+(wr.fatto?'Rifai il riscaldamento guidato':'Avvia il riscaldamento guidato')+'</button>')+'</details>';
}
function wuBind(sess,log,id,salva){
  const W=WU[wuTipo(sess.titolo)];log.riscaldamento=log.riscaldamento||{voci:[]};const wr=log.riscaldamento;
  const segna=(k,v)=>{wr.voci[k]=v;wr.fatto=W.v.every((_,i)=>wr.voci[i]);salva();};
  app.querySelectorAll('[data-wk]').forEach(b=>b.onclick=()=>{const k=+b.dataset.wk;segna(k,!wr.voci[k]);vAllenamento();});
  const st=$('#gx-wustart');if(st)st.onclick=()=>{unlockAudio();WUG={id,k:0,end:Date.now()+W.v[0][2]*1000,left:W.v[0][2],paused:false};if(wr.fatto){wr.voci=[];wr.fatto=false;salva();}vAllenamento();};
  if(!WUG||WUG.id!==id)return;
  const box=$('#gx-wg');if(!box)return;
  const avanti=fatto=>{if(fatto)wr.voci[WUG.k]=true;WUG.k++;
    if(WUG.k>=W.v.length){wr.fatto=W.v.every((_,i)=>wr.voci[i]);salva();WUG=null;beep(3);toast('🔥 Riscaldamento finito: si parte!');vAllenamento();return;}
    salva();const sec=W.v[WUG.k][2];WUG.end=Date.now()+sec*1000;WUG.left=sec;WUG.paused=false;vAllenamento();};
  const v=W.v[WUG.k],e=v[0]?WEX[v[0]]:null,S=v[0]?SCN[v[0]]:null;
  box.innerHTML='<div class="gx-wg">'+(S?'<div class="gx-stage"><div id="gx-wfig"></div><div class="gx-ph" id="gx-wph"></div></div>':'')+
    '<div class="in"><div class="r1"><div class="tx"><span>'+(WUG.k+1)+' di '+W.v.length+'</span><b>'+esc(e?e[0]:'Serie di avvicinamento')+'</b><span>'+esc(v[1])+'</span></div><div class="cd" id="gx-wcd">'+mmss(WUG.left)+'</div></div>'+
    '<div class="how">'+esc(e?e[2]:W.av)+'</div><div class="m"><i id="gx-wm"></i></div>'+
    '<div class="bt"><button type="button" class="btn sec" id="gx-wp">'+(WUG.paused?'▶ Riprendi':'❚❚ Pausa')+'</button><button type="button" class="btn" id="gx-wn">Avanti ›</button><button type="button" class="btn sec" id="gx-wx" aria-label="Esci dal riscaldamento guidato" style="flex:none;width:48px">✕</button></div></div></div>';
  $('#gx-wp').onclick=()=>{if(WUG.paused){WUG.end=Date.now()+WUG.left*1000;WUG.paused=false;}else{WUG.left=Math.max(0,(WUG.end-Date.now())/1000);WUG.paused=true;}vAllenamento();};
  $('#gx-wn').onclick=()=>avanti(true);
  $('#gx-wx').onclick=()=>{WUG=null;vAllenamento();};
  const fig=$('#gx-wfig'),vb=S?OM.vb(S,1.6):'',tab=v[0]?MACT[v[0]]:{},cd=$('#gx-wcd'),mt=$('#gx-wm'),tot=v[2];let last='';
  cancelAnimationFrame(wuRaf);
  const loop=ts=>{if(!document.body.contains(cd)){wuRaf=null;return;}
    const left=WUG.paused?WUG.left:Math.max(0,(WUG.end-Date.now())/1000);cd.textContent=mmss(Math.ceil(left));mt.style.width=(100*(1-left/tot))+'%';
    if(fig&&!WUG.paused){const st=OM.at(S,ts/1000);fig.innerHTML='<svg viewBox="'+vb+'" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">'+OM.figure(S,st.P,OM.actAt(tab,st.lv,st.m))+'</svg>';if(st.lab!==last){last=st.lab;$('#gx-wph').textContent=st.lab;}}
    if(!WUG.paused&&left<=0){beep(2);try{navigator.vibrate&&navigator.vibrate(150);}catch(e){}avanti(true);return;}
    wuRaf=requestAnimationFrame(loop);};
  if(fig&&WUG.paused){const st=OM.at(S,1);fig.innerHTML='<svg viewBox="'+vb+'" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">'+OM.figure(S,st.P,OM.actAt(tab,st.lv,st.m))+'</svg>';}
  wuRaf=requestAnimationFrame(loop);
}

/* ---------- 📅 calendario e storico degli allenamenti ---------- */
let gymCalM=null,gymCalSel=null,gymMoveOpen=false;
/* sposta la sessione (w,gi) al giorno "to" della stessa settimana; se è occupato, le due sessioni si scambiano */
function gymSposta(w,gi,to){
  const s=GSET(),from=gymDate(w,gi);if(from===to)return;
  const mv=Object.assign({},s.spostamenti||{}),o=gymSessOf(to),swap=o.gi>=0&&!!sessione(o.w,o.gi)&&!(o.w===w&&o.gi===gi);
  const put=(w2,gi2,d)=>{const k=logId(w2,gi2);if(d===gymDateStd(w2,gi2))delete mv[k];else mv[k]=d;};
  put(w,gi,to);if(swap)put(o.w,o.gi,from);
  const h=HABITS.find(x=>x.id==='allenamento'),dF=habitDone(from,h),dT=habitDone(to,h);
  const logs=[[w,gi,to]].concat(swap?[[o.w,o.gi,from]]:[]).map(([a,b,d])=>[logId(a,b),DB.get('allenamenti',logId(a,b)),d]);
  DB.put('impostazioni','allenamento',Object.assign({},s,{spostamenti:mv}));
  /* la spunta "fatto" segue la sessione */
  if(swap){if(dF!==dT){setHabit(from,'allenamento',dT);setHabit(to,'allenamento',dF);}}
  else{if(dF){setHabit(to,'allenamento',true);setHabit(from,'allenamento',false);}}
  logs.forEach(([id,l,d])=>{if(l)DB.put('allenamenti',id,Object.assign({},l,{data:d}));});
  gymCalSel=to;gymMoveOpen=false;if(gymSel&&gymSel.w===w&&gymSel.gi===gi)gymSel={w,gi};
  toast((swap?'↔︎ Scambiato con '+titoloSess(sessione(o.w,o.gi)):'✓ Spostato')+': '+fmtShort(to),()=>{
    DB.put('impostazioni','allenamento',s);setHabit(from,'allenamento',dF);setHabit(to,'allenamento',dT);
    logs.forEach(([id,l])=>{if(l)DB.put('allenamenti',id,l);});gymCalSel=from;vGymCal();});
  vGymCal();
}
function gymInfo(iso){
  const h=HABITS.find(x=>x.id==='allenamento'),{w,gi}=gymSessOf(iso),sess=gi>=0&&w>=0?sessione(w,gi):null;let id=sess?logId(w,gi):null,log=id?DB.get('allenamenti',id):null;
  if(!log){const e=Object.entries(DB.all('allenamenti')).find(([,l])=>l&&l.importato&&l.data===iso);if(e){id=e[0];log=e[1];}}
  const imp=!!(log&&log.importato),done=habitDone(iso,h)||imp,skip=!done&&typeof isSkipped==='function'&&isSkipped(iso,'allenamento');
  const ok=log?Object.values(log.esercizi||{}).reduce((a,v)=>a+(log.importato&&v.nserie?v.nserie:setsOf(v).filter(x=>x.ok).length),0):0;
  const st=done?'done':skip?'skip':(ok||(log&&log.inizio))?'part':sess?(iso<TODAY()?'miss':'plan'):'';
  return {w,gi,sess,id,log,done,ok,st,imp,skip};
}
function vGymCal(){
  const t=TODAY();if(!gymCalM)gymCalM=t.slice(0,7);if(!gymCalSel)gymCalSel=t;
  if(!PIANO){app.innerHTML=bar('Calendario','allenamento')+'<div class="card empty">Carico il programma…</div>';loadPiano().then(()=>{if(PIANO&&/calendario/.test(location.hash))vGymCal();});return;}
  const [y,m]=gymCalM.split('-').map(Number),first=new Date(y,m-1,1),nd=new Date(y,m,0).getDate(),off=(first.getDay()+6)%7;
  const pad=n=>String(n).padStart(2,'0');let cells='',fatti=0,prog=0;
  for(let i=0;i<off;i++)cells+='<span></span>';
  for(let d=1;d<=nd;d++){const iso=y+'-'+pad(m)+'-'+pad(d),I=gymInfo(iso);if(I.sess&&iso<=t)prog++;if(I.done)fatti++;
    cells+='<button type="button" data-d="'+iso+'" class="'+[I.st,iso===t?'t':'',iso===gymCalSel?'sel':'',iso>t?'fut':''].filter(Boolean).join(' ')+'" aria-label="'+esc(fmtLong(iso))+'">'+d+'<i>'+(I.sess?(I.done?'✓':I.skip?'⏭':'D'+(I.gi+1)):I.done?'✓':'')+'</i></button>';}
  /* giorno scelto */
  const iso=gymCalSel,I=gymInfo(iso),L=I.log;let det='<div class="ghd">'+esc(fmtLong(iso))+'</div><div class="card">';
  det+='<b style="font:700 17px Sora,Inter,sans-serif">'+(I.sess?esc(I.sess.titolo):I.imp?esc(L.sessione||'Allenamento'):'Giorno di riposo')+'</b>'+(I.imp?'<div class="small muted">Importato da '+esc(L.importato)+': per ogni esercizio c’è la serie migliore</div>':'')+(I.sess?'<div class="small muted">Settimana '+(I.w+1)+' · fase '+esc(PIANO.settimane[I.w].fase)+'</div>':'');
  det+='<div style="margin-top:8px">'+(I.done?'<span class="pill ok" style="margin:0">✓ Fatto</span>':I.skip?'<span class="pill" style="margin:0;background:var(--page);color:var(--muted)">⏭ Saltato · non conta negli obiettivi</span>':I.st==='part'?'<span class="pill wait" style="margin:0">Iniziato, non segnato come fatto</span>':I.sess?(iso<t?'<span class="pill" style="margin:0;background:#3a1d1a;color:var(--red)">Non fatto</span>':'<span class="pill" style="margin:0">Da fare</span>'):'')+'</div>';
  if(L){const es=Object.entries(L.esercizi||{}).map(([n,v])=>[n,setsOf(v).filter(x=>x.ok)]).filter(([,ss])=>ss.length);
    const vol=L.volume||es.reduce((a,[,ss])=>a+volume(ss),0),dur=L.inizio&&L.fine?mmss((new Date(L.fine)-new Date(L.inizio))/1000):'';
    det+='<div class="small muted" style="margin-top:8px">'+[I.ok+' serie fatte',vol?Math.round(vol).toLocaleString('it-IT')+' kg di volume':'',dur?'durata '+dur:'',L.riscaldamento&&L.riscaldamento.fatto?'🔥 riscaldamento fatto':''].filter(Boolean).join(' · ')+'</div>';
    if(es.length)det+='<div class="lst" style="margin-top:6px">'+es.map(([n,ss])=>'<div class="it"><div class="tx"><b style="font-weight:600">'+esc(n)+'</b><div class="small muted">'+(I.imp&&L.esercizi[n].nserie?L.esercizi[n].nserie+' serie · migliore ':'')+esc(ss.map(x=>(x.kg!==''?x.kg+' kg':'')+(x.rip!==''?' × '+x.rip:'')).join(' · '))+'</div></div></div>').join('')+'</div>';}
  if(I.sess){const ws=addDays(weekStart(GSET().inizio),I.w*7),std=gymDateStd(I.w,I.gi),moved=std!==iso;
    det+=(moved?'<div class="small muted" style="margin-top:6px">↔︎ Spostato da '+esc(fmtLong(std).toLowerCase())+'</div>':'');
    if(gymMoveOpen){det+='<div class="gx-mvp"><b>In che giorno la fai?</b><div class="small muted">Settimana '+(I.w+1)+'. Se scegli un giorno con un’altra sessione, le due si scambiano.</div><div class="gx-mvd">'+
      [0,1,2,3,4,5,6].map(k=>{const d=addDays(ws,k),o=gymSessOf(d),occ=o.gi>=0&&sessione(o.w,o.gi);
        return '<button type="button" data-mv="'+d+'" class="'+(d===iso?'cur':'')+(d===std&&d!==iso?' std':'')+'"'+(d===iso?' disabled':'')+' aria-label="'+esc(fmtLong(d))+'"><span>'+gNome(d)+'</span><b>'+dateOf(d).getDate()+'</b><i>'+(occ?'D'+(o.gi+1):'')+'</i></button>';}).join('')+
      '</div>'+(moved?'<button type="button" class="btn sec full" data-mv="'+std+'" style="margin-top:10px">↩︎ Torna al giorno previsto ('+esc(fmtShort(std))+')</button>':'')+
      '<button type="button" class="btn sec full" id="gc-mvx" style="margin-top:8px">Annulla</button></div>';}
  }
  det+='<div class="gx-acts">'+(I.sess?'<button type="button" class="btn" id="gc-open">▶ Apri la sessione</button>'+(gymMoveOpen?'':'<button type="button" class="btn sec" id="gc-mv">↔︎ Sposta in un altro giorno</button>'):'')+
    (I.imp?'<button type="button" class="btn danger" id="gc-deli">🗑 Elimina questo allenamento importato</button>':'<button type="button" class="btn sec" id="gc-tog">'+(I.done?'↩︎ Segna come da fare':'✓ Segna come fatto')+'</button>'+(I.done?'':'<button type="button" class="btn sec" id="gc-skip">'+(I.skip?'↩︎ Annulla “saltato”':'⏭ Salta (non conta negli obiettivi)')+'</button>'))+
    (I.sess&&(gymHasData(L)||I.done)?'<button type="button" class="btn danger" id="gc-del">🗑 Elimina questo allenamento</button>':'')+'</div></div>';
  const dw=['L','M','M','G','V','S','D'].map(x=>'<span class="dw">'+x+'</span>').join('');
  app.innerHTML=bar('Calendario','allenamento')+
    '<div class="card"><div class="calh"><button type="button" id="gc-p" aria-label="Mese precedente">‹</button><b>'+esc(first.toLocaleDateString('it-IT',{month:'long',year:'numeric'}))+'</b><button type="button" id="gc-n" aria-label="Mese successivo">›</button></div>'+
    '<div class="gx-cal">'+dw+cells+'</div>'+
    '<div class="gx-lg"><span><i style="background:var(--ok);border-color:var(--ok)"></i>fatto</span><span><i style="background:var(--sun2);border-color:#6b5520"></i>iniziato</span><span><i style="border-color:var(--sea2)"></i>da fare</span><span><i style="border-color:#5a2a25"></i>non fatto</span><span><i style="border-style:dashed"></i>saltato</span></div>'+
    '<div class="small muted" style="margin-top:8px">Questo mese: '+fatti+' allenament'+(fatti===1?'o':'i')+' fatt'+(fatti===1?'o':'i')+(prog?' su '+prog+' in programma fino a oggi':'')+'.</div></div>'+det;
  const mv=d=>{const dt=new Date(y,m-1+d,1);gymCalM=dt.getFullYear()+'-'+pad(dt.getMonth()+1);vGymCal();};
  $('#gc-p').onclick=()=>mv(-1);$('#gc-n').onclick=()=>mv(1);
  app.querySelectorAll('.gx-cal button[data-d]').forEach(b=>b.onclick=()=>{gymCalSel=b.dataset.d;gymMoveOpen=false;vGymCal();});
  const mo=$('#gc-mv');if(mo)mo.onclick=()=>{gymMoveOpen=true;vGymCal();};
  const mx=$('#gc-mvx');if(mx)mx.onclick=()=>{gymMoveOpen=false;vGymCal();};
  app.querySelectorAll('[data-mv]').forEach(b=>b.onclick=()=>gymSposta(I.w,I.gi,b.dataset.mv));
  const op=$('#gc-open');if(op)op.onclick=()=>{gymSel={w:I.w,gi:I.gi};location.hash='#/allenamento';};
  const di=$('#gc-deli');if(di)di.onclick=()=>{if(!confirm('Eliminare l’allenamento importato del '+fmtShort(iso)+'?'))return;const old=L;DB.del('allenamenti',I.id);toast('🗑 Eliminato',()=>{DB.put('allenamenti',I.id,old);vGymCal();});vGymCal();};
  const sk=$('#gc-skip');if(sk)sk.onclick=()=>{setSkip(iso,'allenamento',!I.skip);toast(I.skip?'↩︎ Non più saltato':'⏭ Allenamento saltato',()=>{setSkip(iso,'allenamento',I.skip);vGymCal();});vGymCal();};
  const tg=$('#gc-tog');if(tg)tg.onclick=()=>{setHabit(iso,'allenamento',!I.done);if(!I.done&&I.skip)setSkip(iso,'allenamento',false);
    if(I.done&&L&&L.fine&&I.id&&!I.imp){const c=Object.assign({},L);delete c.fine;DB.put('allenamenti',I.id,c);}
    if(!I.done&&L&&!L.fine&&I.id)DB.put('allenamenti',I.id,Object.assign({},L,{fine:new Date().toISOString()}));
    toast(I.done?'↩︎ Segnato come da fare':'✓ Segnato come fatto');vGymCal();};
  const dl=$('#gc-del');if(dl)dl.onclick=()=>gymElimina(I.w,I.gi,vGymCal);
}

/* ---------- ▶ Esecuzione: omino animato, muscoli, scheda tecnica e storico ---------- */
let gxRaf=null;
async function vEsercizio(){
  await loadPiano();const key=decodeURIComponent(location.hash.split('/').slice(2).join('/')),wk=/^wu:/.test(key)&&WEX[key.slice(3)]?key.slice(3):null,sc=!wk&&PIANO&&PIANO.schede[key];
  let nome=sc?sc.nome:wk?WEX[wk][0]:'';const usi=[];
  if(PIANO)PIANO.settimane.forEach(s=>s.giorni.forEach(g=>g.esercizi.forEach(e=>{if(e.scheda===key){if(!nome)nome=e.nome;if(!usi.includes(e.nome))usi.push(e.nome);}})));
  const ak=wk||animOf(key,nome);
  if(!sc&&!ak){app.innerHTML=bar('Esecuzione','allenamento')+'<div class="card empty">Esercizio non trovato.</div>';return;}
  const tab=ak?MACT[ak]||{}:{},mx=k=>{const v=tab[k];return Array.isArray(v)?Math.max(...v):v;},ks=Object.keys(tab).filter(k=>mx(k)>=.15).sort((a,b)=>mx(b)-mx(a));
  const storia=Object.values(DB.all('allenamenti')).flatMap(l=>Object.entries(l.esercizi||{}).filter(([n])=>usi.includes(n)).map(([n,v])=>({data:l.data,serie:setsOf(v).filter(x=>x.ok!==false&&(x.kg!==''||x.rip!=='')),note:v.note}))).filter(x=>x.serie.length||x.note).sort((a,b)=>b.data.localeCompare(a.data));
  const tit=s=>s==="What it's for"?'A cosa serve':s.startsWith('Correct execution')?'Esecuzione corretta':s;
  app.innerHTML=bar(nome,'allenamento')+
    (ak?'<div class="card gx-stage"><div id="gx-fig"></div><div class="gx-ph" id="gx-ph"></div><div class="gx-ctl"><button type="button" id="gx-pp">❚❚ Pausa</button><button type="button" id="gx-sl">Lento</button></div></div>'+
      '<div class="card"><div class="hrow" style="border:0;padding-top:0;flex-wrap:wrap"><b>Muscoli al lavoro</b><span class="gx-leg"><i style="background:'+OM.mcol(0)+'"></i>riposo<i style="background:'+OM.mcol(.35)+'"></i>medio<i style="background:'+OM.mcol(1)+'"></i>massimo</span></div>'+
      ks.map(k=>'<div class="gx-mrow"><span>'+MUSN[k]+(mx(k)>=.7?'<em>principale</em>':'')+'</span><span class="gx-mbar"><i id="gx-mb-'+k+'"></i></span><span class="gx-mv" id="gx-mv-'+k+'">0%</span></div>').join('')+
      '<div class="small muted" style="margin-top:6px">L’intensità cambia con la fase del movimento: è una stima di quanto lavora ogni muscolo rispetto al suo massimo in questo esercizio.</div></div>':'')+
    (wk?'<div class="ghd">A cosa serve</div><div class="card">'+esc(WEX[wk][1])+'</div><div class="ghd">Come si fa</div><div class="card">'+esc(WEX[wk][2])+'</div><div class="ghd">Punti chiave</div><div class="card"><ul style="margin:0;padding-left:18px">'+WEX[wk][3].map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div><div class="small muted" style="margin-top:4px">Fa parte del riscaldamento di 5 minuti prima dell’allenamento.</div>':'')+
    (sc?sc.sezioni.map(s=>'<div class="ghd">'+esc(tit(s.titolo))+'</div><div class="card" style="white-space:pre-line">'+esc(s.testo)+'</div>').join(''):'')+
    (sc&&sc.immagini?'<a class="btn sec full" href="'+esc(sc.immagini)+'" target="_blank" rel="noopener">🔗 Immagini su Google</a>':'')+
    (wk?'':'<div class="ghd">Storico</div><div class="card lst gx-hist">'+(storia.length?storia.map(x=>{const t=topSet(x.serie);
      return '<div class="it"><div class="tx"><b>'+fmtShort(x.data)+(t!=null?' · max '+kgTxt(t)+' kg':'')+'</b><span>'+esc(x.serie.map(s=>(s.kg!==''?s.kg+' kg':'')+(s.rip!==''?' × '+s.rip:'')).join(' · '))+'</span>'+(x.note?'<span>📝 '+esc(x.note)+'</span>':'')+'</div></div>';}).join(''):'<div class="empty">Ancora nessuna serie registrata.</div>')+'</div>');
  if(!ak)return;
  const S=SCN[ak];let playing=true,speed=1,t0=null,tt=0,lastLab='',fr=0;
  const fig=$('#gx-fig'),box=OM.vb(S,1.15);
  const draw=t=>{const st=OM.at(S,t),act=OM.actAt(tab,st.lv,st.m);
    fig.innerHTML='<svg viewBox="'+box+'" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Animazione: '+esc(nome)+'">'+OM.figure(S,st.P,act)+'</svg>';
    if(st.lab!==lastLab){lastLab=st.lab;$('#gx-ph').textContent=st.lab;}
    if(fr++%3===0)ks.forEach(k=>{const b=document.getElementById('gx-mb-'+k);if(!b)return;const v=Math.round((act[k]||0)*100);b.style.width=Math.min(100,v)+'%';b.style.background=OM.mcol(act[k]);document.getElementById('gx-mv-'+k).textContent=Math.min(100,v)+'%';});};
  const loop=ts=>{if(!document.body.contains(fig)){gxRaf=null;return;}if(t0==null)t0=ts-tt*1000/speed;tt=(ts-t0)/1000*speed;draw(tt);gxRaf=requestAnimationFrame(loop);};
  cancelAnimationFrame(gxRaf);
  const reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduce){playing=false;$('#gx-pp').textContent='▶ Play';draw(OM.seqOf(S)[0].d+OM.seqOf(S)[1].d);}else gxRaf=requestAnimationFrame(loop);
  $('#gx-pp').onclick=e=>{playing=!playing;e.currentTarget.textContent=playing?'❚❚ Pausa':'▶ Play';if(playing){t0=null;gxRaf=requestAnimationFrame(loop);}else{cancelAnimationFrame(gxRaf);gxRaf=null;}};
  $('#gx-sl').onclick=e=>{speed=speed===1?.5:1;t0=null;e.currentTarget.classList.toggle('on',speed!==1);};
}
