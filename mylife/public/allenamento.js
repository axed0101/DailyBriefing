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
.gx-ext b{display:block;font:700 16px var(--tit);line-height:1.25}
.gx-ext span{display:block;font-size:13px;color:var(--muted);margin-top:2px}
.gx-ext span em{font-style:normal;color:var(--ok)}
.gx-exec{flex:none;display:inline-flex;align-items:center;gap:4px;min-height:36px;padding:6px 9px;border-radius:10px;background:var(--sea2);color:var(--sea);font-weight:700;font-size:12px;text-decoration:none}
.gx-note{margin:12px -16px 0;padding:8px 16px;background:var(--sun2);color:var(--sun);font-size:13px;font-weight:600;border-top:1px solid color-mix(in srgb,var(--sun) 40%,transparent);border-bottom:1px solid color-mix(in srgb,var(--sun) 40%,transparent)}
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
.gx-in::placeholder{color:var(--ter);font-weight:600}
.gx-set.ok .gx-in{border-color:transparent;background:transparent;color:var(--ok)}
.gx-ck{width:42px;height:38px;border-radius:10px;border:1.5px solid var(--line);background:var(--page);font-size:18px;font-weight:800;color:var(--muted);cursor:pointer}
.gx-set.ok .gx-ck{background:var(--ok);border-color:var(--ok);color:var(--suok)}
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
.gx-clock{font:700 26px var(--tit);font-variant-numeric:tabular-nums;line-height:1.1}
.btn.gx-go{background:var(--ok);color:var(--suok)}
.gx-rb{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(12px + env(safe-area-inset-bottom));width:min(608px,calc(100% - 24px));background:var(--card2);border:1.5px solid var(--sun);border-radius:18px;padding:10px 12px;z-index:9;box-shadow:0 10px 30px rgba(0,0,0,.45);display:none}
.gx-rb.on{display:block}
.gx-rb .r1{display:flex;align-items:center;gap:8px}
.gx-rb .t{font:700 28px var(--tit);font-variant-numeric:tabular-nums;min-width:78px;color:var(--sun)}
.gx-rb .l{flex:1;font-size:12px;color:var(--muted);line-height:1.3}
.gx-rb .l b{display:block;color:var(--ink);font-size:13px}
.gx-rb button{min-width:44px;height:40px;border-radius:12px;border:1.5px solid var(--line);background:var(--page);font-weight:700;font-size:13px;cursor:pointer;padding:0 8px}
.gx-rb button.sk{background:var(--sun);border-color:var(--sun);color:var(--suacc)}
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
.gx-wu summary .tx b{display:block;font:700 16px var(--tit)}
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
.gx-wi.ok .tx b{color:var(--muted);text-decoration:line-through;text-decoration-color:var(--ter)}
.gx-wi .gx-ck{flex:none}
.gx-wi.ok .gx-ck{background:var(--ok);border-color:var(--ok);color:var(--suok)}
.gx-wg{margin-top:12px;border:1.5px solid var(--sun);border-radius:16px;overflow:hidden;background:var(--page)}
.gx-wg .gx-stage{border:0;border-radius:0;margin:0}
.gx-wg .in{padding:12px}
.gx-wg .r1{display:flex;align-items:center;gap:10px}
.gx-wg .r1 .tx{flex:1}
.gx-wg .r1 b{display:block;font:700 17px var(--tit)}
.gx-wg .r1 span{display:block;font-size:13px;color:var(--muted)}
.gx-wg .cd{font:700 34px var(--tit);color:var(--sun);font-variant-numeric:tabular-nums}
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
.gx-cal button.done{background:var(--ok);border-color:var(--ok);color:var(--suok)}
.gx-cal button.done i{color:var(--suok)}
.gx-cal button.part{background:var(--sun2);border-color:color-mix(in srgb,var(--sun) 40%,transparent);color:var(--sun)}
.gx-cal button.part i{color:var(--sun)}
.gx-cal button.miss{border-color:color-mix(in srgb,var(--red) 40%,transparent)}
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
.gx-stage{position:relative;padding:0;overflow:hidden;background:radial-gradient(ellipse at 50% 30%,var(--b2),var(--card))}
.gx-stage svg{display:block;width:100%;height:auto;max-height:360px;margin:0 auto}
.gx-ph{position:absolute;left:10px;top:10px;font-size:12px;font-weight:700;background:color-mix(in srgb,var(--b0) 80%,transparent);border:1px solid var(--line);border-radius:8px;padding:3px 8px}
.gx-ctl{display:flex;justify-content:flex-end;gap:6px;padding:0 10px 10px}
.gx-ctl button{background:color-mix(in srgb,var(--b0) 85%,transparent);border:1px solid var(--line);border-radius:10px;padding:6px 11px;font-weight:700;font-size:12px;cursor:pointer}
.gx-ctl button.on{border-color:var(--sea);color:var(--sea)}
.gx-mrow{display:grid;grid-template-columns:1fr 90px 38px;align-items:center;gap:8px;font-size:13px;padding:3px 0}
.gx-mrow em{font-style:normal;font-size:10px;color:var(--red);border:1px solid color-mix(in srgb,var(--red) 40%,transparent);border-radius:6px;padding:0 4px;margin-left:4px}
.gx-mbar{height:7px;background:var(--page);border-radius:4px;overflow:hidden}
.gx-mbar i{display:block;height:100%;width:0;border-radius:4px}
.gx-mv{text-align:right;color:var(--muted);font-size:12px;font-variant-numeric:tabular-nums}
.gx-leg{font-size:11px;color:var(--muted)}
.gx-leg i{display:inline-block;width:9px;height:9px;border-radius:2px;margin:0 3px 0 8px;vertical-align:-1px}
.gx-hist .it .tx span{display:block;font-size:13px;color:var(--muted)}

.gx-exb{display:flex;flex-direction:column;gap:6px;flex:none;align-items:stretch}
.gx-sost{border:1.5px solid var(--line);background:var(--page);border-radius:10px;min-height:32px;padding:4px 8px;font-weight:700;font-size:12px;cursor:pointer;color:var(--muted)}
.gx-alposto{color:var(--sun)!important}
.gx-alposto button{border:0;background:none;color:var(--sea);font-weight:700;font-size:13px;padding:0;cursor:pointer}
.gx-sug{margin-top:10px;padding:8px 12px;border-radius:12px;background:var(--sea2);color:var(--ink);font-size:13px;line-height:1.4}
.gx-n{position:relative}
.gx-n i{position:absolute;right:-6px;top:-6px;font-style:normal;font-size:12px}
.gx-fat{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:6px 0 2px;font-size:12px;color:var(--muted)}
.gx-fat button{border:1.5px solid var(--line);background:var(--page);border-radius:999px;padding:5px 10px;font-size:12px;font-weight:700;cursor:pointer}
.gx-pl{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px;min-height:1px}
.gx-plates{display:inline-flex;align-items:center;gap:4px;min-height:40px}
.gx-plates i{display:inline-flex;align-items:center;justify-content:center;min-width:30px;padding:0 4px;border-radius:6px;font-style:normal;font-size:12px;font-weight:800;box-shadow:inset 0 0 0 1px rgba(0,0,0,.25)}
.gx-plab{font-size:12px;font-weight:700;color:var(--muted,#9AA9B7);margin-right:2px}
/* scheda della serie in corso: blu "oceano profondo" (scelta di Alessio) */
:root:not([data-tema=vela]) .gx-fs .fs-cur{background:linear-gradient(160deg,#0A1322 0%,#0F2B47 60%,#14527A 100%)}
:root:not([data-tema=vela]) .gx-fs .fs-rest~.fs-cur{background:rgba(255,255,255,.05)}
.gx-fs .fs-cur .fs-pl{margin-top:24px;padding-top:16px;border-top:1px solid rgba(255,255,255,.1)}
.gx-fs .fs-cur .fs-ok{margin-top:18px}
.gx-cmp{display:flex;align-items:center;gap:8px}
.gx-spark{width:64px;height:20px;flex:none}
.gx-conf{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:70}
body.gx-noscroll{overflow:hidden}
body.gx-noscroll .gx-rb,body.gx-noscroll #tabbar{display:none}
.gx-sheet{position:fixed;inset:0;z-index:50;background:var(--page);overflow-y:auto;-webkit-overflow-scrolling:touch}
.gx-sh-in{max-width:640px;margin:0 auto;padding:max(14px,env(safe-area-inset-top)) 16px calc(40px + env(safe-area-inset-bottom))}
.gx-sh-top{display:flex;align-items:center;gap:10px;margin-bottom:6px}
.gx-sh-top b{flex:1;font:700 20px var(--tit)}
.gx-sh-top .x,.fs-top .x{width:40px;height:40px;font-size:18px;color:var(--ink);border:1.5px solid var(--line);background:var(--card)}
.gx-plist{display:flex;flex-direction:column}
.gx-pick{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:0;border-top:1px solid var(--line);background:none;padding:8px 2px;cursor:pointer;text-decoration:none;color:var(--ink)}
.gx-pick:first-child{border-top:0}
.gx-pick.on{background:var(--sea2);border-radius:12px}
.gx-pick .gx-th{width:56px;height:44px;flex:none}
.gx-pick .tx{flex:1}.gx-pick .tx b{display:block;font-weight:600;font-size:15px}.gx-pick .tx span{display:block;font-size:12px;color:var(--muted)}
.gx-thn{display:flex!important;align-items:center;justify-content:center;font-weight:800;color:var(--muted);font-size:14px}
.gx-sogrp{border-top:1px solid var(--line);padding:4px 0}.gx-sogrp summary{cursor:pointer;font-weight:700;padding:8px 0}
.gx-soconf{position:sticky;bottom:0;margin-top:12px;padding:12px;border-radius:16px;background:var(--card2);border:1.5px solid var(--sea);box-shadow:0 -6px 20px rgba(0,0,0,.35)}
.gx-ck-card summary,.gx-sum summary{list-style:none;display:flex;align-items:center;gap:10px;cursor:pointer}
.gx-ck-card summary::-webkit-details-marker{display:none}
.gx-ck-card summary .tx{flex:1}.gx-ck-card summary .tx b{display:block;font:700 16px var(--tit)}.gx-ck-card summary .tx span{display:block;font-size:13px;color:var(--muted)}
.gx-ckrow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid var(--line)}
.gx-ckrow:first-of-type{margin-top:10px}
.gx-stp{display:flex;align-items:center;gap:8px}
.gx-stp button{width:40px;height:40px;border-radius:50%;border:1.5px solid var(--line);background:var(--page);font-size:20px;font-weight:700;cursor:pointer}
.gx-stp b{min-width:40px;text-align:center;font-size:18px}
.gx-en{display:flex;gap:4px}.gx-en button{width:40px;height:40px;border-radius:12px;border:1.5px solid var(--line);background:var(--page);font-size:20px;cursor:pointer}
.gx-en button[aria-pressed=true]{border-color:var(--sun);background:var(--sun2)}
.gx-mub{display:flex;align-items:center;gap:12px;text-decoration:none;color:var(--ink)}
.gx-mub .tx{flex:1}.gx-mub .tx b{display:block}.gx-mub .tx span{display:block;font-size:13px;color:var(--muted)}.gx-mub .go{color:var(--muted);font-size:22px}
.gx-week .gx-wk-top{display:flex;align-items:center;gap:14px;margin-bottom:8px}
.gx-ring{width:72px;height:72px;flex:none}
.gx-week .tx b{display:block;font:700 16px var(--tit)}.gx-week .tx span{display:block;font-size:13px;color:var(--muted)}
.gx-body{display:block;width:100%;max-width:360px;margin:4px auto 0}
.gx-lg2{display:flex;align-items:center;gap:6px;justify-content:center;font-size:11px;color:var(--muted);margin-top:4px;flex-wrap:wrap}
.gx-lg2 i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-left:6px}
.gx-mlist{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.gx-mlist span{background:var(--page);border-radius:999px;padding:3px 10px;font-size:12px;color:var(--muted)}.gx-mlist b{color:var(--ink);font-weight:600}
.gx-seg{display:flex;gap:4px;background:var(--page);border-radius:12px;padding:3px;margin-bottom:8px;overflow-x:auto}
.gx-seg button{flex:1 0 auto;border:0;background:none;border-radius:9px;padding:7px 8px;font-size:12px;font-weight:700;color:var(--muted);cursor:pointer;white-space:nowrap}
.gx-seg button[aria-selected=true]{background:var(--card2);color:var(--ink)}
.gx-chwrap{position:relative}
.gx-chart{display:block;width:100%;height:auto;touch-action:pan-y}
.gx-tip{position:absolute;top:0;width:130px;background:var(--card2);border:1px solid var(--line);border-radius:10px;padding:6px 8px;font-size:12px;pointer-events:none;box-shadow:0 6px 16px rgba(0,0,0,.35)}
.gx-mug{margin-top:6px}
.gx-mu-in .gx-stp{margin-top:2px}
.gx-met-stage{display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:center;margin:12px 0}
.gx-met-fig{background:var(--card);border-radius:16px;min-height:150px}.gx-met-fig svg{display:block;width:100%;height:auto}
.gx-met-big{text-align:center}.gx-met-big #gx-met-ph{font-weight:800;font-size:15px;min-height:22px}
.gx-met-big .n{font:800 64px/1 var(--tit);font-variant-numeric:tabular-nums;margin:6px 0}
.gx-met-bar{height:8px;border-radius:99px;background:var(--line);overflow:hidden;margin:6px 0}.gx-met-bar i{display:block;height:100%;width:0;background:var(--sea)}
.gx-tsteps{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}
.gx-tstep{background:var(--card);border-radius:14px;padding:8px 10px}.gx-tstep span{font-size:12px;color:var(--muted)}
.gx-tstep div{display:flex;align-items:center;justify-content:space-between;margin-top:4px}
.gx-tstep button{width:36px;height:36px;border-radius:50%;border:1.5px solid var(--line);background:var(--page);font-size:18px;font-weight:700;cursor:pointer}
.gx-fs{position:fixed;inset:0;z-index:40;background:var(--page);display:flex;flex-direction:column;padding:max(10px,env(safe-area-inset-top)) 0 env(safe-area-inset-bottom)}
.fs-top{display:flex;align-items:center;gap:10px;padding:0 16px;max-width:640px;width:100%;margin:0 auto}
.fs-top .tx{flex:1;text-align:center}.fs-top .tx b{display:block;font-size:14px;color:var(--muted)}
.fs-top .gx-clock{font-size:22px}
.fs-dots{display:flex;justify-content:center;gap:6px;padding:10px 16px}
.fs-dots button{width:26px;height:8px;border-radius:99px;border:0;background:var(--line);cursor:pointer;padding:0}
.fs-dots button.part{background:var(--sun2)}.fs-dots button.done{background:var(--ok)}.fs-dots button.on{outline:2px solid var(--sea);outline-offset:2px}
.fs-body{flex:1;overflow-y:auto;padding:0 16px 12px;max-width:640px;width:100%;margin:0 auto}
.fs-exh{display:flex;gap:12px;align-items:center}
.fs-fig{width:120px;height:96px;flex:none;border-radius:16px;background:radial-gradient(ellipse at 50% 30%,var(--b2),var(--card));overflow:hidden}.fs-fig svg{display:block;width:100%;height:100%}
.fs-exh .tx{flex:1}.fs-exh .tx>span{display:block;font-size:12px;color:var(--muted)}.fs-exh .tx b{display:block;font:700 20px/1.2 var(--tit);margin:2px 0}
.fs-links{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.fs-links a,.fs-links button{border:0;background:var(--sea2);color:var(--sea);border-radius:999px;padding:5px 10px;font-weight:700;font-size:12px;text-decoration:none;cursor:pointer}
.fs-sets{display:flex;gap:6px;overflow-x:auto;margin-top:12px;padding-bottom:4px}
.fs-sets button{flex:1 0 64px;min-height:64px;border-radius:14px;border:1.5px solid var(--line);background:var(--card);cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative;padding:4px}
.fs-sets button span{font-size:11px;color:var(--muted);font-weight:700}.fs-sets button b{font-size:16px}.fs-sets button i{font-style:normal;font-size:12px;color:var(--muted)}
.fs-sets button em{position:absolute;top:2px;right:4px;font-style:normal;font-size:11px}
.fs-sets button.cur{border-color:var(--sea);background:var(--sea2)}
.fs-sets button.ok{border-color:var(--ok);background:var(--okbg)}.fs-sets button.ok b,.fs-sets button.ok i{color:var(--ok)}
.fs-cur{margin-top:12px;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:14px}
.fs-steps{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}
.fs-st{background:var(--page);border-radius:16px;padding:10px;text-align:center}
.fs-st>span{font-size:12px;color:var(--muted);font-weight:700;text-transform:uppercase;letter-spacing:.05em}
.fs-st div{display:flex;align-items:center;justify-content:space-between;gap:4px;margin-top:6px}
.fs-st button{width:48px;height:48px;border-radius:50%;border:1.5px solid var(--line);background:var(--card);font-size:24px;font-weight:700;cursor:pointer;flex:none}
.fs-st b{font:800 30px var(--tit);font-variant-numeric:tabular-nums}
.fs-pl{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;margin-top:10px}
.fs-ok{width:100%;min-height:56px;font-size:18px;margin-top:12px}
.fs-rest{margin-top:12px;text-align:center;background:var(--card);border:1.5px solid var(--sun);border-radius:20px;padding:12px}
.fs-rt{font:800 52px/1.1 var(--tit);color:var(--sun);font-variant-numeric:tabular-nums}
.fs-rbar{height:6px;border-radius:99px;background:var(--line);overflow:hidden;margin:6px 0}.fs-rbar i{display:block;height:100%;background:var(--sun)}
.fs-rbtn{display:flex;gap:8px;justify-content:center;margin-top:8px}
.fs-rbtn button{min-width:60px;height:44px;border-radius:12px;border:1.5px solid var(--line);background:var(--page);font-weight:700;cursor:pointer}
.fs-rbtn .sk{background:var(--sun);border-color:var(--sun);color:var(--suacc)}
.fs-done{margin-top:14px;text-align:center;font-weight:700;color:var(--ok)}
.fs-nav{display:flex;gap:8px;padding:8px 16px;max-width:640px;width:100%;margin:0 auto}
.fs-nav button{flex:1;min-height:46px;border-radius:14px;border:1.5px solid var(--line);background:var(--card);font-weight:700;cursor:pointer}
.fs-nav button:disabled{opacity:.35}

.gx-ex>summary{list-style:none;cursor:pointer}
.gx-ex>summary::-webkit-details-marker{display:none}
.gx-ex>summary::after{content:'▾';color:var(--muted);font-size:18px;flex:none}
.gx-ex[open]>summary::after{content:'▴'}
.gx-exb2{flex-direction:row!important;flex-wrap:wrap;gap:8px;margin-top:12px}
.gx-exb2>*{flex:1 1 auto}

.fs-wul{display:flex;flex-direction:column;margin-top:12px}
.fs-wul button{display:grid;grid-template-columns:28px 1fr auto 30px;align-items:center;gap:8px;min-height:50px;border:0;border-top:1px solid rgba(var(--v,255,255,255),.07);background:none;color:var(--sec,#9AA9B7);text-align:left;padding:0 4px;cursor:pointer}
.fs-wul button:first-child{border-top:0}
.fs-wul button span{font-weight:700;font-size:14px}.fs-wul button b{font-weight:600;font-size:15px;color:var(--ink)}.fs-wul button i{font-style:normal;font-size:13px}
.fs-wul button::after{content:"";width:24px;height:24px;border-radius:50%;border:2px solid var(--bordo,#435466);box-sizing:border-box}
.fs-wul button.ok::after{border:0;background:var(--ok)}
.fs-wul button.ok b{color:var(--sec,#9AA9B7);text-decoration:line-through}
.fs-wul button.cur b{color:var(--acc,#F3B52F)}
.fs-dots .fs-dwu{flex:.6!important}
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
  if(typeof LIBNOME!=='undefined'&&LIBNOME[nome]&&!(NOME2SCHEDA||{})[nome]){const eq=LIBEQ[LIBNOME[nome].id],pn=eq&&Object.keys(NOME2SCHEDA||{}).find(n=>NOME2SCHEDA[n]===eq);return pn?famiglia(pn):'n:'+nome;}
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
function gxBeep(n){try{if(!actx)return;for(let i=0;i<n;i++){const o=actx.createOscillator(),g=actx.createGain(),t=actx.currentTime+i*.25;o.frequency.value=880;o.connect(g);g.connect(actx.destination);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.3,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.18);o.start(t);o.stop(t+.2);}}catch(e){}}
function startRest(sec,key,nome,prossimo){unlockAudio();REST={end:Date.now()+sec*1000,tot:sec,key,nome,prossimo:prossimo||''};saveRest();
  nativo({tipo:'recupero',inizio:Date.now(),fine:REST.end,secondi:sec,esercizio:nome||'',prossimo:prossimo||''});tick();}
function stopRest(){const c=!!REST;REST=null;saveRest();if(c)nativo({tipo:'recupero-stop'});tick();}
function restBar(){
  let el=document.getElementById('gx-rb');
  if(!el){el=document.createElement('div');el.id='gx-rb';el.className='gx-rb';
    el.innerHTML='<div class="r1"><span class="t" id="gx-rt">0:00</span><span class="l"><b>Recupero</b><span id="gx-rn"></span></span><button type="button" data-d="-15">−15</button><button type="button" data-d="15">+15</button><button type="button" class="sk" id="gx-rs">Salta</button></div><div class="m"><i id="gx-rm"></i></div>';
    document.body.appendChild(el);
    el.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{if(!REST)return;const d=+b.dataset.d;REST.end+=d*1000;REST.tot=Math.max(1,REST.tot+d);saveRest();nativo({tipo:'recupero',fine:REST.end,secondi:REST.tot,esercizio:REST.nome||'',prossimo:REST.prossimo||''});tick();});
    el.querySelector('#gx-rs').onclick=stopRest;}
  return el;
}
function tick(){
  const el=restBar(),now=Date.now();
  if(REST&&now>=REST.end){const was=REST;stopRest();gxBeep(3);try{navigator.vibrate&&navigator.vibrate([200,100,200]);}catch(e){}
    if(Date.now()-was.end<5000)toast('Recupero finito: '+(was.prossimo||'tocca alla prossima serie'));
    if(document.querySelector('.gx-fs')&&typeof lastView!=='undefined'&&lastView==='allenamento')vAllenamento();return;}
  el.classList.toggle('on',!!REST);document.body.classList.toggle('gx-resting',!!REST);
  document.querySelectorAll('.gx-rest').forEach(b=>{const on=REST&&b.dataset.key===REST.key;b.classList.toggle('on',!!on);
    const bar=b.querySelector('i b'),lab=b.querySelector('span');
    if(on){const left=(REST.end-now)/1000;bar.style.width=(100*left/REST.tot)+'%';lab.textContent=mmss(left);}else{bar.style.width='0';lab.textContent=mmss(+b.dataset.sec);}});
  if(REST){const left=(REST.end-now)/1000;$('#gx-rt').textContent=mmss(left);$('#gx-rn').textContent=REST.nome||'';$('#gx-rm').style.width=(100*left/REST.tot)+'%';}
  document.querySelectorAll('[data-clock]').forEach(c=>{c.textContent=mmss((now-(+c.dataset.clock))/1000);});
  const fr=document.getElementById('fs-rt');if(fr&&REST){const left=(REST.end-now)/1000;fr.textContent=mmss(left);const fb=document.getElementById('fs-rbar');if(fb)fb.style.width=(100*left/REST.tot)+'%';}
}
setInterval(tick,250);
document.addEventListener('pointerdown',unlockAudio,{once:true});

/* ---------- 🏋️ pagina Allenamento ---------- */
let gymSel=null,gymT=null,gymFlush=null;
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&gymFlush){clearTimeout(gymT);gymFlush();}});
function animThumb(e){const k=e._anim||animOf(e.scheda,e.nome);if(!k)return '';const sc=scenaDi(k);if(!sc)return '';const q=OM.seqOf(sc);return OM.svg(sc,MACT[k]||{},q[0].d+q[1].d-.01);}
/* =====================================================================
   ⭐ Allenamento interattivo: libreria degli esercizi e sostituzione,
   record, grafici, progressione, dischi, schermo intero, metronomo,
   riepilogo, mappa dei muscoli, obiettivo muscle-up, check-in e ponte
   con l'app iPhone (notifiche e Live Activity del recupero)
   ===================================================================== */

/* ---------- 📚 libreria degli esercizi più conosciuti ---------- */
/* id|nome|gruppo|attrezzo|schema|animazione[:carico]|come si fa|punto;punto */
const LIB_TXT=`
panca-bb|Panca piana con bilanciere|Petto|bilanciere|sp-or|bench|Sdraiato in panca, scendi con il bilanciere al petto medio e spingi fino a braccia tese.|Scapole strette e piedi ben piantati;Gomiti a circa 45° dal busto
panca-db|Panca piana con manubri|Petto|manubri|sp-or|bench:db|Come la panca con il bilanciere, ma con un manubrio per mano: più escursione e più lavoro di stabilità.|Scendi finché i manubri sono all'altezza del petto;In alto avvicinali senza farli sbattere
panca-incl-bb|Panca inclinata con bilanciere|Petto|bilanciere|sp-or|incline:bb|Schienale a 30–45°: il lavoro si sposta sulla parte alta del petto e sulle spalle.|Bilanciere verso la parte alta dello sterno;Non inclinare oltre 45°
panca-incl-db|Panca inclinata con manubri|Petto|manubri|sp-or|incline|Schienale a 30–45°, un manubrio per mano: petto alto con ampia escursione.|Polsi sopra i gomiti;Scendi lento, 2–3 secondi
panca-decl|Panca declinata|Petto|bilanciere|sp-or|bench|Panca con la testa più in basso: lavora la parte bassa del petto con poco stress sulle spalle.|Piedi bloccati sotto i rulli;Bilanciere verso la parte bassa del petto
piegamenti|Piegamenti (push-up)|Petto|corpo libero|sp-or|w_push|Mani poco più larghe delle spalle, corpo in linea: scendi fino a sfiorare il pavimento e risali.|Addome e glutei contratti;Gomiti a 45°, non a T
piegamenti-zav|Piegamenti zavorrati|Petto|corpo libero|sp-or|w_push|Piegamenti con un disco sulla schiena o un giubbotto zavorrato.|Il disco va sulle scapole, non sulla zona lombare;Corpo rigido come una tavola
chest-press|Chest press alla macchina|Petto|macchina|sp-or||Seduto alla macchina, spingi le maniglie in avanti fino a braccia quasi tese.|Maniglie all'altezza del petto;Scapole appoggiate allo schienale
croci-db|Croci con manubri|Petto|manubri|sp-or||Sdraiato in panca, apri le braccia di lato con i gomiti morbidi e richiudile sopra il petto.|Gomiti leggermente piegati e fissi;Scendi solo finché senti allungare il petto
croci-cavi|Croci ai cavi|Petto|cavi|sp-or||In piedi tra i due cavi, porta le maniglie davanti al petto con un movimento ad arco.|Busto leggermente inclinato in avanti;Stringi il petto 1 secondo in fondo
pec-deck|Pec deck|Petto|macchina|sp-or||Seduto alla macchina, avvicina i cuscinetti davanti al petto e torna lento.|Spalle basse;Controlla il ritorno
dip-parallele|Dip alle parallele|Petto|corpo libero|dip|dip|Alle parallele, scendi piegando i gomiti con il busto un po' in avanti e risali a braccia tese.|Scendi fino a circa 90° al gomito;Spalle lontane dalle orecchie
military|Military press con bilanciere|Spalle|bilanciere|sp-ve|ohp|In piedi, spingi il bilanciere dalle spalle sopra la testa fino a braccia tese.|Glutei e addome contratti;La testa passa avanti quando il bilanciere supera la fronte
shoulder-db|Shoulder press con manubri|Spalle|manubri|sp-ve|ohp:db|Seduto o in piedi, spingi i manubri dalle spalle sopra la testa.|Polsi sopra i gomiti;Non inarcare la schiena
arnold|Arnold press|Spalle|manubri|sp-ve|ohp:db|Parti con i palmi verso di te e ruotali in avanti mentre spingi sopra la testa.|Rotazione fluida;Movimento lento e controllato
push-press|Push press|Spalle|bilanciere|sp-ve|ohp|Come il military, ma con una piccola spinta delle gambe per partire: permette carichi più alti.|Piccolo piegamento delle ginocchia, busto dritto;Blocca le braccia in alto
pike|Pike push-up|Spalle|corpo libero|sp-ve|w_pike|Bacino alto a V rovesciata: piega i gomiti portando la testa verso il pavimento e risali.|Testa e mani formano un triangolo;Piedi rialzati per renderlo più duro
landmine|Landmine press|Spalle|bilanciere|sp-ve||Un'estremità del bilanciere a terra: spingi l'altra in avanti e in alto con una mano.|Busto fermo, non ruotare;Ottimo se la spalla dà fastidio sopra la testa
alzate-lat|Alzate laterali con manubri|Spalle|manubri|alz-lat|lateral|Braccia lungo i fianchi, apri di lato fino all'altezza delle spalle e scendi lento.|Gomiti morbidi;Niente slancio
alzate-cavo|Alzate laterali al cavo|Spalle|cavi|alz-lat|lateral|Come le alzate con il manubrio, ma il cavo tiene la tensione anche in basso.|Un braccio alla volta;Busto fermo
alzate-band|Alzate laterali con elastico|Spalle|elastico|alz-lat|lateral|Pesta l'elastico e apri le braccia di lato fino alle spalle.|Più tensione in alto;Ritmo costante
tirate-mento|Tirate al mento (upright row)|Spalle|bilanciere|alz-lat||Tira il bilanciere lungo il corpo fino al petto con i gomiti in fuori e in alto.|Presa larga per le spalle;Fermati all'altezza del petto
face-pull-cavo|Face pull al cavo|Spalle|cavi|delt-post|facepull|Corda all'altezza del viso: tira verso la fronte aprendo i gomiti in alto.|Gomiti alti, scapole strette;Ruota le mani verso l'esterno alla fine
face-pull-band|Face pull con elastico|Spalle|elastico|delt-post|facepull|Elastico fissato all'altezza del viso: tira verso la fronte con i gomiti alti.|Tieni 1 secondo in fondo;Niente slancio
reverse-fly|Alzate posteriori con manubri|Spalle|manubri|delt-post||Busto inclinato in avanti, apri le braccia di lato stringendo le scapole.|Gomiti morbidi;Collo neutro
pull-apart|Band pull-apart|Spalle|elastico|delt-post||Elastico davanti al petto a braccia tese: aprilo fino a toccare il petto.|Braccia tese;Scapole strette in fondo
y-raise|Alzate a Y|Spalle|corpo libero|delt-post|w_yraise|A pancia in giù, braccia a Y: solleva le braccia e tieni 2 secondi.|Pollici in alto;Scapole giù prima di alzare
skull-bb|French press (skull crusher)|Tricipiti|bilanciere|tri|skull|Sdraiato, braccia verticali: piega solo i gomiti portando il bilanciere verso la fronte e risali.|Gomiti fermi e stretti;Scendi lento
skull-db|Skull crusher con manubri|Tricipiti|manubri|tri|skull:db|Come il french press, con un manubrio per mano e i palmi che si guardano.|Gomiti verso il soffitto;Movimento solo dell'avambraccio
pushdown|Push-down ai cavi|Tricipiti|cavi|tri||In piedi al cavo alto, spingi la barra o la corda verso il basso fino a braccia tese.|Gomiti incollati ai fianchi;Apri la corda in fondo
pushdown-band|Push-down con elastico|Tricipiti|elastico|tri||Elastico fissato in alto: spingi verso il basso fino a braccia tese.|Gomiti fermi;Tieni 1 secondo in fondo
french-db|Estensioni sopra la testa con manubrio|Tricipiti|manubri|tri||Manubrio con due mani sopra la testa: scendi dietro la nuca e risali.|Gomiti stretti verso l'alto;Grande allungamento del tricipite
panca-stretta|Panca presa stretta|Tricipiti|bilanciere|tri|bench|Panca con le mani alla larghezza delle spalle: più lavoro per i tricipiti.|Gomiti lungo i fianchi;Bilanciere verso la parte bassa del petto
diamante|Piegamenti a diamante|Tricipiti|corpo libero|tri|w_push|Mani unite sotto il petto a formare un rombo, gomiti vicini al corpo.|Gomiti che scorrono lungo i fianchi;Corpo in linea
dip-panca|Dip su panca|Tricipiti|corpo libero|tri||Mani sulla panca dietro di te: piega i gomiti scendendo con il bacino e risali.|Gomiti indietro, non in fuori;Fermati a 90°
kickback|Kickback con manubrio|Tricipiti|manubri|tri||Busto inclinato, gomito fermo vicino al fianco: distendi il braccio all'indietro.|Braccio parallelo al busto;Stringi in fondo
curl-bb|Curl con bilanciere|Bicipiti|bilanciere|bic|curl|In piedi, piega i gomiti portando il bilanciere verso le spalle e scendi lento.|Gomiti fermi ai fianchi;Niente slancio con la schiena
curl-ez|Curl con bilanciere EZ|Bicipiti|bilanciere|bic|curl|Come il curl con il bilanciere dritto, ma la presa angolata è più comoda per i polsi.|Gomiti fermi;Discesa in 2–3 secondi
curl-db|Curl con manubri|Bicipiti|manubri|bic|hammer|Un manubrio per mano: ruota il palmo verso l'alto mentre sali.|Alterna o insieme;Gomiti fermi
hammer|Hammer curl|Bicipiti|manubri|bic|hammer|Curl con i palmi che si guardano: lavora anche avambracci e brachiale.|Polsi dritti;Gomiti fermi
curl-incl|Curl su panca inclinata|Bicipiti|manubri|bic|icurl|Seduto con lo schienale inclinato, braccia giù: grande allungamento del bicipite.|Gomiti dietro il busto;Scendi fino a braccia tese
curl-conc|Curl di concentrazione|Bicipiti|manubri|bic||Seduto, gomito appoggiato all'interno della coscia: curl lento con un braccio.|Spalla ferma;Stringi in alto
curl-scott|Curl alla panca Scott|Bicipiti|bilanciere|bic||Braccia appoggiate al cuscino inclinato: curl senza poter barare.|Non distendere del tutto di colpo;Lento in discesa
curl-cavo|Curl al cavo|Bicipiti|cavi|bic||Curl al cavo basso: tensione costante per tutto il movimento.|Gomiti fermi;Stringi in alto
curl-band|Curl con elastico|Bicipiti|elastico|bic||Pesta l'elastico e fai il curl: più duro in alto.|Gomiti fermi;Ritmo controllato
trazioni|Trazioni (pull-up)|Dorso|corpo libero|tir-ve|pull|Presa prona poco più larga delle spalle: tira fino a portare il mento sopra la sbarra.|Inizia abbassando le scapole;Gomiti verso i fianchi
trazioni-zav|Trazioni zavorrate|Dorso|corpo libero|tir-ve|wpull|Trazioni con un peso appeso alla cintura o tra i piedi.|Stessa tecnica delle trazioni;Discesa controllata
chin-up|Trazioni presa supina (chin-up)|Dorso|corpo libero|tir-ve|pull|Palmi verso di te alla larghezza delle spalle: più lavoro per i bicipiti.|Petto verso la sbarra;Scendi in 3 secondi
trazioni-band|Trazioni assistite con elastico|Dorso|elastico|tir-ve|pull|Elastico agganciato alla sbarra sotto il ginocchio o il piede: aiuta nella parte bassa.|Elastico più sottile man mano che migliori;Stessa tecnica delle trazioni
lat-machine|Lat machine|Dorso|cavi|tir-ve||Seduto, tira la barra verso la parte alta del petto con i gomiti verso il basso.|Petto in fuori;Non tirare dietro la nuca
lat-band|Lat pulldown con elastico|Dorso|elastico|tir-ve||Elastico fissato in alto: tira verso il petto come alla lat machine.|Scapole giù;Gomiti verso i fianchi
pulldown-tesi|Pulldown a braccia tese|Dorso|cavi|tir-ve|sapd|Braccia tese dall'alto verso le cosce: isola i dorsali.|Gomiti morbidi e fissi;Busto leggermente inclinato
rematore-bb|Rematore con bilanciere|Dorso|bilanciere|tir-or|bbrow|Busto inclinato in avanti, tira il bilanciere verso l'addome e scendi lento.|Schiena neutra;Gomiti vicini al corpo
pendlay|Pendlay row|Dorso|bilanciere|tir-or|bbrow|Busto parallelo al pavimento, il bilanciere riparte da terra a ogni ripetizione.|Tirata esplosiva;Schiena piatta
rematore-db|Rematore con manubrio|Dorso|manubri|tir-or|dbrow|Una mano sulla panca, tira il manubrio verso l'anca con l'altro braccio.|Gomito verso l'anca;Busto fermo
pulley|Pulley basso (rematore ai cavi)|Dorso|cavi|tir-or||Seduto, tira la maniglia verso l'addome stringendo le scapole.|Busto fermo;Petto in fuori
tbar|Rematore T-bar|Dorso|bilanciere|tir-or|bbrow|Bilanciere fissato a terra da un lato: tira l'altra estremità verso il petto.|Schiena neutra;Stringi le scapole in alto
rematore-panca|Rematore su panca inclinata|Dorso|manubri|tir-or||Pancia appoggiata alla panca inclinata: tira i manubri senza aiutarti con la schiena.|Petto fermo sullo schienale;Gomiti verso i fianchi
rematore-inv|Rematore inverso|Dorso|corpo libero|tir-or||Sotto un bilanciere nel rack: tira il petto alla sbarra con il corpo rigido.|Corpo in linea;Più orizzontale = più duro
shrug-bb|Scrollate con bilanciere|Dorso|bilanciere|trap||Bilanciere davanti alle cosce: solleva le spalle verso le orecchie e scendi.|Braccia tese;Tieni 1 secondo in alto
shrug-db|Scrollate con manubri|Dorso|manubri|trap||Un manubrio per lato: solleva le spalle verso le orecchie.|Non ruotare le spalle;Lento
squat-bb|Squat con bilanciere|Gambe|bilanciere|squat|bsquat|Bilanciere sulle spalle, scendi portando il bacino indietro fino alle cosce parallele e risali.|Ginocchia nella direzione delle punte;Addome contratto, schiena neutra
front-squat|Front squat|Gambe|bilanciere|squat|bsquat|Bilanciere davanti sulle spalle: busto più dritto e più lavoro per i quadricipiti.|Gomiti alti;Petto in fuori
goblet|Goblet squat|Gambe|manubri|squat|w_squat|Manubrio tenuto davanti al petto: ottimo per imparare lo squat profondo.|Gomiti tra le ginocchia in basso;Talloni a terra
leg-press|Leg press|Gambe|macchina|squat||Spingi la pedana con i piedi alla larghezza delle spalle e torna fino a 90°.|Non staccare il bacino;Non bloccare le ginocchia
hack|Hack squat|Gambe|macchina|squat||Alla macchina, schiena appoggiata: scendi in squat e risali.|Piedi a metà pedana;Scendi profondo
box-squat|Box squat|Gambe|bilanciere|squat|bsquat|Squat fino a sederti su un box, poi risali: insegna la profondità giusta.|Siediti senza rilassarti;Tibie verticali
bulgaro|Squat bulgaro|Gambe|manubri|affondo||Piede dietro sulla panca: scendi in verticale con la gamba avanti.|Peso sulla gamba avanti;Scendi in 3 secondi
affondi|Affondi con manubri|Gambe|manubri|affondo|w_lunge|Un passo lungo in avanti, scendi fino a sfiorare il pavimento con il ginocchio dietro.|Busto dritto;Ginocchio sopra il piede
step-up|Step-up sulla panca|Gambe|manubri|affondo||Sali sulla panca spingendo con la gamba davanti, poi scendi lento.|Spingi con il tallone;Non darti lo slancio con la gamba dietro
stacco|Stacco da terra|Gambe|bilanciere|hinge|rdl|Bilanciere a terra sopra la metà del piede: sollevalo spingendo con le gambe e chiudendo le anche.|Schiena neutra dall'inizio alla fine;Bilanciere attaccato alle gambe
rdl|Stacco rumeno|Gambe|bilanciere|hinge|rdl|Dalla posizione eretta, porta le anche indietro con le ginocchia morbide finché senti tirare i femorali.|Schiena neutra;Bilanciere lungo le cosce
rdl-db|Stacco rumeno con manubri|Gambe|manubri|hinge|rdl:db|Come lo stacco rumeno, con un manubrio per mano.|Anche indietro;Manubri vicini alle gambe
stacco-sumo|Stacco sumo|Gambe|bilanciere|hinge|rdl|Piedi molto larghi e mani dentro le gambe: busto più dritto.|Ginocchia in fuori;Spingi il pavimento lontano
good-morning|Good morning|Gambe|bilanciere|hinge||Bilanciere sulle spalle, inclina il busto in avanti portando le anche indietro.|Schiena neutra;Carichi leggeri
hip-thrust|Hip thrust|Gambe|bilanciere|hinge|w_bridge|Spalle sulla panca, bilanciere sulle anche: spingi il bacino in alto.|Spingi con i talloni;Stringi i glutei in alto
kb-swing|Swing con kettlebell|Gambe|kettlebell|hinge||Slancia il kettlebell fino all'altezza del petto con una spinta esplosiva delle anche.|La forza viene dalle anche, non dalle braccia;Schiena neutra
leg-curl|Leg curl sdraiato|Gambe|macchina|fem|legcurl|A pancia in giù, porta i talloni verso i glutei e torna lento.|Bacino fermo sul cuscino;Discesa controllata
leg-curl-seduto|Leg curl seduto|Gambe|macchina|fem||Seduto alla macchina, spingi il rullo verso il basso piegando le ginocchia.|Schiena appoggiata;Stringi in fondo
nordic|Nordic curl|Gambe|corpo libero|fem||In ginocchio con i talloni bloccati: scendi in avanti lentamente frenando con i femorali.|Corpo dritto dalle ginocchia alla testa;Aiutati con le mani in fondo
leg-ext|Leg extension|Gambe|macchina|quad|legext|Seduto, distendi le ginocchia sollevando il rullo e scendi lento.|Stringi 1 secondo in alto;Schiena appoggiata
sissy|Sissy squat|Gambe|corpo libero|quad||Sulle punte, porta le ginocchia avanti e il busto indietro tenendoti a un appoggio.|Bacino in linea con il busto;Movimento lento
calf-bb|Calf raise in piedi con bilanciere|Polpacci|bilanciere|polp|calf|In piedi con il bilanciere, sali sulle punte e scendi fino al massimo allungamento.|Pausa in alto e in basso;Ginocchia tese
calf-seduto|Calf raise seduto|Polpacci|macchina|polp||Seduto con il peso sulle ginocchia: sali sulle punte.|Lavora il soleo;Escursione completa
calf-singolo|Calf raise su una gamba|Polpacci|manubri|polp|calf:none|Su un gradino, una gamba alla volta con un manubrio in mano.|Tallone sotto il gradino in basso;Tieniti con l'altra mano
ab-wheel|Ab wheel (ruota addominale)|Core|attrezzo|core|abwheel|In ginocchio, fai rotolare la ruota in avanti tenendo la schiena ferma e torna indietro.|Non inarcare la schiena;Fermati prima di perdere la posizione
plank|Plank|Core|corpo libero|core||Avambracci a terra, corpo dritto dalla testa ai talloni: tieni la posizione.|Glutei e addome contratti;Bacino né alto né basso
leg-raise|Leg raise alla sbarra|Core|sbarra|core||Appeso alla sbarra, solleva le gambe tese fino all'orizzontale senza dondolare.|Niente slancio;Scendi lento
crunch-cavo|Crunch al cavo|Core|cavi|core||In ginocchio davanti al cavo alto: arrotola il busto portando i gomiti verso le ginocchia.|Il bacino resta fermo;Espira mentre scendi
hollow|Hollow body hold|Core|corpo libero|core|w_hollow|Supino, schiena schiacciata a terra, solleva spalle e gambe tese.|La lombare non si stacca;Gambe più alte se la schiena si inarca
dead-bug|Dead bug|Core|corpo libero|core|w_deadbug|Supino, distendi braccio e gamba opposti senza staccare la lombare.|Espira mentre distendi;Lento
pallof|Pallof press|Core|cavi|core||Di fianco al cavo, spingi la maniglia in avanti resistendo alla rotazione.|Busto fermo;Tieni 2 secondi a braccia tese
mu|Muscle-up alla sbarra|Muscle-up|sbarra|mu|mu|Tirata esplosiva, transizione sopra la sbarra e spinta fino a braccia tese.|Tira la sbarra verso le anche;Gomiti stretti nella transizione
mu-band|Muscle-up con elastico|Muscle-up|elastico|mu|mu|Muscle-up con l'aiuto di un elastico sotto i piedi o le ginocchia.|Stessa tecnica del muscle-up;Elastico più sottile man mano che migliori
mu-neg|Muscle-up negativo|Muscle-up|sbarra|mu|muneg|Parti sopra la sbarra e scendi lentamente attraverso la transizione fino ad appeso.|Scendi in 4–6 secondi;Controlla la transizione
transizione|Transizione del muscle-up|Muscle-up|sbarra|mu|trans|Dal petto alla sbarra porti le spalle sopra, poi spingi fino a braccia tese.|Gomiti stretti;Petto sopra la sbarra prima di spingere
c2b|Trazioni al petto (chest-to-bar)|Muscle-up|sbarra|mu|c2b|Trazione esplosiva fino a toccare la sbarra con il petto.|Corpo in hollow;Tira verso le anche
trazioni-esplosive|Trazioni esplosive|Muscle-up|sbarra|mu|c2b|Trazioni alla massima velocità, cercando di salire il più in alto possibile.|Fermati quando la velocità cala;Recupero completo
dip-sbarra|Dip alla sbarra dritta|Dip|sbarra|dip|dip|Sopra la sbarra dritta, scendi piegando i gomiti e risali: è la parte finale del muscle-up.|Busto un po' in avanti;Gomiti indietro
dip-zav|Dip zavorrati|Dip|corpo libero|dip|dip|Dip con un peso alla cintura.|Scendi fino a 90°;Spalle basse
dead-hang|Sospensione alla sbarra|Presa|sbarra|presa|hang|Appeso a braccia tese con le spalle rilassate.|Respira lento;Allunga spalle e dorsali
false-grip|Sospensione in false grip|Presa|sbarra|presa|hang|Polsi sopra la sbarra, come nel muscle-up: allena la presa specifica.|Polsi ben sopra la sbarra;Aumenta i secondi poco alla volta
farmer|Farmer walk|Presa|manubri|presa||Cammina con un manubrio pesante per mano.|Spalle basse e busto dritto;Passi corti e regolari
`;
const SCHEMI={'sp-or':'Spinta orizzontale (petto)','sp-ve':'Spinta verticale (spalle)','alz-lat':'Alzate laterali','delt-post':'Deltoide posteriore','tri':'Tricipiti','bic':'Bicipiti','tir-ve':'Tirata verticale (dorsali)','tir-or':'Tirata orizzontale (rematori)','trap':'Trapezio','squat':'Squat','affondo':'Affondi','hinge':'Stacchi e cerniera d’anca','fem':'Femorali','quad':'Quadricipiti','polp':'Polpacci','core':'Core','mu':'Muscle-up','dip':'Dip','presa':'Presa'};
const PATM={'sp-or':{pett:[.5,1],tri:[.5,.8],delt:[.4,.8],add:.3},'sp-ve':{delt:[.5,1],tri:[.4,.9],trap:[.3,.7],add:.4},'alz-lat':{delt:[.2,1],trap:[.2,.5]},
 'delt-post':{delt:[.2,.9],trap:[.3,1],dors:.3},'tri':{tri:[.5,1],avamb:.3,delt:.2},'bic':{bic:[.3,1],avamb:[.4,.8]},'tir-ve':{dors:[.5,1],bic:[.3,.8],trap:[.4,.8],avamb:.6},
 'tir-or':{dors:[.45,.95],trap:[.4,1],bic:[.3,.7],delt:[.2,.6],lomb:.4},'trap':{trap:[.4,1],avamb:.5},'squat':{quad:[.2,1],glu:[.1,.9],fem:[.05,.4],add:.4,lomb:.4},
 'affondo':{quad:[.2,1],glu:[.2,1],fem:.4,add:.4,polp:.3},'hinge':{fem:[.2,1],glu:[.3,.9],lomb:[.4,.8],trap:.4,avamb:.5},'fem':{fem:[.2,1],polp:.4},'quad':{quad:[.2,1]},
 'polp':{polp:[.2,1]},'core':{add:[.6,1],quad:.3,dors:.2},'mu':{dors:[.3,1],bic:[.2,.8],tri:[.1,1],pett:[.1,.7],delt:[.3,.9],add:.6,avamb:.8},'dip':{tri:[.6,1],pett:[.3,.7],delt:[.35,.75]},'presa':{avamb:1,dors:.5,trap:.3}};
const ANIM2SCHEMA={bench:'sp-or',incline:'sp-or',ohp:'sp-ve',lateral:'alz-lat',skull:'tri',bsquat:'squat',rdl:'hinge',legcurl:'fem',legext:'quad',calf:'polp',abwheel:'core',
 pull:'tir-ve',wpull:'tir-ve',c2b:'mu',hang:'presa',bbrow:'tir-or',dbrow:'tir-or',sapd:'tir-ve',facepull:'delt-post',curl:'bic',hammer:'bic',icurl:'bic',dip:'dip',mu:'mu',muneg:'mu',trans:'mu'};
/* esercizi del programma che nella libreria hanno un altro nome: non vengono proposti come sostituti e condividono lo storico */
const LIBEQ={'panca-bb':'barbell bench press','panca-incl-db':'incline dumbbell press','military':'overhead press barbell','alzate-lat':'lateral raise db band','skull-bb':'skull crushers db bar',
 'squat-bb':'back squat','rdl':'romanian deadlift','leg-curl':'leg curl bench attachment','leg-ext':'leg extension','calf-bb':'standing calf raise barbell','ab-wheel':'ab wheel',
 'trazioni-zav':'weighted pull up','rematore-bb':'barbell row','rematore-db':'1 arm db row bench supported','pulldown-tesi':'band lat pulldown straight arm','face-pull-band':'face pull band',
 'curl-bb':'barbell curl','hammer':'hammer curl db','curl-incl':'incline db curl','false-grip':'overgrip false grip hang','panca-stretta':'close grip bench press','dip-sbarra':'straight bar dip',
 'c2b':'chest to bar pull up band if n','mu':'muscle up attempts','transizione':'banded bar muscle up transition','mu-neg':'eccentric bar muscle up negati','trazioni':'pull up easy'};
const LIB=LIB_TXT.trim().split('\n').map(l=>{const [id,n,g,a,p,an,d,k]=l.split('|');return {id,n,g,a,p,an:an||'',d,k:(k||'').split(';').filter(Boolean)};});
const LIBID={},LIBNOME={};LIB.forEach(x=>{LIBID[x.id]=x;LIBNOME[x.n]=x;});
/* animazione con un carico diverso, es. "bench:db" = panca con i manubri */
function scenaDi(key){
  if(!key)return null;if(SCN[key])return SCN[key];
  const [b,ld]=key.split(':');if(!SCN[b])return null;
  const s=Object.assign({},SCN[b]);['_seq','_K','_tot','_lv','_box'].forEach(k=>delete s[k]);s.load=ld==='none'?null:ld;
  SCN[key]=s;MACT[key]=MACT[b];return s;
}
const n2s=()=>{famiglia('');return NOME2SCHEDA||{};};
/* tutto quello che serve per mostrare un esercizio, del programma o della libreria */
function esInfo(nome,scheda){
  const lib=LIBNOME[nome];
  if(lib&&scheda===undefined&&!n2s()[nome]){const an=lib.an&&scenaDi(lib.an)?lib.an:null;return {lib,anim:an,schema:lib.p,link:'#/esercizio/lib:'+lib.id};}
  const sc=scheda!==undefined?scheda:(n2s()[nome]||''),an=animOf(sc,nome);
  const schema=an==='bench'&&/close/i.test(nome)?'tri':an?(ANIM2SCHEMA[an]||null):null;
  return {lib:null,anim:an,schema,link:sc&&PIANO&&(PIANO.schede[sc]||an)?'#/esercizio/'+encodeURIComponent(sc):''};
}
const attivazioni=inf=>inf.anim&&MACT[inf.anim]?MACT[inf.anim]:(PATM[inf.schema]||{});
/* l'esercizio che fai davvero oggi: sostituito solo per questa sessione (log.sost) o da ora in poi (impostazioni) */
const effNome=(e,log)=>{const a=((log&&log.sost)||{})[e.nome];if(a)return a;return (GSET().sost||{})[e.nome]||e.nome;};
/* esercizi simili consigliati per la sostituzione */
function simili(nome,scheda){
  const inf=esInfo(nome,scheda),sch=inf.schema,attr=(LIBNOME[nome]||{}).a||(isDB(nome)?'manubri':isBW(nome)?'corpo libero':'bilanciere');
  const sc=scheda!==undefined?scheda:n2s()[nome],eq=Object.keys(LIBEQ).filter(k=>LIBEQ[k]===sc);
  return LIB.filter(x=>x.p===sch&&x.n!==nome&&!eq.includes(x.id)).sort((a,b)=>(b.a===attr)-(a.a===attr));
}

/* ---------- 📱 ponte con l'app iPhone: notifica e Live Activity del recupero ---------- */
function nativo(msg){try{const h=window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.mylifeAllenamento;if(h)h.postMessage(msg);}catch(e){}}
/* ---------- ⌚ sonno (e peso) da Apple Salute ----------
   La pagina chiede: nativo({tipo:'salute-richiesta',data:'AAAA-MM-GG'}).
   L'app iPhone legge da HealthKit il sonno della notte che finisce quel giorno e risponde con
   window.gxSalute({data:'AAAA-MM-GG', sonno: ore, peso: kg, pesoData:'AAAA-MM-GG' (quando ti sei pesato), fonte:'Garmin'}).
   Il peso segue l'ultima pesata della bilancia, se non l'hai scritto a mano e se ha meno di 30 giorni.
   Le ore vengono scritte nel check-in della sessione di quel giorno, se non le hai cambiate a mano. */
let gxSalT=0,gxSalForza=false;
function gxChiediSalute(iso,forza){if(!forza&&Date.now()-gxSalT<5*60000)return;gxSalT=Date.now();gxSalForza=!!forza;nativo({tipo:'salute-richiesta',data:iso});}
const haApp=()=>!!(window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.mylifeAllenamento);
/* ore di sonno in "6 h 45" e per il campo ora "06:45" */
const oreHM=h=>{const m=Math.round(h*60);return Math.floor(m/60)+' h'+(m%60?' '+String(m%60).padStart(2,'0'):'');};
const oreHHMM=h=>{const m=Math.round(h*60);return String(Math.min(23,Math.floor(m/60))).padStart(2,'0')+':'+String(m%60).padStart(2,'0');};
window.gxSalute=function(d){
  try{if(!d||d.sonno==null){if(gxSalForza)toast('In Salute non c’è ancora il sonno di stanotte');gxSalForza=false;if(!d||d.peso==null)return;}d=Object.assign({data:TODAY()},d);
    const g=gymSessOf(d.data);if(g.gi<0||!sessione(g.w,g.gi))return;
    const id=logId(g.w,g.gi),l=Object.assign({esercizi:{}},DB.get('allenamenti',id)||{}),ck=Object.assign({},l.checkin);if(l.fine)return;
    let ch=false;const ore=num(d.sonno);
    const forza=gxSalForza;gxSalForza=false;
    if(ore!=null&&ore>0&&(ck.sonno==null||ck.sonnoAuto||forza)&&ck.sonno!==Math.round(ore*60)/60){ck.sonno=Math.round(ore*60)/60;ck.sonnoAuto=d.fonte||'Salute';ch=true;}
    const kg=num(d.peso),pd=d.pesoData||d.data,pt=kg?kgTxt(Math.round(kg*10)/10):'';if(kg&&(!ck.peso||ck.pesoAuto||forza)&&dayDiff(pd,d.data)<=30&&(ck.peso!==pt||ck.pesoAuto!==pd)){ck.peso=pt;ck.pesoAuto=pd;ch=true;}
    if(!ch){if(forza)toast('Sonno già aggiornato da Apple Salute');return;}if(forza)toast('⌚ Sonno aggiornato: '+oreHM(ck.sonno));l.checkin=ck;if(!l.data)l.data=d.data;DB.put('allenamenti',id,l);
    if(typeof lastView!=='undefined'&&lastView==='allenamento'&&!document.querySelector('.gx-fs,.gx-sheet')&&!document.activeElement.matches('input,textarea'))vAllenamento();
  }catch(e){}
};

/* ---------- 🏆 record personali ---------- */
const e1rm=(kg,r)=>kg*(1+Math.min(r,12)/30);
function storicoSerie(nome,iso){
  const fm=famiglia(nome),out=[];
  Object.values(DB.all('allenamenti')).forEach(l=>{if(!l||!l.data||l.data>=iso)return;
    Object.entries(l.esercizi||{}).forEach(([n,L])=>{if(n!==nome&&famiglia(n)!==fm)return;
      setsOf(L).forEach(s=>{if(s.ok!==false&&num(s.rip))out.push({kg:num(s.kg)||0,rip:num(s.rip)});});});});
  return out;
}
function recordDi(s,H,prima){
  const kg=num(s.kg)||0,r=num(s.rip);if(!r||!H.length)return null;const all=H.concat(prima);
  const bk=Math.max(...all.map(x=>x.kg)),be=Math.max(0,...all.filter(x=>x.kg>0).map(x=>e1rm(x.kg,x.rip))),br=Math.max(0,...all.filter(x=>x.kg>=kg).map(x=>x.rip));
  if(kg>0&&kg>bk)return {t:'kg',txt:'Carico più alto di sempre: '+kgTxt(kg)+' kg'};
  if(kg>0&&e1rm(kg,r)>be+.05)return {t:'1rm',txt:'Massimale stimato record: '+kgTxt(Math.round(e1rm(kg,r)*2)/2)+' kg'};
  if(r>br)return {t:'rip',txt:'Record di ripetizioni: '+r+(kg>0?' con '+kgTxt(kg)+' kg':'')};
  return null;
}
function coriandoli(){
  try{if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;}catch(e){}
  const c=document.createElement('canvas'),dpr=window.devicePixelRatio||1;c.className='gx-conf';const W=c.width=innerWidth*dpr,H=c.height=innerHeight*dpr;document.body.appendChild(c);
  const g=c.getContext('2d'),cols=['#f3b52f','#4cc58c','#4fb3d9','#ff7b6c','#e8eef3'];
  const P=Array.from({length:150},()=>({x:W/2+(Math.random()-.5)*W*.35,y:H*.4,vx:(Math.random()-.5)*W*.02,vy:-Math.random()*H*.024-H*.006,s:(5+Math.random()*6)*dpr,r:Math.random()*6,vr:(Math.random()-.5)*.35,c:cols[Math.random()*5|0]}));
  const t0=performance.now();
  (function f(t){const k=(t-t0)/1900;g.clearRect(0,0,W,H);P.forEach(p=>{p.vy+=H*.0009;p.x+=p.vx;p.y+=p.vy;p.r+=p.vr;g.save();g.translate(p.x,p.y);g.rotate(p.r);g.globalAlpha=Math.max(0,1-k*k);g.fillStyle=p.c;g.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);g.restore();});
    if(k<1)requestAnimationFrame(f);else c.remove();})(t0);
}
function festeggia(rec,nome){
  coriandoli();try{navigator.vibrate&&navigator.vibrate([60,40,60,40,120]);}catch(e){}
  try{if(actx){[523,659,784,1047].forEach((fq,i)=>{const o=actx.createOscillator(),g=actx.createGain(),t=actx.currentTime+i*.09;o.frequency.value=fq;o.connect(g);g.connect(actx.destination);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.25,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.3);o.start(t);o.stop(t+.32);});}}catch(e){}
  toast(''+rec.txt+' · '+nome);
}

/* ---------- ⚖️ dischi e passi dei carichi ---------- */
const isDB=nome=>/dumbbell|\bDB\b|manubr|goblet/i.test(nome);
function isBil(nome,anim){const sc=anim?scenaDi(anim):null;if(isDB(nome))return false;return !!(sc&&sc.load==='bb')||/barbell|bilanciere|bench press|squat|deadlift|stacco|military|pendlay|panca|t-bar/i.test(nome);}
const stepKg=(nome,anim)=>isBil(nome,anim)?2.5:isDB(nome)?1:1.25;
const arrot=(kg,step)=>Math.round(kg/step)*step;
function dischiPer(kg){
  const s=GSET(),bar=s.bilanciere??20,ds=(s.dischi||[25,20,15,10,5,2.5,1.25]).slice().sort((a,b)=>b-a);let r=(kg-bar)/2;
  if(r<-1e-9)return null;const per=[];ds.forEach(d=>{while(r>=d-1e-9){per.push(d);r-=d;}});return {bar,per,resto:Math.round(r*2*100)/100};
}
function dischiTxt(kg){
  const x=dischiPer(kg);if(!x)return 'meno del bilanciere ('+kgTxt(GSET().bilanciere??20)+' kg)';
  return 'bilanciere '+kgTxt(x.bar)+' + '+(x.per.length?'per lato '+x.per.map(kgTxt).join(' + '):'niente dischi')+(x.resto>0?' · '+kgTxt(x.resto)+' kg non caricabili':'');
}
function dischiHtml(kg){
  const x=dischiPer(kg);if(!x)return '<span class="small muted">'+esc(dischiTxt(kg))+'</span>';
  const col={25:'#d9534f',20:'#4fb3d9',15:'#f3b52f',10:'#4cc58c',5:'#e8eef3',2.5:'#93a3b1',1.25:'#6b7a87'};
  const scuro={5:1,2.5:0,15:1,10:1,20:1};
  return '<span class="gx-plates" role="img" aria-label="'+esc(dischiTxt(kg))+'"><span class="gx-plab">Per lato</span>'+(x.per.length?x.per.map(d=>'<i style="background:'+(col[d]||'#93a3b1')+';color:'+(scuro[d]?'#0b111a':'#fff')+';height:'+(22+Math.min(d,25)*.6).toFixed(0)+'px">'+kgTxt(d)+'</i>').join(''):'<span class="gx-plab">nessun disco</span>')+'</span>'+
    '<span class="small muted">+ bilanciere '+kgTxt(x.bar)+' kg'+(x.resto>0?' · '+kgTxt(x.resto)+' kg non caricabili':'')+'</span>';
}

/* ---------- 💡 progressione suggerita ---------- */
const incDi=(nome,e)=>{const al=e&&e.carico&&nome===e.nome&&(PIANO.alzate||[]).find(a=>a.riga===e.carico.riga);if(al)return al.inc;if(isDB(nome))return 1;if(isBW(nome))return 1.25;return 2.5;};
function suggerisci(nome,p,prev,e,scarico,step){
  if(!prev||!p.hi)return null;const ss=prev.serie.filter(s=>num(s.rip)!=null);if(!ss.length)return null;
  const top=topSet(ss)||0,bw=isBW(nome)&&top===0,inc=incDi(nome,e);
  if(scarico)return top>0?{kg:arrot(top*.85,step),txt:'Settimana di scarico: circa '+kgTxt(arrot(top*.85,step))+' kg e 3–4 ripetizioni in riserva'}:{kg:null,txt:'Settimana di scarico: resta lontano dalla fatica'};
  const atTop=ss.filter(s=>(num(s.kg)||0)===top),hard=ss.filter(s=>s.f==='l').length;
  const allHi=atTop.every(s=>num(s.rip)>=p.hi)&&(prev.imp||atTop.length>=Math.min(p.n,ss.length))&&!hard;
  const fail=atTop.some(s=>num(s.rip)<p.lo)||hard>=2;
  if(allHi)return bw?{kg:null,txt:'La volta scorsa hai chiuso tutte le ripetizioni: oggi prova ad aggiungerne 1 o un po’ di peso'}:{kg:top+inc,txt:'La volta scorsa hai chiuso tutte le ripetizioni: oggi prova '+kgTxt(top+inc)+' kg'};
  if(fail)return {kg:bw?null:top,txt:'La volta scorsa era dura: resta '+(bw?'a corpo libero':'a '+kgTxt(top)+' kg')+' e punta a '+p.lo+'–'+p.hi+' ripetizioni'};
  return {kg:bw?null:top,txt:'Stesso carico'+(bw?'':' ('+kgTxt(top)+' kg)')+': cerca 1 ripetizione in più per serie'};
}
const FATICA={f:['😌','Facile'],g:['💪','Giusta'],l:['🥵','Al limite']};

/* ---------- 🏋️ serie di avvicinamento calcolate ---------- */
function avvicinamento(sess,iso,log){
  for(const e of sess.esercizi){const nome=effNome(e,log),inf=esInfo(nome,nome===e.nome?e.scheda:undefined);if(!isBil(nome,inf.anim))continue;
    const prev=prevSets(nome,iso),tk=nome===e.nome?targetKg(e.carico):null;let kg=prev?topSet(prev.serie):null;if(!kg)kg=tk;if(!kg)continue;
    if(log&&log.leggera)kg=arrot(kg*.9,2.5);
    const bar=GSET().bilanciere??20,r=x=>Math.max(bar,Math.round(x/2.5)*2.5),st=[];
    [[.4,10],[.6,5],[.8,2]].forEach(([q,n])=>{const k=r(kg*q);if(k<kg&&(!st.length||k>st[st.length-1][0]))st.push([k,n]);});
    if(st.length)return {nome,kg,st};}
  return null;
}

/* ---------- 🧍 mappa dei muscoli (davanti e dietro) ---------- */
function muscoliDi(logs){
  const m={};
  logs.forEach(l=>Object.entries((l&&l.esercizi)||{}).forEach(([n,L])=>{
    const ss=setsOf(L).filter(s=>s.ok!==false&&(s.kg!==''||s.rip!==''));const cnt=l.importato&&L.nserie?L.nserie:ss.length;if(!cnt)return;
    const tab=attivazioni(esInfo(n));
    for(const k in tab){const v=tab[k],mx=Array.isArray(v)?Math.max(...v):v,w=mx>=.6?1:mx>=.35?.5:0;if(w)m[k]=(m[k]||0)+w*cnt;}}));
  return m;
}
function corpoSVG(m,max){
  max=max||10;const fill=k=>{const v=m[k]||0;return v>0?'fill="rgba(243,181,47,'+(.18+.82*Math.min(1,v/max)).toFixed(2)+')"':'style="fill:var(--card2)"';};
  const tt=k=>'<title>'+esc(MUSN[k])+': '+(Math.round((m[k]||0)*10)/10).toLocaleString('it-IT')+' serie</title>';
  const E=(k,cx,cy,rx,ry)=>'<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'" '+fill(k)+' stroke="var(--page)" stroke-width="1.5">'+tt(k)+'</ellipse>';
  const N='style="fill:var(--card2)"';
  const base=o=>'<g transform="translate('+o+',0)"><circle cx="50" cy="16" r="10" '+N+'/><rect x="45" y="25" width="10" height="8" rx="3" '+N+'/>'+
    '<rect x="37" y="96" width="26" height="12" rx="5" '+N+'/>';
  const fronte=base(0)+E('delt',28,44,8,8)+E('delt',72,44,8,8)+E('pett',41,52,11,8)+E('pett',59,52,11,8)+E('bic',22,66,5,11)+E('bic',78,66,5,11)+
    E('avamb',17,91,4.5,12)+E('avamb',83,91,4.5,12)+'<rect x="40" y="62" width="20" height="33" rx="7" '+fill('add')+' stroke="var(--page)" stroke-width="1.5">'+tt('add')+'</rect>'+
    E('quad',41,126,8.5,20)+E('quad',59,126,8.5,20)+'<ellipse cx="41" cy="166" rx="5.5" ry="14" '+N+'/><ellipse cx="59" cy="166" rx="5.5" ry="14" '+N+'/></g>';
  const retro=base(120)+'<path d="M38 36 L62 36 L68 46 L50 58 L32 46 Z" '+fill('trap')+' stroke="var(--page)" stroke-width="1.5">'+tt('trap')+'</path>'+
    E('delt',28,44,8,8)+E('delt',72,44,8,8)+E('dors',40,66,10,14)+E('dors',60,66,10,14)+'<rect x="43" y="80" width="14" height="15" rx="5" '+fill('lomb')+' stroke="var(--page)" stroke-width="1.5">'+tt('lomb')+'</rect>'+
    E('tri',22,66,5,11)+E('tri',78,66,5,11)+E('avamb',17,91,4.5,12)+E('avamb',83,91,4.5,12)+E('glu',42,104,9.5,8)+E('glu',58,104,9.5,8)+
    E('fem',41,129,8.5,18)+E('fem',59,129,8.5,18)+E('polp',41,163,6,13)+E('polp',59,163,6,13)+'</g>';
  return '<svg class="gx-body" viewBox="0 0 220 186" role="img" aria-label="Muscoli allenati, davanti e dietro">'+fronte+retro+
    '<text x="50" y="185" text-anchor="middle" font-size="9" fill="var(--muted)">davanti</text><text x="170" y="185" text-anchor="middle" font-size="9" fill="var(--muted)">dietro</text></svg>';
}
function muscoliLista(m,n){const ks=Object.keys(m).sort((a,b)=>m[b]-m[a]).slice(0,n||6);
  return ks.length?'<div class="gx-mlist">'+ks.map(k=>'<span><b>'+esc(MUSN[k])+'</b> '+(Math.round(m[k]*10)/10).toLocaleString('it-IT')+'</span>').join('')+'</div>':'';}

/* ---------- 📈 grafici dei progressi ---------- */
function puntiEs(nomi){
  const map={};
  Object.values(DB.all('allenamenti')).forEach(l=>{if(!l||!l.data)return;nomi.forEach(n=>{const L=(l.esercizi||{})[n];if(!L)return;
    const ss=setsOf(L).filter(s=>s.ok!==false&&num(s.rip));if(!ss.length)return;const d=map[l.data]||(map[l.data]={data:l.data,top:0,e1:0,vol:0,rip:0});
    ss.forEach(s=>{const k=num(s.kg)||0,r=num(s.rip);d.top=Math.max(d.top,k);d.e1=Math.max(d.e1,k>0?e1rm(k,r):0);d.rip=Math.max(d.rip,r);});
    d.vol+=volume(ss)*(l.importato&&L.nserie?L.nserie:1);});});
  return Object.values(map).sort((a,b)=>a.data.localeCompare(b.data));
}
const METRICHE={top:['Carico max','kg'],e1:['1RM stimato','kg'],vol:['Volume','kg'],rip:['Ripetizioni','']};
function graficoSVG(P,key){
  const W=320,H=160,L=38,R=14,T=14,B=24,v=P.map(p=>p[key]);let lo=Math.min(...v),hi=Math.max(...v);if(hi===lo){lo=Math.max(0,lo-1);hi=hi+1;}
  const pad=(hi-lo)*.15;lo=Math.max(0,lo-pad);hi+=pad;
  const X=i=>P.length===1?(L+W-R)/2:L+(W-L-R)*i/(P.length-1),Y=y=>T+(H-T-B)*(1-(y-lo)/(hi-lo));
  const fmt=y=>key==='vol'||key==='rip'?Math.round(y).toLocaleString('it-IT'):kgTxt(Math.round(y*2)/2);
  let g='';[lo,(lo+hi)/2,hi].forEach(y=>{g+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(y).toFixed(1)+'" y2="'+Y(y).toFixed(1)+'" stroke="var(--line)" stroke-width="1"/><text x="'+(L-6)+'" y="'+(Y(y)+3.5).toFixed(1)+'" text-anchor="end" font-size="10" fill="var(--muted)">'+fmt(y)+'</text>';});
  const pts=P.map((p,i)=>[X(i),Y(p[key])]);
  const line=pts.length>1?'<path d="M'+pts.map(q=>q[0].toFixed(1)+' '+q[1].toFixed(1)).join(' L')+'" fill="none" stroke="var(--sea)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>':'';
  const dots=pts.map(q=>'<circle cx="'+q[0].toFixed(1)+'" cy="'+q[1].toFixed(1)+'" r="4.5" fill="var(--sea)" stroke="var(--card)" stroke-width="2"/>').join('');
  const lab='<text x="'+L+'" y="'+(H-6)+'" font-size="10" fill="var(--muted)">'+esc(fmtShort(P[0].data))+'</text>'+(P.length>1?'<text x="'+(W-R)+'" y="'+(H-6)+'" text-anchor="end" font-size="10" fill="var(--muted)">'+esc(fmtShort(P[P.length-1].data))+'</text>':'');
  const last=pts[pts.length-1],lv='<text x="'+Math.min(last[0],W-R-2).toFixed(1)+'" y="'+(last[1]-9).toFixed(1)+'" text-anchor="end" font-size="11" font-weight="700" fill="var(--ink)">'+fmt(P[P.length-1][key])+'</text>';
  const hit=P.map((p,i)=>{const w=P.length>1?(W-L-R)/(P.length-1):60;return '<rect class="gx-hit" data-i="'+i+'" x="'+(X(i)-w/2).toFixed(1)+'" y="'+T+'" width="'+w.toFixed(1)+'" height="'+(H-T-B)+'" fill="transparent"/>';}).join('');
  return '<svg viewBox="0 0 '+W+' '+H+'" class="gx-chart" role="img" aria-label="'+esc(METRICHE[key][0])+' nel tempo">'+g+line+'<line class="gx-cross" x1="0" x2="0" y1="'+T+'" y2="'+(H-B)+'" stroke="var(--muted)" stroke-width="1" stroke-dasharray="3 3" visibility="hidden"/>'+dots+lab+lv+hit+'</svg>';
}
function sparkline(P,key){
  if(P.length<2)return '';const v=P.slice(-8).map(p=>p[key]),lo=Math.min(...v),hi=Math.max(...v),W=64,H=20;
  const pts=v.map((y,i)=>[2+(W-4)*i/(v.length-1),hi===lo?H/2:2+(H-4)*(1-(y-lo)/(hi-lo))]);
  return '<svg class="gx-spark" viewBox="0 0 '+W+' '+H+'" aria-hidden="true"><path d="M'+pts.map(q=>q[0].toFixed(1)+' '+q[1].toFixed(1)).join(' L')+'" fill="none" stroke="var(--sea)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="'+pts[pts.length-1][0].toFixed(1)+'" cy="'+pts[pts.length-1][1].toFixed(1)+'" r="2.4" fill="var(--sea)"/></svg>';
}
/* grafico con scelta della misura e tooltip al tocco */
function graficoBox(P,box){
  if(!P.length){box.innerHTML='<div class="empty">Ancora nessuna serie registrata.</div>';return;}
  const keys=P.some(p=>p.top>0)?['top','e1','vol','rip']:['rip','vol'];let k=keys[0];
  const draw=()=>{box.innerHTML='<div class="gx-seg" role="tablist">'+keys.map(x=>'<button type="button" role="tab" aria-selected="'+(x===k)+'" data-k="'+x+'">'+METRICHE[x][0]+'</button>').join('')+'</div>'+
      '<div class="gx-chwrap">'+graficoSVG(P,k)+'<div class="gx-tip" hidden></div></div>'+(P.length<2?'<div class="small muted">Dal prossimo allenamento vedrai la linea dei progressi.</div>':'')+
      '<details class="small" style="margin-top:6px"><summary>Tabella</summary><div class="lst">'+P.slice().reverse().map(p=>'<div class="it"><div class="tx">'+esc(fmtShort(p.data))+'</div><b>'+(k==='vol'?Math.round(p.vol).toLocaleString('it-IT')+' kg':k==='rip'?p.rip:kgTxt(Math.round(p[k]*2)/2)+' kg')+'</b></div>').join('')+'</div></details>';
    box.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{k=b.dataset.k;draw();});
    const tip=box.querySelector('.gx-tip'),cr=box.querySelector('.gx-cross'),svg=box.querySelector('svg');
    const show=r=>{const p=P[+r.dataset.i],x=+r.getAttribute('x')+(+r.getAttribute('width'))/2;cr.setAttribute('x1',x);cr.setAttribute('x2',x);cr.setAttribute('visibility','visible');
      tip.hidden=false;tip.innerHTML='<b>'+esc(fmtShort(p.data))+'</b><br>'+METRICHE[k][0]+': '+(k==='vol'?Math.round(p.vol).toLocaleString('it-IT')+' kg':k==='rip'?p.rip:kgTxt(Math.round(p[k]*2)/2)+' kg');
      const sw=svg.getBoundingClientRect().width/320;tip.style.left=Math.max(0,Math.min(x*sw-60,svg.getBoundingClientRect().width-130))+'px';};
    box.querySelectorAll('.gx-hit').forEach(r=>{r.addEventListener('pointerenter',()=>show(r));r.addEventListener('click',()=>show(r));});
    svg.addEventListener('pointerleave',()=>{tip.hidden=true;cr.setAttribute('visibility','hidden');});};
  draw();
}

/* ---------- 🎬 animazione dell'omino in un elemento (si ferma da sola quando l'elemento sparisce) ---------- */
function gxAnim(el,sc,tab,onLab){
  if(!el||!sc)return;const vb=OM.vb(sc,1.15);let last='';
  try{if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches){const st=OM.at(sc,OM.seqOf(sc)[0].d+OM.seqOf(sc)[1].d-.01);el.innerHTML='<svg viewBox="'+vb+'" preserveAspectRatio="xMidYMid meet">'+OM.figure(sc,st.P,OM.actAt(tab||{},st.lv,st.m))+'</svg>';return;}}catch(e){}
  const t0=performance.now();
  const f=ts=>{if(!document.body.contains(el))return;const st=OM.at(sc,(ts-t0)/1000);el.innerHTML='<svg viewBox="'+vb+'" preserveAspectRatio="xMidYMid meet">'+OM.figure(sc,st.P,OM.actAt(tab||{},st.lv,st.m))+'</svg>';
    if(onLab&&st.lab!==last){last=st.lab;onLab(st.lab);}requestAnimationFrame(f);};
  requestAnimationFrame(f);
}

/* ---------- 🎵 metronomo per il tempo di esecuzione ---------- */
let MET=null;
function tempoDi(nome,note){
  const s=(GSET().tempo||{})[nome];if(s)return Object.assign({},s);const n=(note||'')+' '+nome;
  if(/negativ|eccentric bar/i.test(n))return {ecc:5,pau:0,con:1,top:2};
  return {ecc:/slow|eccentr|lent/i.test(n)?3:2,pau:1,con:1,top:0};
}
/* ordine delle fasi: chi parte dall'alto (panca, squat) comincia scendendo, chi parte appeso (trazioni, curl) comincia salendo */
function fasiMetro(sc,T){
  let tira=false;if(sc){const q=OM.seqOf(sc).find(s=>/eccentr|discesa|scendi/i.test(s.l)&&s.a!==s.b);if(q&&q.a===1&&q.b===0)tira=true;}
  const F={ecc:['ecc','Eccentrica · lenta','var(--sea)'],pau:['pau','Fermo','var(--muted)'],con:['con','Concentrica · decisa','var(--ok)'],top:['top','Pausa','var(--muted)']};
  return (tira?['con','top','ecc','pau']:['ecc','pau','con','top']).filter(k=>T[k]>0).map(k=>({k,l:F[k][1],c:F[k][2],d:T[k]}));
}
function scenaTempo(sc,F){
  if(!sc||sc.K)return null;OM.seqOf(sc);const q=sc._seq.find(s=>/eccentr|discesa|scendi/i.test(s.l)&&s.a!==s.b);if(!q)return null;
  const A=q.a,B=q.b,seg={ecc:[A,B],pau:[B,B],con:[B,A],top:[A,A]};
  const s=Object.assign({},sc,{seq:F.map(f=>({a:seg[f.k][0],b:seg[f.k][1],d:f.d,l:f.l,m:f.k==='ecc'||f.k==='con'?1:.8}))});['_seq','_K','_tot','_lv','_box'].forEach(k=>delete s[k]);return s;
}
function suono(fq,dur,vol){try{if(!actx)return;const o=actx.createOscillator(),g=actx.createGain(),t=actx.currentTime;o.frequency.value=fq;o.connect(g);g.connect(actx.destination);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol||.25,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.start(t);o.stop(t+dur+.02);}catch(e){}}
function apriMetro(nome,anim,note){
  chiudiMetro();unlockAudio();MET={nome,anim,T:tempoDi(nome,note),on:false,rep:0,t0:0,ph:-1,sec:-1};
  const el=document.createElement('div');el.className='gx-sheet';el.id='gx-met';el.setAttribute('role','dialog');el.setAttribute('aria-label','Metronomo');document.body.appendChild(el);document.body.classList.add('gx-noscroll');
  disegnaMetro();
}
function chiudiMetro(){const el=document.getElementById('gx-met');if(el)el.remove();if(MET)MET.on=false;MET=null;if(!document.querySelector('.gx-fs,.gx-sheet'))document.body.classList.remove('gx-noscroll');}
function disegnaMetro(){
  const el=document.getElementById('gx-met');if(!el||!MET)return;const sc=MET.anim?scenaDi(MET.anim):null,F=fasiMetro(sc,MET.T),tot=F.reduce((a,f)=>a+f.d,0);
  const st=(k,l)=>'<div class="gx-tstep"><span>'+l+'</span><div><button type="button" data-t="'+k+'" data-d="-1" aria-label="Meno">−</button><b>'+MET.T[k]+' s</b><button type="button" data-t="'+k+'" data-d="1" aria-label="Più">+</button></div></div>';
  el.innerHTML='<div class="gx-sh-in"><div class="gx-sh-top"><b>Metronomo</b><button type="button" class="x" id="gx-met-x" aria-label="Chiudi">'+ico('x',20)+'</button></div>'+
    '<div class="small muted">'+esc(MET.nome)+' · tempo '+F.map(f=>f.d).join('-')+' ('+kgTxt(tot)+' s a ripetizione)</div>'+
    '<div class="gx-met-stage">'+(sc&&!sc.K?'<div id="gx-met-fig" class="gx-met-fig"></div>':'')+
      '<div class="gx-met-big"><div id="gx-met-ph">Pronto</div><div id="gx-met-s" class="n">–</div><div class="gx-met-bar"><i id="gx-met-bar"></i></div><div class="small muted"><span id="gx-met-rep">0</span> ripetizioni</div></div></div>'+
    '<button type="button" class="btn full" id="gx-met-go">'+(MET.on?'Ferma':'Avvia')+'</button>'+
    '<div class="gx-tsteps">'+st('ecc','Eccentrica')+st('pau','Fermo')+st('con','Concentrica')+st('top','Pausa')+'</div>'+
    '<div class="small muted" style="margin-top:8px">Un suono grave quando inizia la fase lenta, uno acuto quando spingi, un tic a ogni secondo. Il tempo scelto viene ricordato per questo esercizio.</div></div>';
  $('#gx-met-x').onclick=chiudiMetro;
  el.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{const k=b.dataset.t,v=Math.max(k==='ecc'||k==='con'?1:0,Math.min(8,MET.T[k]+(+b.dataset.d)));MET.T[k]=v;
    const s=GSET();DB.put('impostazioni','allenamento',Object.assign({},s,{tempo:Object.assign({},s.tempo||{},{[MET.nome]:Object.assign({},MET.T)})}));const was=MET.on;MET.on=false;disegnaMetro();if(was)avviaMetro();});
  $('#gx-met-go').onclick=()=>{if(MET.on){MET.on=false;disegnaMetro();}else avviaMetro();};
  if(!MET.on&&sc&&!sc.K){const s2=scenaTempo(sc,F);if(s2){const fe=$('#gx-met-fig'),st0=OM.at(s2,0);fe.innerHTML='<svg viewBox="'+OM.vb(sc,1.15)+'" preserveAspectRatio="xMidYMid meet">'+OM.figure(s2,st0.P,{})+'</svg>';}}
}
function avviaMetro(){
  if(!MET)return;unlockAudio();MET.on=true;MET.rep=0;MET.ph=-1;MET.sec=-1;MET.t0=performance.now()+600;disegnaMetro();
  const sc=MET.anim?scenaDi(MET.anim):null,F=fasiMetro(sc,MET.T),tot=F.reduce((a,f)=>a+f.d,0),s2=scenaTempo(sc,F),tab=MET.anim?MACT[MET.anim]:{},vb=sc?OM.vb(sc,1.15):'';
  const fig=$('#gx-met-fig'),ph=$('#gx-met-ph'),sn=$('#gx-met-s'),bar=$('#gx-met-bar'),rep=$('#gx-met-rep'),me=MET;
  const loop=now=>{if(!MET||MET!==me||!me.on||!document.body.contains(sn))return;
    let t=(now-me.t0)/1000;if(t<0){ph.textContent='Si parte…';sn.textContent='';requestAnimationFrame(loop);return;}
    const r=Math.floor(t/tot),x=t-r*tot;let i=0,acc=0;while(i<F.length-1&&x>=acc+F[i].d){acc+=F[i].d;i++;}
    const f=F[i],inF=x-acc,left=Math.ceil(f.d-inF-1e-6),idx=r*F.length+i;
    if(idx!==me.ph){me.ph=idx;me.sec=left;ph.textContent=f.l;ph.style.color=f.c;bar.style.background=f.c;
      suono(f.k==='ecc'?440:f.k==='con'?880:660,f.k==='ecc'||f.k==='con'?.16:.08,f.k==='ecc'||f.k==='con'?.3:.15);try{navigator.vibrate&&navigator.vibrate(f.k==='con'?40:20);}catch(e){}
      if(i===0&&r>0){me.rep=r;rep.textContent=r;}}
    else if(left!==me.sec){me.sec=left;suono(1250,.03,.1);}
    sn.textContent=left;bar.style.width=(100*inF/f.d)+'%';
    if(fig&&s2){const st=OM.at(s2,x);fig.innerHTML='<svg viewBox="'+vb+'" preserveAspectRatio="xMidYMid meet">'+OM.figure(s2,st.P,OM.actAt(tab||{},st.lv,st.m))+'</svg>';}
    requestAnimationFrame(loop);};
  requestAnimationFrame(loop);
}

/* ---------- 🏋️ pagina Allenamento ---------- */
let GXFS=null,GXSUM=null,GXSOST=null,GXOPEN=new Set(); // esercizi aperti nella lista (chiusi di base)
async function vAllenamento(){
  gymImportaStrong();
  if(/^#\/allenamento\/calendario/.test(location.hash))return vGymCal();
  if(!PIANO){app.innerHTML=bar('Allenamento')+'<div class="card empty">Carico il programma…</div>';await loadPiano();if(lastView!=='allenamento')return;
    if(!PIANO){app.innerHTML=bar('Allenamento')+'<div class="card empty">Non riesco a caricare il programma. Riprova con la rete.</div>';return;}}
  const def=gymDefault();if(!gymSel)gymSel={w:def.w,gi:def.gi};
  const {w,gi}=gymSel,S=PIANO.settimane[w],sess=sessione(w,gi),iso=gymDate(w,gi),t=TODAY(),id=logId(w,gi);
  const h=HABITS.find(x=>x.id==='allenamento'),done=habitDone(iso,h),scarico=/deload/i.test(S.fase);
  const log=JSON.parse(JSON.stringify(DB.get('allenamenti',id)||{esercizi:{}}));log.esercizi=log.esercizi||{};
  let avviso='';
  if(def.stato==='prima')avviso='Il programma inizia '+fmtLong(GSET().inizio).toLowerCase()+'. Intanto puoi guardare le sessioni.';
  else if(def.stato==='finito')avviso='Hai finito le 13 settimane del programma. Puoi ripartire cambiando la data di inizio qui sotto.';
  else if(def.stato==='riposo'&&gymSel.w===def.w&&gymSel.gi===def.gi)avviso='Oggi riposo. Ecco la prossima sessione.';
  const chips=S.giorni.map((g,i)=>[g,i,gymDate(w,i)]).sort((a,b)=>a[2].localeCompare(b[2])).map(([g,i,d])=>{const dn=habitDone(d,h);
    return '<button type="button" class="gchip'+(i===gi?' on':'')+(d===t?' today':'')+'" data-gi="'+i+'"><b>'+gNome(d)+' '+dateOf(d).getDate()+'</b><span>'+esc(titoloSess(g))+'</span>'+(dn?'<i>'+ico('check',12,3.5)+'</i>':'')+'</button>';}).join('');
  /* esercizi di oggi, con sostituzioni, valori proposti, suggerimenti e record */
  const info=sess.esercizi.map((e,i)=>{
    const nome=effNome(e,log),inf=esInfo(nome,nome===e.nome?e.scheda:undefined),p=parseSerie(e.serie),L=log.esercizi[nome]||{},prev=prevSets(nome,iso);
    const serie=setsOf(L).map(x=>Object.assign({kg:'',rip:'',ok:false},x));while(serie.length<p.n)serie.push({kg:'',rip:'',ok:false});
    const step=stepKg(nome,inf.anim),tk=nome===e.nome?targetKg(e.carico):null,sug=suggerisci(nome,p,prev,e,scarico,step),p0=prev&&prev.serie[0];
    let bk=sug&&sug.kg!=null?kgTxt(sug.kg):(p0&&p0.kg!==''?p0.kg:(tk!=null?kgTxt(Math.round(tk*4)/4):''));
    if(log.leggera&&num(bk))bk=kgTxt(arrot(num(bk)*.9,step));
    const base={kg:bk,rip:p0&&p0.rip!==''?p0.rip:(p.lo?(p.lo===p.hi?String(p.lo):p.lo+'–'+p.hi):'')};
    return {i,e,nome,inf,p,L,prev,serie,tk,base,sug,step,H:storicoSerie(nome,iso),rec:recSec(e.rec),bil:isBil(nome,inf.anim)};});
  /* valori proposti (in grigio): la serie 1 propone quelli dell'ultima volta (o il suggerimento), ogni serie successiva quelli della serie prima */
  const proposti=x=>{const out=[];let k=x.base.kg,r=x.base.rip;x.serie.forEach(s=>{out.push({kg:k,rip:r});if(s.kg!=='')k=s.kg;if(s.rip!=='')r=s.rip;});return out;};
  const records=x=>{const prima=[];return x.serie.map(s=>{if(!s.ok)return null;const r=recordDi(s,x.H,prima);prima.push({kg:num(s.kg)||0,rip:num(s.rip)||0});return r;});};
  const totSets=()=>info.reduce((a,x)=>a+x.serie.length,0),okSets=()=>info.reduce((a,x)=>a+x.serie.filter(s=>s.ok).length,0);
  const vol=()=>info.reduce((v,x)=>v+volume(x.serie.filter(s=>s.ok)),0);
  const ex=info.map(x=>{const {e,i,p,prev,serie,tk,rec,nome,inf}=x,link=inf.link,sost=nome!==e.nome;
    const sub=[esc(e.serie)+(p.lato?' per lato':''),'recupero '+mmss(rec)];if(tk!=null)sub.push('<em>obiettivo '+kgFmt(tk)+'</em>');else if(e.carico&&!sost)sub.push('carico da impostare');
    const ph=proposti(x),rc=records(x),last=serie.reduce((a,s,j)=>s.ok?j:a,-1);
    const rows=serie.map((s,j)=>{const pv=prev&&(prev.serie[j]||(prev.imp?prev.serie[0]:null)),pvTxt=pv?((pv.kg!==''?pv.kg+' kg':'')+(pv.rip!==''?' × '+pv.rip:'')).trim():'—';
      return '<div class="gx-row gx-set'+(s.ok?' ok':'')+'" data-x="'+i+'" data-j="'+j+'"><span class="gx-n">'+(rc[j]?ico('trophy',16):j+1)+(s.f&&FATICA[s.f]?'<i title="'+FATICA[s.f][1]+'">'+FATICA[s.f][0]+'</i>':'')+'</span>'+
        '<button type="button" class="gx-prev" data-pk="'+esc(pv?pv.kg:'')+'" data-pr="'+esc(pv?pv.rip:'')+'"'+(pv?' title="Copia i valori dell’ultima volta"':' disabled')+'>'+esc(pvTxt)+'</button>'+
        '<input class="gx-in" data-f="kg" inputmode="decimal" enterkeyhint="next" value="'+esc(s.kg)+'" placeholder="'+esc(ph[j].kg)+'" aria-label="Kg serie '+(j+1)+'">'+
        '<input class="gx-in" data-f="rip" inputmode="numeric" enterkeyhint="done" value="'+esc(s.rip)+'" placeholder="'+esc(ph[j].rip)+'" aria-label="'+(p.sec?'Secondi':'Ripetizioni')+' serie '+(j+1)+'">'+
        '<button type="button" class="gx-ck" aria-label="Serie '+(j+1)+' fatta" aria-pressed="'+(s.ok?'true':'false')+'">'+ico('check',18,3)+'</button></div>'+
        (j===last&&s.ok&&!s.f?'<div class="gx-fat" data-x="'+i+'" data-j="'+j+'"><span>Com’era?</span>'+Object.entries(FATICA).map(([k,v])=>'<button type="button" data-fv="'+k+'">'+v[0]+' '+v[1]+'</button>').join('')+'</div>':'')+
        '<button type="button" class="gx-rest" data-key="'+i+'#'+j+'" data-sec="'+rec+'" data-x="'+i+'"><i><b></b></i><span>'+mmss(rec)+'</span><i><b></b></i></button>';}).join('');
    const P=puntiEs([nome]),spk=sparkline(P,P.some(q=>q.top>0)?'top':'rip');
    const nOk=serie.filter(q=>q.ok).length,aperto=GXOPEN.has(id+'#'+i);
    return '<details class="card gx-ex" data-x="'+i+'"'+(aperto?' open':'')+'><summary class="gx-exh">'+(inf.anim?'<span class="gx-th" aria-hidden="true">'+animThumb({scheda:'',nome,_anim:inf.anim})+'</span>':'<span class="num">'+(i+1)+'</span>')+
      '<div class="gx-ext"><b>'+esc(nome)+'</b>'+(sost?'<span class="gx-alposto">al posto di '+esc(e.nome)+'</span>':'')+'<span>'+sub.join(' · ')+'</span></div>'+
      (nOk?'<span class="pill'+(nOk>=serie.length?' ok':'')+'" style="margin:0;flex:none">'+(nOk>=serie.length?'✓ ':'')+nOk+'/'+serie.length+'</span>':'')+'</summary>'+
      '<div class="gx-exb gx-exb2">'+(link?'<a class="gx-exec" href="'+link+'">Esecuzione</a>':'')+'<button type="button" class="gx-sost" data-sost="'+i+'" aria-label="Sostituisci esercizio">Cambia</button>'+(sost?'<button type="button" class="gx-sost" data-ripr="'+i+'">Ripristina '+esc(e.nome)+'</button>':'')+'</div>'+
      (e.note?'<div class="gx-note">'+esc(e.note)+'</div>':'')+(x.sug?'<div class="gx-sug">'+esc(x.sug.txt)+'</div>':'')+
      '<div class="gx-tab"><div class="gx-row gx-hd"><span>Serie</span><span>Precedente</span><span>'+(isBW(nome)?'+kg':'kg')+'</span><span>'+(p.sec?'Sec.':'Rip.')+'</span><span>✓</span></div>'+rows+'</div>'+
      (x.bil?'<div class="gx-pl" data-pl="'+i+'"></div>':'')+
      '<div class="gx-add"><button type="button" data-add="'+i+'">+ Aggiungi serie ('+mmss(rec)+')</button>'+(serie.length>p.n?'<button type="button" class="rm" data-rm="'+i+'" aria-label="Togli l’ultima serie">−</button>':'')+'<button type="button" class="rm" data-met="'+i+'" aria-label="Metronomo">'+ico('timer',19)+'</button></div>'+
      '<div class="gx-cmp">'+spk+'<span data-cmp="'+i+'"></span></div>'+
      '<details'+(x.L.note?' open':'')+'><summary>Note (esecuzione, RIR, sensazioni)</summary><textarea class="t" data-note="'+i+'" placeholder="Scrivi qui…" style="margin-top:8px">'+esc(x.L.note||'')+'</textarea></details></details>';}).join('');
  /* testata della sessione: inizia / cronometro / fatto / saltato */
  const skip=typeof isSkipped==='function'&&isSkipped(iso,'allenamento');
  let head;
  if(skip&&!done&&!log.fine)head='<div class="gx-sess"><div class="tx"><b>Allenamento saltato</b><div class="small muted">Non conta negli obiettivi di oggi</div></div><button type="button" class="btn sec" id="gx-unskip">Annulla</button></div>';
  else if(done&&!log.fine)head='<div class="gx-sess"><div class="tx"><b>Allenamento fatto</b><div class="small muted">'+(okSets()?okSets()+' serie · ':'')+'segnato come fatto</div></div><button type="button" class="btn sec" id="gx-reopen">Riapri</button></div>';
  else if(log.fine)head='<div class="gx-sess"><div class="tx"><b>Allenamento completato</b><div class="small muted">'+(log.inizio?'Durata '+mmss((new Date(log.fine)-new Date(log.inizio))/1000)+' · ':'')+okSets()+' serie'+(vol()?' · '+Math.round(vol()).toLocaleString('it-IT')+' kg di volume':'')+'</div></div><button type="button" class="btn sec" id="gx-reopen">Riapri</button></div><button type="button" class="btn sec full" id="gx-sum" style="margin-top:10px">Riepilogo</button>';
  else if(log.inizio)head='<div class="gx-sess"><div class="tx"><div class="gx-clock" data-clock="'+new Date(log.inizio).getTime()+'">0:00</div><div class="small muted" id="gx-cnt">'+okSets()+' di '+totSets()+' serie fatte</div></div><button type="button" class="btn gx-go" id="gx-end">Termina</button></div><button type="button" class="btn full" id="gx-fsopen" style="margin-top:10px">Schermo intero</button>';
  else head='<button type="button" class="btn full" id="gx-start">Inizia allenamento</button><div class="small muted" style="margin-top:8px">Si apre la vista a schermo intero, un esercizio alla volta. Puoi anche spuntare le serie qui sotto: il cronometro parte da solo.</div>';
  /* check-in: sonno, energia, peso (solo un suggerimento) */
  const ck=log.checkin||{},stanco=ck.sonno!=null&&(ck.sonno<6||(ck.energia&&ck.energia<=2))||(ck.energia&&ck.energia<=2);
  const checkin=log.fine||done?'':'<details class="card gx-ck-card"'+(!log.checkin||!ck.energia||stanco?' open':'')+'><summary><span style="color:var(--ico)">'+ico('moon',22)+'</span><span class="tx"><b>Come stai oggi?</b><span>'+(log.checkin?[ck.sonno!=null?'sonno '+oreHM(ck.sonno)+(ck.sonnoAuto?' (Salute)':''):'',ck.energia?'energia '+ck.energia+'/5':'',ck.peso?ck.peso+' kg':''].filter(Boolean).join(' · '):'Sonno, energia e peso: facoltativo')+'</span></span>'+(log.leggera?'<span class="pill wait">leggera</span>':'')+'</summary>'+
    '<div class="gx-ckrow"><span>Ore di sonno'+(ck.sonnoAuto?'<small class="gx-auto" style="display:block;font-size:12px;color:var(--ok);font-weight:600">da Apple Salute'+(ck.sonnoAuto!=='Salute'?' · '+esc(ck.sonnoAuto):'')+'</small>':'')+'</span><div class="gx-stp"><button type="button" data-ck="sonno" data-d="-0.5" aria-label="Mezz’ora in meno">−</button><label class="gx-hm" style="position:relative;display:inline-flex;align-items:center;justify-content:center;min-width:76px;min-height:40px;border-radius:12px;background:var(--page);padding:0 8px;cursor:pointer"><b style="min-width:0;font-size:17px;white-space:nowrap">'+(ck.sonno!=null?oreHM(ck.sonno):'– h')+'</b><input type="time" id="gx-sonno-hm" value="'+(ck.sonno!=null?oreHHMM(ck.sonno):'07:00')+'" aria-label="Ore e minuti di sonno" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:16px;cursor:pointer"></label><button type="button" data-ck="sonno" data-d="0.5" aria-label="Mezz’ora in più">+</button></div></div>'+
    (iso===t?'<div class="gx-ckrow" style="border-top:0;padding-top:0"><span class="small muted">'+(ck.sonnoAuto?'Preso da Apple Salute: tocca il numero per correggerlo.':'Tocca il numero per scegliere ore e minuti.')+'</span><button type="button" class="btn sec" id="gx-salute" style="min-height:36px;padding:6px 12px;font-size:13px">Da Salute</button></div>':'')+
    '<div class="gx-ckrow"><span>Energia</span><div class="gx-en">'+['😫','😕','🙂','😀','🔥'].map((em,k)=>'<button type="button" data-en="'+(k+1)+'" aria-pressed="'+(ck.energia===k+1)+'" aria-label="Energia '+(k+1)+' su 5">'+em+'</button>').join('')+'</div></div>'+
    '<div class="gx-ckrow"><span>Peso corporeo'+(ck.pesoAuto?'<small class="gx-auto" style="display:block;font-size:12px;color:var(--ok);font-weight:600">da Apple Salute · '+(ck.pesoAuto===t?'oggi':esc(fmtShort(ck.pesoAuto)))+'</small>':'')+'</span><input class="t" id="gx-peso" inputmode="decimal" placeholder="kg" value="'+esc(ck.peso||'')+'" style="width:100px"></div>'+
    (stanco||log.leggera?'<div class="gx-sug" style="margin-top:10px">'+(stanco?'Oggi sei un po’ scarico: ti consiglio una sessione leggera, con carichi −10% e 1–2 ripetizioni in riserva in più. È solo un suggerimento.':'Carichi leggeri attivi.')+'</div><button type="button" class="btn sec full" id="gx-light" style="margin-top:8px">'+(log.leggera?'Torna ai carichi normali':'Usa carichi leggeri (−10%)')+'</button>':'')+'</details>';
  const s=GSET();
  app.innerHTML=bar('Allenamento').replace('</h1></div>','</h1><a class="gx-calbtn" href="#/allenamento/calendario" aria-label="Calendario, storico e progressi" title="Calendario, storico e progressi">'+ico('calendar-days',21)+'</a></div>')+
    (avviso?'<div class="card small" style="border-color:transparent">'+avviso+'</div>':'')+
    '<div class="card"><div class="calh"><button type="button" id="wp" aria-label="Settimana precedente"'+(w===0?' disabled':'')+'>‹</button><div style="text-align:center"><b>Settimana '+S.n+' di '+PIANO.settimane.length+'</b><div class="small muted">Fase '+esc(S.fase)+' · '+fmtShort(gymDate(w,0))+'</div></div><button type="button" id="wn" aria-label="Settimana successiva"'+(w>=PIANO.settimane.length-1?' disabled':'')+'>›</button></div>'+
      '<div class="gchips">'+chips+'</div>'+
      (w!==def.w||gi!==def.gi?'<button type="button" class="btn sec full" id="goToday" style="margin-top:10px">Torna '+(def.stato==='oggi'?'a oggi':'alla prossima sessione')+'</button>':'')+'</div>'+
    '<div class="ghd" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>'+esc(fmtLong(iso))+(gymMoves()[id]?' · spostato':'')+'</span><button type="button" class="gx-mvl" id="gx-mv">Cambia giorno</button></div><h2 style="margin:0 0 10px">'+esc(sess.titolo)+'</h2>'+
    (/muscle/i.test(sess.titolo)?muBanner():'')+
    '<div class="card">'+head+(gymHasData(log)||done?'<button type="button" class="gx-del" id="gx-del">Elimina questo allenamento</button>':'')+'</div>'+
    checkin+wuHtml(sess,log,id)+ex+
    '<details class="more card"><summary>Impostazioni del programma</summary>'+
      '<label class="f">Data di inizio (settimana 1)</label><input class="t" type="date" id="g_ini" value="'+esc(s.inizio)+'">'+
      '<div class="small muted" style="margin-top:6px">Le 4 sessioni cadono di lunedì, martedì, giovedì e venerdì.</div>'+
      '<label class="f">Carichi della settimana 1 (kg)</label>'+PIANO.alzate.map(a=>'<div class="hrow" style="align-items:center"><span><b>'+esc(a.nome)+'</b><div class="small muted">+'+String(a.inc).replace('.',',')+' kg a settimana</div></span><input class="t" style="width:96px" inputmode="decimal" data-al="'+a.riga+'" value="'+esc(s.carichi[a.riga]??'')+'"></div>').join('')+
      '<label class="f">Bilanciere (kg)</label><input class="t" id="g_bar" inputmode="decimal" style="width:96px" value="'+esc(String(s.bilanciere??20).replace('.',','))+'">'+
      '<label class="f">Dischi che hai (kg, separati da virgola o spazio)</label><input class="t" id="g_disc" value="'+esc((s.dischi||[25,20,15,10,5,2.5,1.25]).map(kgTxt).join('  '))+'">'+
      (Object.keys(s.sost||{}).length?'<label class="f">Esercizi sostituiti da ora in poi</label>'+Object.entries(s.sost).map(([a,b])=>'<div class="hrow" style="align-items:center"><span><b>'+esc(b)+'</b><div class="small muted">al posto di '+esc(a)+'</div></span><button type="button" class="btn sec" data-unsost="'+esc(a)+'">Ripristina</button></div>').join(''):'')+
      '<div style="margin-top:12px"><button class="btn full" id="g_save" type="button">Salva</button></div>'+
      '<div class="small muted" style="margin-top:10px">'+esc(PIANO.titolo)+'. '+PIANO.note.map(esc).join(' ')+'</div></details>'+
    (GXSOST&&GXSOST.id===id&&info[GXSOST.i]?sostHtml(info[GXSOST.i]):'')+
    (GXFS&&GXFS.id===id&&log.inizio&&!log.fine?fsHtml():'')+
    (GXSUM===id&&log.fine?sumHtml():'');
  document.body.classList.toggle('gx-noscroll',!!app.querySelector('.gx-fs,.gx-sheet')||!!document.getElementById('gx-met'));
  /* salvataggio */
  const salva=()=>{gymFlush=null;info.forEach(x=>{const sv=x.serie.map(q=>{const o={kg:q.kg,rip:q.rip,ok:!!q.ok};if(q.f)o.f=q.f;return o;}),note=x.L.note||'';
      const used=sv.some(q=>q.ok||q.kg!==''||q.rip!=='');
      if(used||note){const tp=topSet(sv.filter(q=>q.ok));log.esercizi[x.nome]={serie:sv,note,kg:tp!=null?kgTxt(tp):''};}else delete log.esercizi[x.nome];});
    DB.put('allenamenti',id,Object.assign(log,{settimana:w+1,sessione:sess.titolo,data:iso}));};
  const salvaPresto=()=>{clearTimeout(gymT);gymFlush=salva;gymT=setTimeout(salva,500);};
  const confronto=i=>{const x=info[i],el=app.querySelector('[data-cmp="'+i+'"]');if(!el)return;const ok=x.serie.filter(s=>s.ok),tp=topSet(ok),v=volume(ok);
    if(!ok.length){el.textContent=x.prev?'Ultima volta ('+fmtShort(x.prev.data)+'): '+x.prev.serie.map(s=>(s.kg!==''?s.kg:'0')+'×'+(s.rip||'?')).join(', '):'';return;}
    const pt=x.prev?topSet(x.prev.serie):null,pv=x.prev?volume(x.prev.serie):0;let tx=ok.length+' di '+x.serie.length+' serie';
    if(tp!=null&&pt!=null){const d=Math.round((tp-pt)*100)/100;tx+=' · carico max '+kgTxt(tp)+' kg'+(d?(d>0?' (+':' (')+kgTxt(d)+' kg)':' (uguale)');}
    if(v&&pv&&!x.prev.imp){const d=Math.round(v-pv);tx+=' · volume '+(d>=0?'+':'')+d.toLocaleString('it-IT')+' kg';}
    el.textContent=tx;};
  info.forEach(x=>confronto(x.i));
  const avvia=()=>{if(!log.inizio&&!log.fine){log.inizio=new Date().toISOString();nativo({tipo:'allenamento-inizio',inizio:Date.parse(log.inizio),titolo:sess.titolo});return true;}return false;};
  /* spunta una serie (lista e schermo intero) */
  const spunta=(x,j,vals)=>{const sv=x.serie[j];unlockAudio();
    if(!sv.ok){const ph=proposti(x)[j];if(vals){sv.kg=vals.kg;sv.rip=vals.rip;}
      if(sv.kg===''&&ph.kg!=='')sv.kg=ph.kg;if(sv.rip===''&&ph.rip!=='')sv.rip=String(ph.rip).split('–').pop();
      if(sv.rip===''){toast(x.p.sec?'Scrivi quanti secondi hai tenuto':'Scrivi quante ripetizioni hai fatto');return false;}}
    sv.ok=!sv.ok;const nuovo=sv.ok&&avvia();clearTimeout(gymT);salva();
    if(sv.ok){const rc=records(x)[j];if(rc)festeggia(rc,x.nome);
      const nx=x.serie.findIndex((q,k)=>k>j&&!q.ok),nxEx=nx<0?info.find(y=>y.i>x.i&&y.serie.some(q=>!q.ok)):null;
      const pros=nx>=0?'Serie '+(nx+1)+' · '+x.nome:nxEx?'Prossimo: '+nxEx.nome:'Ultima serie fatta';
      startRest(x.rec,x.i+'#'+j,x.nome+' · serie '+(j+1)+' fatta',pros);}
    else if(REST&&REST.key===x.i+'#'+j)stopRest();
    return {nuovo};};
  const termina=()=>{const left=totSets()-okSets();
    if(left&&!confirm('Hai ancora '+left+(left===1?' serie non spuntata':' serie non spuntate')+'. Vuoi terminare lo stesso?'))return;
    log.fine=new Date().toISOString();salva();setHabit(iso,'allenamento',true);if(skip)setSkip(iso,'allenamento',false);if(REST)stopRest();
    nativo({tipo:'allenamento-fine'});GXFS=null;GXSUM=id;coriandoli();vAllenamento();};
  /* eventi */
  $('#wp').onclick=()=>{if(w>0){gymSel={w:w-1,gi:Math.min(gi,PIANO.settimane[w-1].giorni.length-1)};vAllenamento();window.scrollTo(0,0);}};
  $('#wn').onclick=()=>{if(w<PIANO.settimane.length-1){gymSel={w:w+1,gi:Math.min(gi,PIANO.settimane[w+1].giorni.length-1)};vAllenamento();window.scrollTo(0,0);}};
  app.querySelectorAll('.gchip').forEach(b=>b.onclick=()=>{gymSel={w,gi:+b.dataset.gi};vAllenamento();});
  const gt=$('#goToday');if(gt)gt.onclick=()=>{gymSel=null;vAllenamento();window.scrollTo(0,0);};
  const us=$('#gx-unskip');if(us)us.onclick=()=>{setSkip(iso,'allenamento',false);vAllenamento();};
  const primo=()=>(log.riscaldamento&&log.riscaldamento.fatto)||info.some(y=>y.serie.some(q=>q.ok))?Math.max(0,info.findIndex(y=>y.serie.some(q=>!q.ok))):-1;
  const st=$('#gx-start');if(st)st.onclick=()=>{unlockAudio();avvia();salva();GXFS={id,x:primo()};vAllenamento();};
  const fo=$('#gx-fsopen');if(fo)fo.onclick=()=>{GXFS={id,x:primo()};vAllenamento();};
  const en=$('#gx-end');if(en)en.onclick=termina;
  const ro=$('#gx-reopen');if(ro)ro.onclick=()=>{delete log.fine;salva();setHabit(iso,'allenamento',false);toast('Allenamento riaperto: non è più segnato come fatto');vAllenamento();};
  const sm=$('#gx-sum');if(sm)sm.onclick=()=>{GXSUM=id;vAllenamento();};
  const dl=$('#gx-del');if(dl)dl.onclick=()=>{GXFS=null;gymElimina(w,gi);};
  const mb=app.querySelector('.gx-mub');if(mb)mb.addEventListener('click',()=>{gymScrollMu=true;});
  $('#gx-mv').onclick=()=>{gymCalSel=iso;gymCalM=iso.slice(0,7);gymMoveOpen=true;location.hash='#/allenamento/calendario';};
  wuBind(sess,log,id,salva);
  /* check-in */
  const hm=$('#gx-sonno-hm');if(hm)hm.addEventListener('change',()=>{const m=/^(\d{1,2}):(\d{2})/.exec(hm.value||'');if(!m)return;log.checkin=Object.assign({},log.checkin,{sonno:Math.round((+m[1]+m[2]/60)*60)/60});delete log.checkin.sonnoAuto;salva();vAllenamento();});
  const sa=$('#gx-salute');if(sa)sa.onclick=()=>{if(!haApp()){toast('Funziona dall’app MyLife sull’iPhone');return;}gxChiediSalute(iso,true);toast('Chiedo il sonno ad Apple Salute…');};
  app.querySelectorAll('[data-ck]').forEach(b=>b.onclick=()=>{log.checkin=Object.assign({},log.checkin);const v=log.checkin.sonno??7;log.checkin.sonno=Math.max(0,Math.min(14,v+(+b.dataset.d)));delete log.checkin.sonnoAuto;salva();vAllenamento();});
  app.querySelectorAll('[data-en]').forEach(b=>b.onclick=()=>{log.checkin=Object.assign({},log.checkin,{energia:+b.dataset.en});salva();vAllenamento();});
  const pe=$('#gx-peso');if(pe)pe.addEventListener('change',()=>{log.checkin=Object.assign({},log.checkin,{peso:pe.value.trim()});delete log.checkin.pesoAuto;salva();});
  const lg=$('#gx-light');if(lg)lg.onclick=()=>{log.leggera=!log.leggera;if(!log.leggera)delete log.leggera;salva();toast(log.leggera?'Carichi proposti −10%':'Carichi normali');vAllenamento();};
  /* righe delle serie */
  const aggiornaProposti=i=>{const ph=proposti(info[i]);app.querySelectorAll('.gx-set[data-x="'+i+'"]').forEach(r=>{const j=+r.dataset.j;if(!ph[j])return;
    r.querySelector('[data-f=kg]').placeholder=ph[j].kg;r.querySelector('[data-f=rip]').placeholder=ph[j].rip;});};
  const dischiRiga=(i,j)=>{const el=app.querySelector('[data-pl="'+i+'"]');if(!el)return;const x=info[i];if(j==null)j=Math.max(0,x.serie.findIndex(q=>!q.ok));const ph=proposti(x)[j]||{},kg=num(x.serie[j]&&x.serie[j].kg!==''?x.serie[j].kg:ph.kg);
    el.innerHTML=kg?'<span class="small"><b>Serie '+(j+1)+' · '+kgTxt(kg)+' kg</b></span>'+dischiHtml(kg):'';};
  info.forEach(x=>{if(x.bil)dischiRiga(x.i);});
  app.querySelectorAll('.gx-set').forEach(r=>{const i=+r.dataset.x,j=+r.dataset.j,x=info[i],sv=x.serie[j];
    r.querySelectorAll('.gx-in').forEach(inp=>{inp.addEventListener('input',()=>{sv[inp.dataset.f]=inp.value.trim();salvaPresto();aggiornaProposti(i);if(x.bil)dischiRiga(i,j);});
      inp.addEventListener('focus',()=>{if(x.bil)dischiRiga(i,j);});});
    r.querySelector('.gx-prev').onclick=b=>{const bt=b.currentTarget;if(bt.dataset.pk!==''){sv.kg=bt.dataset.pk;r.querySelector('[data-f=kg]').value=sv.kg;}if(bt.dataset.pr!==''){sv.rip=bt.dataset.pr;r.querySelector('[data-f=rip]').value=sv.rip;}aggiornaProposti(i);salvaPresto();};
    r.querySelector('.gx-ck').onclick=()=>{const y=window.scrollY,res=spunta(x,j);if(res===false){r.querySelector('[data-f=rip]').focus();return;}vAllenamento();window.scrollTo(0,y);};
  });
  app.querySelectorAll('.gx-fat [data-fv]').forEach(b=>b.onclick=()=>{const f=b.closest('.gx-fat'),x=info[+f.dataset.x];x.serie[+f.dataset.j].f=b.dataset.fv;salva();const y=window.scrollY;vAllenamento();window.scrollTo(0,y);});
  app.querySelectorAll('.gx-rest').forEach(b=>b.onclick=()=>{if(REST&&REST.key===b.dataset.key){stopRest();return;}const x=info[+b.dataset.x];startRest(+b.dataset.sec,b.dataset.key,x.nome);});
  app.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{const x=info[+b.dataset.add],l=x.serie[x.serie.length-1]||{};x.serie.push({kg:l.kg||'',rip:'',ok:false});clearTimeout(gymT);salva();const y=window.scrollY;vAllenamento();window.scrollTo(0,y);});
  app.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{const x=info[+b.dataset.rm];if(x.serie.length>x.p.n){x.serie.pop();clearTimeout(gymT);salva();const y=window.scrollY;vAllenamento();window.scrollTo(0,y);}});
  app.querySelectorAll('[data-met]').forEach(b=>b.onclick=()=>{const x=info[+b.dataset.met];apriMetro(x.nome,x.inf.anim,x.e.note);});
  app.querySelectorAll('[data-note]').forEach(tx=>tx.addEventListener('input',()=>{info[+tx.dataset.note].L.note=tx.value.trim();salvaPresto();}));
  /* sostituzione */
  const sostituisci=(x,nuovo,sempre)=>{const vecchio=x.nome;
    if(log.esercizi[vecchio]&&!log.esercizi[nuovo]&&setsOf(log.esercizi[vecchio]).some(q=>q.ok||q.kg!==''||q.rip!=='')){log.esercizi[nuovo]=log.esercizi[vecchio];}
    delete log.esercizi[vecchio];log.sost=Object.assign({},log.sost,{[x.e.nome]:nuovo});
    if(sempre){const s2=GSET(),m=Object.assign({},s2.sost||{});if(nuovo===x.e.nome)delete m[x.e.nome];else m[x.e.nome]=nuovo;DB.put('impostazioni','allenamento',Object.assign({},s2,{sost:m}));}
    if(nuovo===x.e.nome&&!sempre&&!(GSET().sost||{})[x.e.nome])delete log.sost[x.e.nome];
    DB.put('allenamenti',id,Object.assign(log,{settimana:w+1,sessione:sess.titolo,data:iso}));GXSOST=null;toast(''+nuovo);vAllenamento();};
  app.querySelectorAll('[data-sost]').forEach(b=>b.onclick=()=>{GXSOST={id,i:+b.dataset.sost};vAllenamento();});
  app.querySelectorAll('[data-ripr]').forEach(b=>b.onclick=()=>{const x=info[+b.dataset.ripr];sostituisci(x,x.e.nome,!!(GSET().sost||{})[x.e.nome]);});
  app.querySelectorAll('[data-unsost]').forEach(b=>b.onclick=()=>{const s2=GSET(),m=Object.assign({},s2.sost||{});delete m[b.dataset.unsost];DB.put('impostazioni','allenamento',Object.assign({},s2,{sost:m}));toast('Ripristinato');vAllenamento();});
  const so=app.querySelector('.gx-sostsheet');if(so){const x=info[GXSOST.i];
    $('#gx-so-x').onclick=()=>{GXSOST=null;vAllenamento();};
    const q=$('#gx-so-q');q.addEventListener('input',()=>{const v=q.value.trim().toLowerCase();so.querySelectorAll('[data-pick]').forEach(b=>{b.hidden=v&&!b.dataset.s.includes(v);});so.querySelectorAll('.gx-sogrp').forEach(g=>{g.open=!!v||g.dataset.def==='1';});});
    so.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{so.querySelectorAll('[data-pick]').forEach(z=>z.classList.remove('on'));b.classList.add('on');const c=$('#gx-so-conf');c.hidden=false;c.dataset.n=b.dataset.pick;$('#gx-so-nome').textContent=b.dataset.pick;c.scrollIntoView({block:'nearest'});});
    $('#gx-so-oggi').onclick=()=>sostituisci(x,$('#gx-so-conf').dataset.n,false);
    $('#gx-so-sempre').onclick=()=>sostituisci(x,$('#gx-so-conf').dataset.n,true);}
  /* riepilogo */
  const su=app.querySelector('.gx-sum');if(su){$('#gx-sum-x').onclick=()=>{GXSUM=null;vAllenamento();};$('#gx-sum-img').onclick=()=>salvaRiepilogo();}
  /* schermo intero */
  const fs=app.querySelector('.gx-fs');if(fs)bindFs();
  app.querySelectorAll('details.gx-ex').forEach(d=>d.addEventListener('toggle',()=>{const k=id+'#'+d.dataset.x;if(d.open)GXOPEN.add(k);else GXOPEN.delete(k);}));
  if(iso===t&&!log.fine&&!done&&!(ck.sonno!=null&&!ck.sonnoAuto&&ck.peso&&!ck.pesoAuto))gxChiediSalute(iso);
  $('#g_save').onclick=()=>{const ini=$('#g_ini').value;if(!ini){toast('Scegli la data di inizio');return;}
    const car={};app.querySelectorAll('[data-al]').forEach(i=>{const v=i.value.trim().replace(',','.');if(v!==''&&!isNaN(+v))car[i.dataset.al]=+v;});
    const old=GSET(),mvs=Object.keys(old.spostamenti||{}).length;
    if(ini!==old.inizio&&mvs&&!confirm('Cambiando la data di inizio, le '+mvs+' sessioni spostate a mano tornano ai loro giorni normali. Continuare?'))return;
    const bb=num($('#g_bar').value),ds=$('#g_disc').value.split(/[\s;]+/).map(v=>num(v)).filter(v=>v>0);
    DB.put('impostazioni','allenamento',Object.assign({},old,{inizio:ini,carichi:car,spostamenti:ini===old.inizio?(old.spostamenti||{}):{},bilanciere:bb>0?bb:20,dischi:ds.length?ds:[25,20,15,10,5,2.5,1.25]}));gymSel=null;toast('Programma aggiornato');vAllenamento();};
  tick();

  /* ===== foglio "Cambia esercizio" ===== */
  function sostHtml(x){
    const cons=simili(x.nome,x.nome===x.e.nome?x.e.scheda:undefined),gruppi={};LIB.forEach(l=>{(gruppi[l.g]=gruppi[l.g]||[]).push(l);});
    const item=l=>'<button type="button" class="gx-pick" data-pick="'+esc(l.n)+'" data-s="'+esc((l.n+' '+l.g+' '+l.a).toLowerCase())+'">'+(l.an&&scenaDi(l.an)?'<span class="gx-th">'+OM.svg(scenaDi(l.an),MACT[l.an]||{},OM.seqOf(scenaDi(l.an))[0].d+OM.seqOf(scenaDi(l.an))[1].d-.01)+'</span>':'<span class="gx-th gx-thn">'+esc(l.g.slice(0,2))+'</span>')+'<span class="tx"><b>'+esc(l.n)+'</b><span>'+esc(l.a)+' · '+esc(SCHEMI[l.p]||l.g)+'</span></span></button>';
    return '<div class="gx-sheet gx-sostsheet" role="dialog" aria-label="Cambia esercizio"><div class="gx-sh-in"><div class="gx-sh-top"><b>Cambia esercizio</b><button type="button" class="x" id="gx-so-x" aria-label="Chiudi">'+ico('x',20)+'</button></div>'+
      '<div class="small muted">Al posto di <b>'+esc(x.nome)+'</b> · serie, ripetizioni e recupero restano quelli del programma.</div>'+
      (x.nome!==x.e.nome?'<button type="button" class="gx-pick" data-pick="'+esc(x.e.nome)+'" data-s="'+esc(x.e.nome.toLowerCase())+'"><span class="gx-th gx-thn">↩︎</span><span class="tx"><b>'+esc(x.e.nome)+'</b><span>esercizio originale del programma</span></span></button>':'')+
      '<input class="t" id="gx-so-q" placeholder="Cerca un esercizio…" style="margin:12px 0 4px">'+
      (cons.length?'<div class="ghd">Consigliati · '+esc(SCHEMI[cons[0].p]||'')+'</div><div class="gx-plist">'+cons.map(item).join('')+'</div>':'')+
      '<div class="ghd">Tutti gli esercizi</div>'+Object.entries(gruppi).map(([g,ls])=>'<details class="gx-sogrp" data-def="0"><summary>'+esc(g)+' <span class="muted small">('+ls.length+')</span></summary><div class="gx-plist">'+ls.map(item).join('')+'</div></details>').join('')+
      '<div class="gx-soconf" id="gx-so-conf" hidden><b id="gx-so-nome"></b><div class="two" style="margin-top:8px"><button type="button" class="btn" id="gx-so-oggi">Solo oggi</button><button type="button" class="btn sec" id="gx-so-sempre">Da ora in poi</button></div></div></div></div>';
  }

  /* ===== riepilogo di fine allenamento ===== */
  function sumHtml(){
    const dur=log.inizio&&log.fine?(new Date(log.fine)-new Date(log.inizio))/1000:0,recs=[];info.forEach(x=>records(x).forEach(r=>{if(r)recs.push([x.nome,r]);}));
    const righe=info.filter(x=>x.serie.some(s=>s.ok)).map(x=>{const ok=x.serie.filter(s=>s.ok),tp=topSet(ok),pt=x.prev?topSet(x.prev.serie):null,d=tp!=null&&pt!=null?Math.round((tp-pt)*100)/100:null;
      return '<div class="it"><div class="tx"><b>'+esc(x.nome)+'</b><span>'+ok.length+' serie · migliore '+esc((ok.reduce((b,s)=>(num(s.kg)||0)*(1+(num(s.rip)||0)/30)>(num(b.kg)||0)*(1+(num(b.rip)||0)/30)?s:b,ok[0]).kg||'0'))+' kg × '+esc(ok.reduce((b,s)=>(num(s.kg)||0)*(1+(num(s.rip)||0)/30)>(num(b.kg)||0)*(1+(num(b.rip)||0)/30)?s:b,ok[0]).rip)+'</span></div>'+(d?'<span class="pill '+(d>0?'ok':'wait')+'">'+(d>0?'+':'')+kgTxt(d)+' kg</span>':'')+'</div>';}).join('');
    const m=muscoliDi([log]);
    return '<div class="gx-sheet gx-sum" role="dialog" aria-label="Riepilogo"><div class="gx-sh-in"><div class="gx-sh-top"><b>Allenamento completato</b><button type="button" class="x" id="gx-sum-x" aria-label="Chiudi">'+ico('x',20)+'</button></div>'+
      '<div class="small muted">'+esc(sess.titolo)+' · '+esc(fmtLong(iso))+'</div>'+
      '<div class="stats" style="margin-top:12px"><div class="stat"><b>'+(dur?mmss(dur):'–')+'</b><span>durata</span></div><div class="stat"><b>'+okSets()+'</b><span>serie</span></div><div class="stat"><b>'+Math.round(vol()).toLocaleString('it-IT')+'</b><span>kg di volume</span></div></div>'+
      (recs.length?'<div class="ghd">Record di oggi</div><div class="card lst">'+recs.map(([n,r])=>'<div class="it"><div class="tx"><b>'+esc(n)+'</b><span>'+esc(r.txt)+'</span></div></div>').join('')+'</div>':'')+
      '<div class="ghd">Esercizi</div><div class="card lst">'+(righe||'<div class="empty">Nessuna serie spuntata.</div>')+'</div>'+
      '<div class="ghd">Muscoli allenati</div><div class="card">'+corpoSVG(m,Math.max(4,...Object.values(m)))+muscoliLista(m)+'</div>'+
      '<button type="button" class="btn full" id="gx-sum-img">Salva come immagine</button></div></div>';
  }
  function salvaRiepilogo(){
    const c=document.createElement('canvas');c.width=1080;c.height=1350;const g=c.getContext('2d'),cs=getComputedStyle(document.documentElement),col=v=>cs.getPropertyValue(v).trim()||'#fff';
    g.fillStyle=col('--page');g.fillRect(0,0,1080,1350);g.fillStyle=col('--card');g.beginPath();g.roundRect?g.roundRect(48,48,984,1254,48):g.rect(48,48,984,1254);g.fill();
    g.fillStyle=col('--sea');g.font='700 34px Inter, sans-serif';g.fillText('MYLIFE · ALLENAMENTO',100,130);
    g.fillStyle=col('--ink');g.font='800 68px Sora, Inter, sans-serif';g.fillText(sess.titolo.slice(0,26),100,220);
    g.fillStyle=col('--muted');g.font='500 36px Inter, sans-serif';g.fillText(fmtLong(iso),100,275);
    const dur=log.inizio&&log.fine?mmss((new Date(log.fine)-new Date(log.inizio))/1000):'–';
    [[dur,'durata'],[String(okSets()),'serie'],[Math.round(vol()).toLocaleString('it-IT'),'kg di volume']].forEach(([v,l],k)=>{const x=100+k*300;g.fillStyle=col('--card2');g.fillRect(x,320,270,170);g.fillStyle=col('--sun');g.font='800 64px Sora, Inter, sans-serif';g.fillText(v,x+24,410);g.fillStyle=col('--muted');g.font='500 30px Inter, sans-serif';g.fillText(l,x+24,460);});
    let y=570;info.filter(x=>x.serie.some(s=>s.ok)).slice(0,9).forEach(x=>{const ok=x.serie.filter(s=>s.ok),tp=topSet(ok);g.fillStyle=col('--ink');g.font='700 36px Inter, sans-serif';g.fillText(x.nome.slice(0,32),100,y);
      g.fillStyle=col('--muted');g.font='500 30px Inter, sans-serif';g.fillText(ok.length+' serie'+(tp?' · max '+kgTxt(tp)+' kg':''),100,y+42);y+=96;});
    const recs=[];info.forEach(x=>records(x).forEach(r=>{if(r)recs.push(r);}));if(recs.length){g.fillStyle=col('--sun');g.font='700 36px Inter, sans-serif';g.fillText(''+recs.length+(recs.length===1?' record':' record')+' oggi',100,1250);}
    c.toBlob(async b=>{if(!b)return;const f=new File([b],'allenamento-'+iso+'.png',{type:'image/png'});
      try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:sess.titolo});return;}}catch(e){if(e&&e.name==='AbortError')return;}
      const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=f.name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},4000);},'image/png');
  }

  /* ===== schermo intero: un esercizio alla volta ===== */
  function fsWu(){const W=WU[wuTipo(sess.titolo)],wr=log.riscaldamento||{voci:[]};wr.voci=wr.voci||[];return {W,wr};}
  function fsDots(cur){const {wr}=fsWu();
    return '<button type="button" data-fx="-1" class="fs-dwu '+(cur===-1?'on ':'')+(wr.fatto?'done':wr.voci.some(Boolean)?'part':'')+'" aria-label="Riscaldamento"></button>'+
      info.map(y=>{const d=y.serie.every(q=>q.ok),p=y.serie.some(q=>q.ok);return '<button type="button" data-fx="'+y.i+'" class="'+(y.i===cur?'on ':'')+(d?'done':p?'part':'')+'" aria-label="'+esc(y.nome)+'"></button>';}).join('');}
  function fsTop(){return '<div class="fs-top"><button type="button" class="x" id="fs-x" aria-label="Riduci">'+ico('chevron-down',22)+'</button><div class="tx"><b>'+esc(titoloSess(sess))+'</b><span class="gx-clock" data-clock="'+new Date(log.inizio).getTime()+'">0:00</span></div><button type="button" class="btn gx-go" id="fs-end">Termina</button></div>';}
  function fsWuHtml(){const {W,wr}=fsWu(),guid=WUG&&WUG.id===id,tot=W.v.reduce((a,v)=>a+v[2],0),nf=W.v.filter((_,k)=>wr.voci[k]).length;
    const lista=W.v.map((v,k)=>{const ok=!!wr.voci[k],n=v[0]?WEX[v[0]][0]:'Serie di avvicinamento';
      return '<button type="button" class="'+(ok?'ok':'')+(guid&&WUG.k===k?' cur':'')+'" data-wk="'+k+'" aria-pressed="'+ok+'"><span>'+(k+1)+'</span><b>'+esc(n)+'</b><i>'+esc(v[1])+'</i></button>';}).join('');
    return '<div class="gx-fs" role="dialog" aria-label="Allenamento in corso">'+fsTop()+'<div class="fs-dots">'+fsDots(-1)+'</div>'+
      '<div class="fs-body" id="fs-body"><div class="fs-exh"><div class="tx"><span>Prima di iniziare · '+nf+' di '+W.v.length+'</span><b>Riscaldamento · '+Math.round(tot/60)+' min</b><span>'+esc(W.t)+'</span></div></div>'+
        (guid?'<div id="gx-wg"></div>':'<button type="button" class="btn gx-go fs-ok" id="fs-wu-go">'+(nf?'▶ Riprendi il riscaldamento':'▶ Avvia il riscaldamento guidato')+'</button>')+
        '<div class="fs-wul">'+lista+'</div>'+
        '<button type="button" class="btn sec full" id="fs-wu-skip" style="margin-top:12px">'+(nf?'Vai agli esercizi ›':'Salta il riscaldamento ›')+'</button></div>'+
      '<div class="fs-nav"><button type="button" disabled>‹ Precedente</button><button type="button" id="fs-next">Primo esercizio ›</button></div></div>';}
  function fsHtml(){
    if(GXFS.x===-1&&fsWu().wr.fatto&&!(WUG&&WUG.id===id))GXFS.x=0;
    if(GXFS.x===-1)return fsWuHtml();
    GXFS.x=Math.max(0,Math.min(info.length-1,GXFS.x|0));const x=info[GXFS.x],ph=proposti(x),rc=records(x);
    let j=GXFS.j!=null&&GXFS.j<x.serie.length?GXFS.j:x.serie.findIndex(q=>!q.ok);const tutte=j<0;if(tutte)j=x.serie.length-1;GXFS.j=null;GXFS.cur=j;
    const sv=x.serie[j],kg=sv.kg!==''?sv.kg:ph[j].kg,rip=sv.rip!==''?sv.rip:String(ph[j].rip||'').split('–').pop(),pv=x.prev&&(x.prev.serie[j]||(x.prev.imp?x.prev.serie[0]:null));
    const resting=REST&&String(REST.key).split('#')[0]!==''&&info[+String(REST.key).split('#')[0]];
    const dots=fsDots(x.i);
    const lastOk=x.serie.reduce((a,s,k)=>s.ok?k:a,-1),fat=lastOk>=0&&!x.serie[lastOk].f?'<div class="gx-fat" data-x="'+x.i+'" data-j="'+lastOk+'"><span>Serie '+(lastOk+1)+': com’era?</span>'+Object.entries(FATICA).map(([k,v])=>'<button type="button" data-fv="'+k+'">'+v[0]+' '+v[1]+'</button>').join('')+'</div>':'';
    const nx=info.find(y=>y.i>x.i);
    return '<div class="gx-fs" role="dialog" aria-label="Allenamento in corso">'+
      '<div class="fs-top"><button type="button" class="x" id="fs-x" aria-label="Riduci">'+ico('chevron-down',22)+'</button><div class="tx"><b>'+esc(titoloSess(sess))+'</b><span class="gx-clock" data-clock="'+new Date(log.inizio).getTime()+'">0:00</span></div><button type="button" class="btn gx-go" id="fs-end">Termina</button></div>'+
      '<div class="fs-dots">'+dots+'</div>'+
      '<div class="fs-body" id="fs-body">'+
        '<div class="fs-exh"><div class="fs-fig" id="fs-fig"></div><div class="tx"><span>Esercizio '+(x.i+1)+' di '+info.length+'</span><b>'+esc(x.nome)+'</b><span>'+esc(x.e.serie)+' · recupero '+mmss(x.rec)+'</span>'+
          '<div class="fs-links">'+(x.inf.link?'<a href="'+x.inf.link+'" id="fs-how">Come si fa</a>':'')+'<button type="button" data-met="'+x.i+'">Tempo</button><button type="button" data-sost="'+x.i+'">Cambia</button></div></div></div>'+
        (x.sug?'<div class="gx-sug">'+esc(x.sug.txt)+'</div>':'')+
        '<div class="fs-sets">'+x.serie.map((s,k)=>'<button type="button" data-fj="'+k+'" class="'+(k===j&&!tutte?'cur ':'')+(s.ok?'ok':'')+'"><span>'+(rc[k]?ico('trophy',15):k+1)+'</span><b>'+esc(s.ok||s.kg!==''?(s.kg||'0'):ph[k].kg||'–')+'</b><i>× '+esc(s.ok||s.rip!==''?s.rip:ph[k].rip||'–')+'</i>'+(s.f&&FATICA[s.f]?'<em>'+FATICA[s.f][0]+'</em>':'')+'</button>').join('')+'</div>'+
        fat+
        (resting?'<div class="fs-rest"><div class="small muted">Recupero</div><div class="fs-rt" id="fs-rt">'+mmss((REST.end-Date.now())/1000)+'</div><div class="fs-rbar"><i id="fs-rbar"></i></div><div class="fs-rbtn"><button type="button" data-rd="-15">−15</button><button type="button" data-rd="15">+15</button><button type="button" class="sk" id="fs-rs">Salta</button></div><div class="small muted" style="margin-top:6px">'+esc(REST.prossimo||'')+'</div></div>':'')+
        (tutte?'<div class="fs-done">Tutte le serie di questo esercizio sono fatte'+(nx?'<button type="button" class="btn full" data-fx="'+nx.i+'" style="margin-top:10px">Prossimo: '+esc(nx.nome)+' ›</button>':'<button type="button" class="btn gx-go full" id="fs-end2" style="margin-top:10px">Termina l’allenamento</button>')+'<button type="button" class="btn sec full" id="fs-addset" style="margin-top:8px">+ Aggiungi una serie</button></div>':
        '<div class="fs-cur"><div class="small muted">Serie '+(j+1)+' di '+x.serie.length+(pv?' · l’ultima volta '+esc((pv.kg!==''?pv.kg+' kg':'')+(pv.rip!==''?' × '+pv.rip:'')):'')+'</div>'+
          '<div class="fs-steps"><div class="fs-st"><span>'+(isBW(x.nome)?'+kg':'kg')+'</span><div><button type="button" data-sd="kg" data-v="-1" aria-label="Meno peso">−</button><b id="fs-kg">'+esc(kg||'0')+'</b><button type="button" data-sd="kg" data-v="1" aria-label="Più peso">+</button></div></div>'+
          '<div class="fs-st"><span>'+(x.p.sec?'secondi':'ripetizioni')+'</span><div><button type="button" data-sd="rip" data-v="-1" aria-label="Meno">−</button><b id="fs-rip">'+esc(rip||'0')+'</b><button type="button" data-sd="rip" data-v="1" aria-label="Più">+</button></div></div></div>'+
          (x.bil&&num(kg)?'<div class="fs-pl">'+dischiHtml(num(kg))+'</div>':'')+
          '<button type="button" class="btn gx-go fs-ok" id="fs-ok">Serie '+(j+1)+' fatta</button></div>')+
      '</div>'+
      '<div class="fs-nav"><button type="button" id="fs-prev">'+(x.i===0?'‹ Riscaldamento':'‹ Precedente')+'</button><button type="button" id="fs-next"'+(x.i===info.length-1?' disabled':'')+'>Successivo ›</button></div></div>';
  }
  function bindFs(){
    if(GXFS.x===-1){const {W,wr}=fsWu(),go0=()=>{WUG=null;GXFS={id,x:0};vAllenamento();};
      $('#fs-x').onclick=()=>{GXFS=null;vAllenamento();};$('#fs-end').onclick=termina;
      const g=$('#fs-wu-go');if(g)g.onclick=()=>{unlockAudio();const k=Math.max(0,W.v.findIndex((_,i)=>!wr.voci[i]));WUG={id,k,end:Date.now()+W.v[k][2]*1000,left:W.v[k][2],paused:false};vAllenamento();};
      $('#fs-wu-skip').onclick=go0;$('#fs-next').onclick=go0;
      app.querySelectorAll('.gx-fs [data-fx]').forEach(b=>b.onclick=()=>{const k=+b.dataset.fx;if(k>=0){WUG=null;GXFS={id,x:k};vAllenamento();}});
      const body=$('#fs-body');let sx=null,sy=0;body.addEventListener('touchstart',e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY;},{passive:true});
      body.addEventListener('touchend',e=>{if(sx==null)return;const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;sx=null;if(dx<-70&&Math.abs(dx)>Math.abs(dy)*1.5)go0();},{passive:true});
      return;}
    const x=info[GXFS.x],j=GXFS.cur;
    gxAnim($('#fs-fig'),x.inf.anim?scenaDi(x.inf.anim):null,attivazioni(x.inf));
    const go=k=>{GXFS={id,x:k};vAllenamento();};
    $('#fs-x').onclick=()=>{GXFS=null;vAllenamento();};
    $('#fs-end').onclick=termina;const e2=$('#fs-end2');if(e2)e2.onclick=termina;
    $('#fs-prev').onclick=()=>go(x.i-1);$('#fs-next').onclick=()=>go(x.i+1);
    app.querySelectorAll('.gx-fs [data-fx]').forEach(b=>b.onclick=()=>go(+b.dataset.fx));
    app.querySelectorAll('.gx-fs [data-fj]').forEach(b=>b.onclick=()=>{const k=+b.dataset.fj;if(x.serie[k].ok){if(!confirm('Togliere la spunta alla serie '+(k+1)+'?'))return;spunta(x,k);}GXFS={id,x:x.i,j:k};vAllenamento();});
    app.querySelectorAll('.gx-fs [data-sd]').forEach(b=>b.onclick=()=>{const f=b.dataset.sd,el=$(f==='kg'?'#fs-kg':'#fs-rip'),v=num(el.textContent)||0,n=Math.max(0,f==='kg'?arrot(v+(+b.dataset.v)*x.step,x.step):v+(+b.dataset.v));
      el.textContent=kgTxt(n);x.serie[j][f]=kgTxt(n);salvaPresto();if(f==='kg'&&x.bil){const pl=app.querySelector('.fs-pl');if(pl)pl.innerHTML=dischiHtml(n);}});
    const ok=$('#fs-ok');if(ok)ok.onclick=()=>{const r=spunta(x,j,{kg:$('#fs-kg').textContent==='0'&&isBW(x.nome)?'0':$('#fs-kg').textContent,rip:$('#fs-rip').textContent});if(r===false)return;
      if(x.serie.every(q=>q.ok)){const nx=info.find(y=>y.i>x.i&&y.serie.some(q=>!q.ok));GXFS={id,x:x.i};}else GXFS={id,x:x.i};vAllenamento();};
    const ad=$('#fs-addset');if(ad)ad.onclick=()=>{const l=x.serie[x.serie.length-1]||{};x.serie.push({kg:l.kg||'',rip:'',ok:false});salva();GXFS={id,x:x.i};vAllenamento();};
    app.querySelectorAll('.gx-fs [data-rd]').forEach(b=>b.onclick=()=>{if(!REST)return;const d=+b.dataset.rd;REST.end+=d*1000;REST.tot=Math.max(1,REST.tot+d);saveRest();nativo({tipo:'recupero',fine:REST.end,secondi:REST.tot,esercizio:REST.nome,prossimo:REST.prossimo||''});tick();});
    const rs=$('#fs-rs');if(rs)rs.onclick=()=>{stopRest();vAllenamento();};
    const body=$('#fs-body');let sx=null,sy=0;body.addEventListener('touchstart',e=>{sx=e.touches[0].clientX;sy=e.touches[0].clientY;},{passive:true});
    body.addEventListener('touchend',e=>{if(sx==null)return;const dx=e.changedTouches[0].clientX-sx,dy=e.changedTouches[0].clientY-sy;sx=null;if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)*1.5){if(dx<0&&x.i<info.length-1)go(x.i+1);else if(dx>0&&x.i>=0)go(x.i-1);}},{passive:true});
  }
}
function muBanner(){const M=muDati(),last=M.test[M.test.length-1];return '<a class="card gx-mub" href="#/allenamento/calendario" data-mu="1"><span style="color:var(--ico)">'+ico('target',22)+'</span><span class="tx"><b>Obiettivo muscle-up</b><span>'+(last?'Ultimo test: '+last.mu+' di '+M.obiettivi.mu+' muscle-up · '+last.traz+' trazioni':'Registra il primo test per vedere i progressi')+'</span></span><span class="go">›</span></a>';}

/* ---------- 🗑 eliminare un allenamento ---------- */
const gymHasData=l=>!!(l&&(l.inizio||l.fine||(l.riscaldamento&&l.riscaldamento.voci&&l.riscaldamento.voci.some(Boolean))||Object.values(l.esercizi||{}).some(v=>v.note||setsOf(v).some(x=>x.ok||x.kg!==''||x.rip!==''))));
function gymElimina(w,gi,dopo){
  const id=logId(w,gi),iso=gymDate(w,gi),h=HABITS.find(x=>x.id==='allenamento'),old=DB.get('allenamenti',id),wasDone=habitDone(iso,h);
  if(!confirm('Eliminare l’allenamento di '+fmtLong(iso).toLowerCase()+'? Si cancellano serie, kg, note e durata e si toglie la spunta “fatto”.'))return;
  if(old)DB.del('allenamenti',id);if(wasDone)setHabit(iso,'allenamento',false);
  if(REST&&gymSel&&gymSel.w===w&&gymSel.gi===gi)stopRest();if(WUG&&WUG.id===id)WUG=null;
  toast('Allenamento eliminato',()=>{if(old)DB.put('allenamenti',id,old);if(wasDone)setHabit(iso,'allenamento',true);(dopo||vAllenamento)();});
  (dopo||vAllenamento)();
}

/* ---------- 🔥 riscaldamento di 5 minuti, guidato ---------- */
let WUG=null,wuRaf=null; // {id,k,end,left,paused}
function wuHtml(sess,log,id){
  const W=WU[wuTipo(sess.titolo)],wr=log.riscaldamento||{voci:[]},tot=W.v.reduce((a,v)=>a+v[2],0),n=wr.voci.filter(Boolean).length;
  const righe=W.v.map((v,k)=>{const ok=!!wr.voci[k];
    if(!v[0]){const av=avvicinamento(sess,gymDate(gymSel.w,gymSel.gi),log);return '<div class="gx-wi'+(ok?' ok':'')+'"><span class="ic">'+ico('dumbbell',22)+'</span><div class="tx"><b>Serie di avvicinamento · '+esc(av?av.st.length+' serie':v[1])+'</b><span>'+(av?esc('Prima di '+av.nome+' ('+kgTxt(av.kg)+' kg): ')+av.st.map(([k,n])=>'<strong style="color:var(--ink)">'+kgTxt(k)+' kg</strong> × '+n).join(' · '):esc(W.av))+'</span></div><button type="button" class="gx-ck" data-wk="'+k+'" aria-pressed="'+ok+'" aria-label="Fatto">'+ico('check',18,3)+'</button></div>';}
    const e=WEX[v[0]];return '<div class="gx-wi'+(ok?' ok':'')+'"><a class="gx-th" href="#/esercizio/wu:'+v[0]+'" aria-label="Esecuzione: '+esc(e[0])+'">'+OM.svg(SCN[v[0]],MACT[v[0]],OM.seqOf(SCN[v[0]])[0].d+OM.seqOf(SCN[v[0]])[1].d-.01)+'</a>'+
      '<div class="tx"><b>'+esc(e[0])+'</b><span>'+esc(v[1])+' · <a href="#/esercizio/wu:'+v[0]+'">Esecuzione</a></span></div><button type="button" class="gx-ck" data-wk="'+k+'" aria-pressed="'+ok+'" aria-label="Fatto">'+ico('check',18,3)+'</button></div>';}).join('');
  const fsWu=GXFS&&GXFS.id===id&&GXFS.x===-1;
  return '<details class="card gx-wu"'+(WUG&&WUG.id===id&&!fsWu?' open':'')+'><summary><span style="color:var(--ico)">'+ico('flame',22)+'</span><span class="tx"><b>Riscaldamento · '+Math.round(tot/60)+' min</b><span>'+esc(W.t)+(n&&!wr.fatto?' · '+n+' di '+W.v.length:'')+'</span></span>'+(wr.fatto?'<span class="pill ok">fatto</span>':'')+'</summary>'+
    (fsWu?'':'<div id="gx-wg"></div>')+righe+
    (WUG&&WUG.id===id?'':'<button type="button" class="btn full" id="gx-wustart" style="margin-top:12px">'+(wr.fatto?'Rifai il riscaldamento guidato':'Avvia il riscaldamento guidato')+'</button>')+'</details>';
}
function wuBind(sess,log,id,salva){
  const W=WU[wuTipo(sess.titolo)];log.riscaldamento=log.riscaldamento||{voci:[]};const wr=log.riscaldamento;
  const segna=(k,v)=>{wr.voci[k]=v;wr.fatto=W.v.every((_,i)=>wr.voci[i]);salva();};
  app.querySelectorAll('[data-wk]').forEach(b=>b.onclick=()=>{const k=+b.dataset.wk;segna(k,!wr.voci[k]);vAllenamento();});
  const st=$('#gx-wustart');if(st)st.onclick=()=>{unlockAudio();WUG={id,k:0,end:Date.now()+W.v[0][2]*1000,left:W.v[0][2],paused:false};if(wr.fatto){wr.voci=[];wr.fatto=false;salva();}vAllenamento();};
  if(!WUG||WUG.id!==id)return;
  const box=$('#gx-wg');if(!box)return;
  const avanti=fatto=>{if(fatto)wr.voci[WUG.k]=true;WUG.k++;
    if(WUG.k>=W.v.length){wr.fatto=W.v.every((_,i)=>wr.voci[i]);salva();WUG=null;gxBeep(3);toast('Riscaldamento finito: si parte!');vAllenamento();return;}
    salva();const sec=W.v[WUG.k][2];WUG.end=Date.now()+sec*1000;WUG.left=sec;WUG.paused=false;vAllenamento();};
  const v=W.v[WUG.k],e=v[0]?WEX[v[0]]:null,S=v[0]?SCN[v[0]]:null;
  box.innerHTML='<div class="gx-wg">'+(S?'<div class="gx-stage"><div id="gx-wfig"></div><div class="gx-ph" id="gx-wph"></div></div>':'')+
    '<div class="in"><div class="r1"><div class="tx"><span>'+(WUG.k+1)+' di '+W.v.length+'</span><b>'+esc(e?e[0]:'Serie di avvicinamento')+'</b><span>'+esc(v[1])+'</span></div><div class="cd" id="gx-wcd">'+mmss(WUG.left)+'</div></div>'+
    '<div class="how">'+esc(e?e[2]:W.av)+'</div><div class="m"><i id="gx-wm"></i></div>'+
    '<div class="bt"><button type="button" class="btn sec" id="gx-wp">'+(WUG.paused?'Riprendi':'Pausa')+'</button><button type="button" class="btn" id="gx-wn">Avanti ›</button><button type="button" class="btn sec" id="gx-wx" aria-label="Esci dal riscaldamento guidato" style="flex:none;width:48px">'+ico('x',20)+'</button></div></div></div>';
  $('#gx-wp').onclick=()=>{if(WUG.paused){WUG.end=Date.now()+WUG.left*1000;WUG.paused=false;}else{WUG.left=Math.max(0,(WUG.end-Date.now())/1000);WUG.paused=true;}vAllenamento();};
  $('#gx-wn').onclick=()=>avanti(true);
  $('#gx-wx').onclick=()=>{WUG=null;vAllenamento();};
  const fig=$('#gx-wfig'),vb=S?OM.vb(S,1.6):'',tab=v[0]?MACT[v[0]]:{},cd=$('#gx-wcd'),mt=$('#gx-wm'),tot=v[2];let last='';
  cancelAnimationFrame(wuRaf);
  const loop=ts=>{if(!document.body.contains(cd)){wuRaf=null;return;}
    const left=WUG.paused?WUG.left:Math.max(0,(WUG.end-Date.now())/1000);cd.textContent=mmss(Math.ceil(left));mt.style.width=(100*(1-left/tot))+'%';
    if(fig&&!WUG.paused){const st=OM.at(S,ts/1000);fig.innerHTML='<svg viewBox="'+vb+'" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">'+OM.figure(S,st.P,OM.actAt(tab,st.lv,st.m))+'</svg>';if(st.lab!==last){last=st.lab;$('#gx-wph').textContent=st.lab;}}
    if(!WUG.paused&&left<=0){gxBeep(2);try{navigator.vibrate&&navigator.vibrate(150);}catch(e){}avanti(true);return;}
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
  toast((swap?'Scambiato con '+titoloSess(sessione(o.w,o.gi)):'Spostato')+': '+fmtShort(to),()=>{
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
    cells+='<button type="button" data-d="'+iso+'" class="'+[I.st,iso===t?'t':'',iso===gymCalSel?'sel':'',iso>t?'fut':''].filter(Boolean).join(' ')+'" aria-label="'+esc(fmtLong(iso))+'">'+d+'<i>'+(I.sess?(I.done?'✓':I.skip?'–':'D'+(I.gi+1)):I.done?'✓':'')+'</i></button>';}
  /* giorno scelto */
  const iso=gymCalSel,I=gymInfo(iso),L=I.log;let det='<div class="ghd">'+esc(fmtLong(iso))+'</div><div class="card">';
  det+='<b style="font:700 17px Sora,Inter,sans-serif">'+(I.sess?esc(I.sess.titolo):I.imp?esc(L.sessione||'Allenamento'):'Giorno di riposo')+'</b>'+(I.imp?'<div class="small muted">Importato da '+esc(L.importato)+': per ogni esercizio c’è la serie migliore</div>':'')+(I.sess?'<div class="small muted">Settimana '+(I.w+1)+' · fase '+esc(PIANO.settimane[I.w].fase)+'</div>':'');
  det+='<div style="margin-top:8px">'+(I.done?'<span class="pill ok" style="margin:0">Fatto</span>':I.skip?'<span class="pill" style="margin:0;background:var(--page);color:var(--muted)">Saltato · non conta negli obiettivi</span>':I.st==='part'?'<span class="pill wait" style="margin:0">Iniziato, non segnato come fatto</span>':I.sess?(iso<t?'<span class="pill" style="margin:0;background:#3a1d1a;color:var(--red)">Non fatto</span>':'<span class="pill" style="margin:0">Da fare</span>'):'')+'</div>';
  if(L){const es=Object.entries(L.esercizi||{}).map(([n,v])=>[n,setsOf(v).filter(x=>x.ok)]).filter(([,ss])=>ss.length);
    const vol=L.volume||es.reduce((a,[,ss])=>a+volume(ss),0),dur=L.inizio&&L.fine?mmss((new Date(L.fine)-new Date(L.inizio))/1000):'';
    det+='<div class="small muted" style="margin-top:8px">'+[I.ok+' serie fatte',vol?Math.round(vol).toLocaleString('it-IT')+' kg di volume':'',dur?'durata '+dur:'',L.riscaldamento&&L.riscaldamento.fatto?'riscaldamento fatto':''].filter(Boolean).join(' · ')+'</div>';
    if(es.length)det+='<div class="lst" style="margin-top:6px">'+es.map(([n,ss])=>'<div class="it"><div class="tx"><b style="font-weight:600">'+esc(n)+'</b><div class="small muted">'+(I.imp&&L.esercizi[n].nserie?L.esercizi[n].nserie+' serie · migliore ':'')+esc(ss.map(x=>(x.kg!==''?x.kg+' kg':'')+(x.rip!==''?' × '+x.rip:'')).join(' · '))+'</div></div></div>').join('')+'</div>';}
  if(I.sess){const ws=addDays(weekStart(GSET().inizio),I.w*7),std=gymDateStd(I.w,I.gi),moved=std!==iso;
    det+=(moved?'<div class="small muted" style="margin-top:6px">Spostato da '+esc(fmtLong(std).toLowerCase())+'</div>':'');
    if(gymMoveOpen){det+='<div class="gx-mvp"><b>In che giorno la fai?</b><div class="small muted">Settimana '+(I.w+1)+'. Se scegli un giorno con un’altra sessione, le due si scambiano.</div><div class="gx-mvd">'+
      [0,1,2,3,4,5,6].map(k=>{const d=addDays(ws,k),o=gymSessOf(d),occ=o.gi>=0&&sessione(o.w,o.gi);
        return '<button type="button" data-mv="'+d+'" class="'+(d===iso?'cur':'')+(d===std&&d!==iso?' std':'')+'"'+(d===iso?' disabled':'')+' aria-label="'+esc(fmtLong(d))+'"><span>'+gNome(d)+'</span><b>'+dateOf(d).getDate()+'</b><i>'+(occ?'D'+(o.gi+1):'')+'</i></button>';}).join('')+
      '</div>'+(moved?'<button type="button" class="btn sec full" data-mv="'+std+'" style="margin-top:10px">Torna al giorno previsto ('+esc(fmtShort(std))+')</button>':'')+
      '<button type="button" class="btn sec full" id="gc-mvx" style="margin-top:8px">Annulla</button></div>';}
  }
  det+='<div class="gx-acts">'+(I.sess?'<button type="button" class="btn" id="gc-open">Apri la sessione</button>'+(gymMoveOpen?'':'<button type="button" class="btn sec" id="gc-mv">Sposta in un altro giorno</button>'):'')+
    (I.imp?'<button type="button" class="btn danger" id="gc-deli">Elimina questo allenamento importato</button>':'<button type="button" class="btn sec" id="gc-tog">'+(I.done?'Segna come da fare':'Segna come fatto')+'</button>'+(I.done?'':'<button type="button" class="btn sec" id="gc-skip">'+(I.skip?'Annulla “saltato”':'Salta (non conta negli obiettivi)')+'</button>'))+
    (I.sess&&(gymHasData(L)||I.done)?'<button type="button" class="btn danger" id="gc-del">Elimina questo allenamento</button>':'')+'</div></div>';
  const dw=['L','M','M','G','V','S','D'].map(x=>'<span class="dw">'+x+'</span>').join('');
  app.innerHTML=bar('Storico e progressi','allenamento')+settimanaCard(gymCalSel)+
    '<div class="card"><div class="calh"><button type="button" id="gc-p" aria-label="Mese precedente">‹</button><b>'+esc(first.toLocaleDateString('it-IT',{month:'long',year:'numeric'}))+'</b><button type="button" id="gc-n" aria-label="Mese successivo">›</button></div>'+
    '<div class="gx-cal">'+dw+cells+'</div>'+
    '<div class="gx-lg"><span><i style="background:var(--ok);border-color:var(--ok)"></i>fatto</span><span><i style="background:var(--sun2);border-color:transparent"></i>iniziato</span><span><i style="border-color:var(--sea2)"></i>da fare</span><span><i style="border-color:#5a2a25"></i>non fatto</span><span><i style="border-style:dashed"></i>saltato</span></div>'+
    '<div class="small muted" style="margin-top:8px">Questo mese: '+fatti+' allenament'+(fatti===1?'o':'i')+' fatt'+(fatti===1?'o':'i')+(prog?' su '+prog+' in programma fino a oggi':'')+'.</div></div>'+det+muCard();
  const mv=d=>{const dt=new Date(y,m-1+d,1);gymCalM=dt.getFullYear()+'-'+pad(dt.getMonth()+1);vGymCal();};
  $('#gc-p').onclick=()=>mv(-1);$('#gc-n').onclick=()=>mv(1);
  app.querySelectorAll('.gx-cal button[data-d]').forEach(b=>b.onclick=()=>{gymCalSel=b.dataset.d;gymMoveOpen=false;vGymCal();});
  const mo=$('#gc-mv');if(mo)mo.onclick=()=>{gymMoveOpen=true;vGymCal();};
  const mx=$('#gc-mvx');if(mx)mx.onclick=()=>{gymMoveOpen=false;vGymCal();};
  app.querySelectorAll('[data-mv]').forEach(b=>b.onclick=()=>gymSposta(I.w,I.gi,b.dataset.mv));
  const op=$('#gc-open');if(op)op.onclick=()=>{gymSel={w:I.w,gi:I.gi};location.hash='#/allenamento';};
  const di=$('#gc-deli');if(di)di.onclick=()=>{if(!confirm('Eliminare l’allenamento importato del '+fmtShort(iso)+'?'))return;const old=L;DB.del('allenamenti',I.id);toast('Eliminato',()=>{DB.put('allenamenti',I.id,old);vGymCal();});vGymCal();};
  const sk=$('#gc-skip');if(sk)sk.onclick=()=>{setSkip(iso,'allenamento',!I.skip);toast(I.skip?'Non più saltato':'Allenamento saltato',()=>{setSkip(iso,'allenamento',I.skip);vGymCal();});vGymCal();};
  const tg=$('#gc-tog');if(tg)tg.onclick=()=>{setHabit(iso,'allenamento',!I.done);if(!I.done&&I.skip)setSkip(iso,'allenamento',false);
    if(I.done&&L&&L.fine&&I.id&&!I.imp){const c=Object.assign({},L);delete c.fine;DB.put('allenamenti',I.id,c);}
    if(!I.done&&L&&!L.fine&&I.id)DB.put('allenamenti',I.id,Object.assign({},L,{fine:new Date().toISOString()}));
    toast(I.done?'Segnato come da fare':'Segnato come fatto');vGymCal();};
  const dl=$('#gc-del');if(dl)dl.onclick=()=>gymElimina(I.w,I.gi,vGymCal);
  muBind();if(gymScrollMu){gymScrollMu=false;const mu=$('#gx-mu');if(mu)setTimeout(()=>mu.scrollIntoView({block:'start'}),30);}
}

/* ---------- ▶ Esecuzione: omino animato, muscoli, scheda tecnica e storico ---------- */
let gxRaf=null;
/* ---------- 🎯 obiettivo muscle-up ---------- */
let gymScrollMu=false;
const muDati=()=>{const d=DB.get('impostazioni','allenamento-mu')||{};return {obiettivi:Object.assign({traz:15,dip:20,mu:5},d.obiettivi||{}),test:(d.test||[]).slice().sort((a,b)=>a.data.localeCompare(b.data))};};
function muCard(){
  const M=muDati(),last=M.test[M.test.length-1]||{},K=[['traz','Trazioni di fila'],['dip','Dip alla sbarra di fila'],['mu','Muscle-up di fila']];
  return '<div class="ghd" id="gx-mu">Obiettivo muscle-up</div><div class="card">'+
    K.map(([k,l])=>{const v=last[k]||0,o=M.obiettivi[k]||1;return '<div class="gx-mug"><div class="hrow" style="border:0;padding:4px 0"><b>'+l+'</b><span class="small"><b>'+v+'</b> / '+o+'</span></div><div class="meter blue"><i style="width:'+Math.min(100,100*v/o)+'%"></i></div></div>';}).join('')+
    '<div class="small muted" style="margin-top:8px">'+(M.test.length?'Ultimo test: '+esc(fmtShort(last.data))+' · '+M.test.length+(M.test.length===1?' test':' test')+' in tutto':'Fai un test ogni 3–4 settimane, a riposo: il massimo di ripetizioni pulite di fila.')+'</div>'+
    (M.test.length?'<div id="gx-mu-ch" style="margin-top:10px"></div>':'')+
    '<details class="more" style="margin-top:6px"><summary>Registra un test</summary>'+
      '<div class="gx-mu-in">'+K.map(([k,l])=>'<label class="f">'+l+'</label><div class="gx-stp"><button type="button" data-mt="'+k+'" data-d="-1">−</button><b id="gx-mt-'+k+'">'+(last[k]||0)+'</b><button type="button" data-mt="'+k+'" data-d="1">+</button></div>').join('')+
      '<label class="f">Data</label><input class="t" type="date" id="gx-mt-data" value="'+TODAY()+'"></div>'+
      '<button type="button" class="btn full" id="gx-mt-save" style="margin-top:12px">Salva il test</button></details>'+
    '<details class="more"><summary>Cambia gli obiettivi</summary>'+K.map(([k,l])=>'<label class="f">'+l+'</label><input class="t" inputmode="numeric" data-mo="'+k+'" value="'+M.obiettivi[k]+'" style="width:96px">').join('')+
      '<button type="button" class="btn sec full" id="gx-mo-save" style="margin-top:12px">Salva gli obiettivi</button></details></div>';
}
function muBind(){
  const M=muDati();
  const ch=$('#gx-mu-ch');if(ch){const P=M.test.map(t=>({data:t.data,traz:t.traz||0,dip:t.dip||0,mu:t.mu||0}));
    let k='mu';const L={mu:'Muscle-up',traz:'Trazioni',dip:'Dip'};
    const draw=()=>{ch.innerHTML='<div class="gx-seg">'+Object.keys(L).map(x=>'<button type="button" aria-selected="'+(x===k)+'" data-mk="'+x+'">'+L[x]+'</button>').join('')+'</div>'+graficoSVG(P.map(p=>Object.assign({},p,{rip:p[k]})),'rip');
      ch.querySelectorAll('[data-mk]').forEach(b=>b.onclick=()=>{k=b.dataset.mk;draw();});};draw();}
  app.querySelectorAll('[data-mt]').forEach(b=>b.onclick=()=>{const el=$('#gx-mt-'+b.dataset.mt);el.textContent=Math.max(0,(+el.textContent||0)+(+b.dataset.d));});
  const sv=$('#gx-mt-save');if(sv)sv.onclick=()=>{const d=DB.get('impostazioni','allenamento-mu')||{},data=$('#gx-mt-data').value||TODAY(),t={data,traz:+$('#gx-mt-traz').textContent,dip:+$('#gx-mt-dip').textContent,mu:+$('#gx-mt-mu').textContent};
    const prima=muDati().test,best=prima.reduce((a,x)=>Math.max(a,x.mu||0),0);
    DB.put('impostazioni','allenamento-mu',Object.assign({},d,{test:(d.test||[]).filter(x=>x.data!==data).concat([t])}));
    if(t.mu>best&&prima.length)festeggia({txt:'Nuovo record di muscle-up: '+t.mu},'test');else toast('Test salvato');gymScrollMu=true;vGymCal();};
  const so=$('#gx-mo-save');if(so)so.onclick=()=>{const d=DB.get('impostazioni','allenamento-mu')||{},o={};app.querySelectorAll('[data-mo]').forEach(i=>{const v=parseInt(i.value,10);if(v>0)o[i.dataset.mo]=v;});
    DB.put('impostazioni','allenamento-mu',Object.assign({},d,{obiettivi:Object.assign({},muDati().obiettivi,o)}));toast('Obiettivi salvati');gymScrollMu=true;vGymCal();};
}
/* ---------- 📅 la settimana: sessioni fatte e muscoli allenati ---------- */
function settimanaCard(rif){
  const ws=weekStart(rif),giorni=[0,1,2,3,4,5,6].map(k=>addDays(ws,k)),hb=HABITS.find(x=>x.id==='allenamento');
  const prog=giorni.filter(d=>gymIsDay(d)),fatti=giorni.filter(d=>habitDone(d,hb)||Object.values(DB.all('allenamenti')).some(l=>l&&l.importato&&l.data===d));
  const logs=Object.values(DB.all('allenamenti')).filter(l=>l&&l.data>=ws&&l.data<=giorni[6]),m=muscoliDi(logs),tot=Math.max(prog.length,fatti.length)||4;
  const R=30,C=2*Math.PI*R,frac=Math.min(1,fatti.length/tot);
  return '<div class="card gx-week"><div class="gx-wk-top"><svg viewBox="0 0 72 72" class="gx-ring" role="img" aria-label="'+fatti.length+' di '+tot+' allenamenti"><circle cx="36" cy="36" r="'+R+'" fill="none" stroke="var(--line)" stroke-width="8"/><circle cx="36" cy="36" r="'+R+'" fill="none" stroke="var(--ok)" stroke-width="8" stroke-linecap="round" stroke-dasharray="'+(C*frac).toFixed(1)+' '+C.toFixed(1)+'" transform="rotate(-90 36 36)"/><text x="36" y="41" text-anchor="middle" font-size="16" font-weight="800" fill="var(--ink)">'+fatti.length+'/'+tot+'</text></svg>'+
    '<div class="tx"><b>Settimana dal '+esc(fmtShort(ws))+'</b><span>'+(fatti.length>=tot?'Settimana completa':'Allenamenti fatti su quelli in programma')+'</span></div></div>'+
    corpoSVG(m,10)+'<div class="gx-lg2"><span>Serie per muscolo:</span><i style="background:rgba(243,181,47,.28)"></i>poche<i style="background:rgba(243,181,47,.6)"></i>5<i style="background:rgba(243,181,47,1)"></i>10+</div>'+
    (Object.keys(m).length?muscoliLista(m,8):'<div class="small muted" style="margin-top:6px">Le serie che spunti questa settimana colorano i muscoli.</div>')+'</div>';
}

/* ---------- ▶ Esecuzione: omino, muscoli, metronomo, progressi, scheda tecnica e storico ---------- */
async function vEsercizio(){
  await loadPiano();const key=decodeURIComponent(location.hash.split('/').slice(2).join('/'));
  const wk=/^wu:/.test(key)&&WEX[key.slice(3)]?key.slice(3):null,lb=/^lib:/.test(key)&&LIBID[key.slice(4)]?LIBID[key.slice(4)]:null,sc=!wk&&!lb&&PIANO&&PIANO.schede[key];
  let nome=sc?sc.nome:wk?WEX[wk][0]:lb?lb.n:'';const usi=[];
  if(PIANO&&!wk&&!lb)PIANO.settimane.forEach(s=>s.giorni.forEach(g=>g.esercizi.forEach(e=>{if(e.scheda===key){if(!nome)nome=e.nome;if(!usi.includes(e.nome))usi.push(e.nome);}})));
  if(lb)usi.push(lb.n);
  const ak=wk||(lb?(lb.an&&scenaDi(lb.an)?lb.an:null):animOf(key,nome));
  if(!sc&&!ak&&!lb){app.innerHTML=bar('Esecuzione','allenamento')+'<div class="card empty">Esercizio non trovato.</div>';return;}
  const tab=ak?MACT[ak]||{}:lb?PATM[lb.p]||{}:{},mx=k=>{const v=tab[k];return Array.isArray(v)?Math.max(...v):v;},ks=Object.keys(tab).filter(k=>mx(k)>=.15).sort((a,b)=>mx(b)-mx(a));
  const storia=Object.values(DB.all('allenamenti')).flatMap(l=>Object.entries(l.esercizi||{}).filter(([n])=>usi.includes(n)).map(([n,v])=>({data:l.data,serie:setsOf(v).filter(x=>x.ok!==false&&(x.kg!==''||x.rip!=='')),note:v.note,imp:!!l.importato,ns:v.nserie}))).filter(x=>x.serie.length||x.note).sort((a,b)=>b.data.localeCompare(a.data));
  const tit=s=>s==="What it's for"?'A cosa serve':s.startsWith('Correct execution')?'Esecuzione corretta':s;
  const S=ak?scenaDi(ak):null,simi=wk?[]:simili(nome,lb?undefined:key);
  app.innerHTML=bar(nome,'allenamento')+
    (S?'<div class="card gx-stage"><div id="gx-fig"></div><div class="gx-ph" id="gx-ph"></div><div class="gx-ctl"><button type="button" id="gx-met">Metronomo</button><button type="button" id="gx-pp">Pausa</button><button type="button" id="gx-sl">Lento</button></div></div>':'')+
    (ks.length?'<div class="card"><div class="hrow" style="border:0;padding-top:0;flex-wrap:wrap"><b>Muscoli al lavoro</b><span class="gx-leg"><i style="background:'+OM.mcol(0)+'"></i>riposo<i style="background:'+OM.mcol(.35)+'"></i>medio<i style="background:'+OM.mcol(1)+'"></i>massimo</span></div>'+
      ks.map(k=>'<div class="gx-mrow"><span>'+MUSN[k]+(mx(k)>=.7?'<em>principale</em>':'')+'</span><span class="gx-mbar"><i id="gx-mb-'+k+'" style="width:'+Math.round(mx(k)*100)+'%;background:'+OM.mcol(mx(k))+'"></i></span><span class="gx-mv" id="gx-mv-'+k+'">'+Math.round(mx(k)*100)+'%</span></div>').join('')+
      '<div class="small muted" style="margin-top:6px">'+(S?'L’intensità cambia con la fase del movimento: è una stima di quanto lavora ogni muscolo rispetto al suo massimo in questo esercizio.':'Stima di quanto lavora ogni muscolo in questo esercizio.')+'</div></div>':'')+
    (wk?'':'<div class="ghd">Progressi</div><div class="card" id="gx-prog"></div>')+
    (wk?'<div class="ghd">A cosa serve</div><div class="card">'+esc(WEX[wk][1])+'</div><div class="ghd">Come si fa</div><div class="card">'+esc(WEX[wk][2])+'</div><div class="ghd">Punti chiave</div><div class="card"><ul style="margin:0;padding-left:18px">'+WEX[wk][3].map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div><div class="small muted" style="margin-top:4px">Fa parte del riscaldamento di 5 minuti prima dell’allenamento.</div>':'')+
    (lb?'<div class="ghd">Come si fa</div><div class="card">'+esc(lb.d)+'<div class="small muted" style="margin-top:6px">'+esc(lb.g)+' · '+esc(lb.a)+' · '+esc(SCHEMI[lb.p]||'')+'</div></div>'+(lb.k.length?'<div class="ghd">Punti chiave</div><div class="card"><ul style="margin:0;padding-left:18px">'+lb.k.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div>':''):'')+
    (sc?sc.sezioni.map(s=>'<div class="ghd">'+esc(tit(s.titolo))+'</div><div class="card" style="white-space:pre-line">'+esc(s.testo)+'</div>').join(''):'')+
    (sc&&sc.immagini?'<a class="btn sec full" href="'+esc(sc.immagini)+'" target="_blank" rel="noopener">Immagini su Google</a>':'')+
    (simi.length?'<div class="ghd">Esercizi simili</div><div class="card gx-plist">'+simi.slice(0,6).map(l=>'<a class="gx-pick" href="#/esercizio/lib:'+l.id+'">'+(l.an&&scenaDi(l.an)?'<span class="gx-th">'+OM.svg(scenaDi(l.an),MACT[l.an]||{},OM.seqOf(scenaDi(l.an))[0].d+OM.seqOf(scenaDi(l.an))[1].d-.01)+'</span>':'<span class="gx-th gx-thn">'+esc(l.g.slice(0,2))+'</span>')+'<span class="tx"><b>'+esc(l.n)+'</b><span>'+esc(l.a)+'</span></span></a>').join('')+'</div>':'')+
    (wk?'':'<div class="ghd">Storico</div><div class="card lst gx-hist">'+(storia.length?storia.map(x=>{const t=topSet(x.serie);
      return '<div class="it"><div class="tx"><b>'+fmtShort(x.data)+(t!=null?' · max '+kgTxt(t)+' kg':'')+'</b><span>'+(x.imp&&x.ns?x.ns+' serie · migliore ':'')+esc(x.serie.map(s=>(s.kg!==''?s.kg+' kg':'')+(s.rip!==''?' × '+s.rip:'')).join(' · '))+'</span>'+(x.note?'<span>'+esc(x.note)+'</span>':'')+'</div></div>';}).join(''):'<div class="empty">Ancora nessuna serie registrata.</div>')+'</div>');
  const pr=$('#gx-prog');if(pr)graficoBox(puntiEs(usi),pr);
  if(!S)return;
  let playing=true,speed=1,t0=null,tt=0,lastLab='',fr=0;
  const fig=$('#gx-fig'),box=OM.vb(S,1.15);
  const draw=t=>{const st=OM.at(S,t),act=OM.actAt(tab,st.lv,st.m);
    fig.innerHTML='<svg viewBox="'+box+'" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Animazione: '+esc(nome)+'">'+OM.figure(S,st.P,act)+'</svg>';
    if(st.lab!==lastLab){lastLab=st.lab;$('#gx-ph').textContent=st.lab;}
    if(fr++%3===0)ks.forEach(k=>{const b=document.getElementById('gx-mb-'+k);if(!b)return;const v=Math.round((act[k]||0)*100);b.style.width=Math.min(100,v)+'%';b.style.background=OM.mcol(act[k]);document.getElementById('gx-mv-'+k).textContent=Math.min(100,v)+'%';});};
  const loop=ts=>{if(!document.body.contains(fig)){gxRaf=null;return;}if(t0==null)t0=ts-tt*1000/speed;tt=(ts-t0)/1000*speed;draw(tt);gxRaf=requestAnimationFrame(loop);};
  cancelAnimationFrame(gxRaf);
  const reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduce){playing=false;$('#gx-pp').textContent='Riprendi';draw(OM.seqOf(S)[0].d+OM.seqOf(S)[1].d);}else gxRaf=requestAnimationFrame(loop);
  $('#gx-pp').onclick=e=>{playing=!playing;e.currentTarget.textContent=playing?'Pausa':'Riprendi';if(playing){t0=null;gxRaf=requestAnimationFrame(loop);}else{cancelAnimationFrame(gxRaf);gxRaf=null;}};
  $('#gx-sl').onclick=e=>{speed=speed===1?.5:1;t0=null;e.currentTarget.classList.toggle('on',speed!==1);};
  $('#gx-met').onclick=()=>{let note='';if(PIANO&&!wk&&!lb)PIANO.settimane.some(s=>s.giorni.some(g=>g.esercizi.some(e=>{if(e.scheda===key){note=e.note||'';return true;}return false;})));apriMetro(nome,ak,note);};
}
