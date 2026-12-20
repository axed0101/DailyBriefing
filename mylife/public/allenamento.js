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
const GYM_NOMI=['Lun','Mar','Gio','Ven'];
const GSET=()=>Object.assign({inizio:'2026-12-21',carichi:{}},DB.get('impostazioni','allenamento')||{});
const dayDiff=(a,b)=>Math.round((dateOf(b)-dateOf(a))/864e5);
const gymDate=(w,gi)=>addDays(weekStart(GSET().inizio),w*7+GYM_OFF[gi]);
const gymWeekOf=iso=>Math.floor(dayDiff(weekStart(GSET().inizio),iso)/7);
const gymSessOf=iso=>{const gi=GYM_OFF.indexOf(dayDiff(weekStart(iso),iso));return {w:gymWeekOf(iso),gi};};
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
function prevSets(nome,iso){
  let best=null;Object.values(DB.all('allenamenti')).forEach(l=>{if(!l||!l.data||l.data>=iso)return;const L=(l.esercizi||{})[nome];
    const ss=setsOf(L).filter(x=>x.ok!==false&&(x.kg!==''||x.rip!==''));if(ss.length&&(!best||l.data>best.data))best={data:l.data,serie:ss};});
  return best;
}
const topSet=ss=>ss.reduce((b,x)=>{const k=num(x.kg);return k!=null&&(b==null||k>b)?k:b;},null);
const volume=ss=>ss.reduce((v,x)=>v+(num(x.kg)||0)*(num(x.rip)||0),0);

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
  const chips=S.giorni.map((g,i)=>{const d=gymDate(w,i),dn=habitDone(d,h);
    return '<button type="button" class="gchip'+(i===gi?' on':'')+(d===t?' today':'')+'" data-gi="'+i+'"><b>'+GYM_NOMI[i]+' '+dateOf(d).getDate()+'</b><span>'+esc(titoloSess(g))+'</span>'+(dn?'<i>✓</i>':'')+'</button>';}).join('');
  /* righe delle serie di ogni esercizio */
  const info=sess.esercizi.map(e=>{const p=parseSerie(e.serie),L=log.esercizi[e.nome]||{},prev=prevSets(e.nome,iso);
    const serie=setsOf(L).map(x=>Object.assign({kg:'',rip:'',ok:false},x));while(serie.length<p.n)serie.push({kg:'',rip:'',ok:false});
    return {e,p,L,prev,serie,tk:targetKg(e.carico),rec:recSec(e.rec)};});
  const totSets=info.reduce((a,x)=>a+x.serie.length,0),okSets=info.reduce((a,x)=>a+x.serie.filter(s=>s.ok).length,0);
  const ex=info.map((x,i)=>{const {e,p,prev,serie,tk,rec}=x,link=e.scheda&&(PIANO.schede[e.scheda]||animOf(e.scheda,e.nome))?'#/esercizio/'+encodeURIComponent(e.scheda):'';
    const sub=[esc(e.serie)+(p.lato?' per lato':''),'⏱️ '+mmss(rec)];if(tk!=null)sub.push('<em>🎯 '+kgFmt(tk)+'</em>');else if(e.carico)sub.push('🎯 carico da impostare');
    const rows=serie.map((s,j)=>{const pv=prev&&prev.serie[j],pvTxt=pv?((pv.kg!==''?pv.kg+' kg':'')+(pv.rip!==''?' × '+pv.rip:'')).trim():'—';
      const phKg=pv&&pv.kg!==''?pv.kg:(tk!=null?kgTxt(Math.round(tk*4)/4):''),phRip=pv&&pv.rip!==''?pv.rip:(p.lo?(p.lo===p.hi?String(p.lo):p.lo+'–'+p.hi):'');
      return '<div class="gx-row gx-set'+(s.ok?' ok':'')+'" data-x="'+i+'" data-j="'+j+'"><span class="gx-n">'+(j+1)+'</span>'+
        '<button type="button" class="gx-prev" data-pk="'+esc(pv?pv.kg:'')+'" data-pr="'+esc(pv?pv.rip:'')+'"'+(pv?' title="Copia i valori dell’ultima volta"':' disabled')+'>'+esc(pvTxt)+'</button>'+
        '<input class="gx-in" data-f="kg" inputmode="decimal" enterkeyhint="next" value="'+esc(s.kg)+'" placeholder="'+esc(phKg||(j>0?serie[j-1].kg:''))+'"'+(phKg?'':' data-auto')+' aria-label="Kg serie '+(j+1)+'">'+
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
  let head;
  if(log.fine)head='<div class="gx-sess"><div class="tx"><b>✓ Allenamento completato</b><div class="small muted">'+(log.inizio?'Durata '+mmss((new Date(log.fine)-new Date(log.inizio))/1000)+' · ':'')+okSets+' serie'+(vol?' · '+Math.round(vol).toLocaleString('it-IT')+' kg di volume':'')+'</div></div><button type="button" class="btn sec" id="gx-reopen">Riapri</button></div>';
  else if(log.inizio)head='<div class="gx-sess"><div class="tx"><div class="gx-clock" id="gx-clock" data-t="'+new Date(log.inizio).getTime()+'">0:00</div><div class="small muted">'+okSets+' di '+totSets+' serie fatte</div></div><button type="button" class="btn gx-go" id="gx-end">Termina</button></div>';
  else head='<button type="button" class="btn full" id="gx-start">▶ Inizia allenamento</button><div class="small muted" style="margin-top:8px">Il cronometro parte anche da solo quando spunti la prima serie.</div>';
  const s=GSET();
  app.innerHTML=bar('Allenamento')+
    (avviso?'<div class="card small" style="border-color:#6b5520">'+avviso+'</div>':'')+
    '<div class="card"><div class="calh"><button type="button" id="wp" aria-label="Settimana precedente"'+(w===0?' disabled':'')+'>‹</button><div style="text-align:center"><b>Settimana '+S.n+' di '+PIANO.settimane.length+'</b><div class="small muted">Fase '+esc(S.fase)+' · '+fmtShort(gymDate(w,0))+'</div></div><button type="button" id="wn" aria-label="Settimana successiva"'+(w>=PIANO.settimane.length-1?' disabled':'')+'>›</button></div>'+
      '<div class="gchips">'+chips+'</div>'+
      (w!==def.w||gi!==def.gi?'<button type="button" class="btn sec full" id="goToday" style="margin-top:10px">↩︎ Torna '+(def.stato==='oggi'?'a oggi':'alla prossima sessione')+'</button>':'')+'</div>'+
    '<div class="ghd">'+esc(fmtLong(iso))+'</div><h2 style="margin:0 0 10px">'+esc(sess.titolo)+'</h2>'+
    '<div class="card">'+head+'</div>'+
    (isToday?'<div class="card">'+goalRow({k:'hab:allenamento',e:'🏋️',n:'Allenamento fatto',s:'Lo ritrovi anche negli Obiettivi',done})+'</div>':'')+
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
  const g=app.querySelector('.goal[data-k]');if(g)g.onclick=e=>{e.preventDefault();setHabit(iso,'allenamento',!done);if(!done)toast('✓ Allenamento completato');vAllenamento();};
  const avvia=()=>{if(!log.inizio&&!log.fine){log.inizio=new Date().toISOString();return true;}return false;};
  const st=$('#gx-start');if(st)st.onclick=()=>{unlockAudio();avvia();salva();vAllenamento();};
  const en=$('#gx-end');if(en)en.onclick=()=>{const left=totSets-okSets;
    if(left&&!confirm('Hai ancora '+left+(left===1?' serie non spuntata':' serie non spuntate')+'. Vuoi terminare lo stesso?'))return;
    log.fine=new Date().toISOString();salva();setHabit(iso,'allenamento',true);if(REST)stopRest();toast('💪 Allenamento salvato');vAllenamento();window.scrollTo(0,0);};
  const ro=$('#gx-reopen');if(ro)ro.onclick=()=>{delete log.fine;salva();vAllenamento();};
  app.querySelectorAll('.gx-set').forEach(r=>{const i=+r.dataset.x,j=+r.dataset.j,x=info[i],sv=x.serie[j];
    r.querySelectorAll('.gx-in').forEach(inp=>inp.addEventListener('input',()=>{sv[inp.dataset.f]=inp.value.trim();salvaPresto();
      if(inp.dataset.f==='kg')app.querySelectorAll('.gx-set[data-x="'+i+'"] [data-f=kg][data-auto]').forEach(n=>{if(+n.closest('.gx-set').dataset.j>j)n.placeholder=sv.kg;});}));
    r.querySelector('.gx-prev').onclick=b=>{const bt=b.currentTarget;if(bt.dataset.pk!==''){sv.kg=bt.dataset.pk;r.querySelector('[data-f=kg]').value=sv.kg;}if(bt.dataset.pr!==''){sv.rip=bt.dataset.pr;r.querySelector('[data-f=rip]').value=sv.rip;}salvaPresto();};
    r.querySelector('.gx-ck').onclick=()=>{unlockAudio();
      if(!sv.ok){const ik=r.querySelector('[data-f=kg]'),ir=r.querySelector('[data-f=rip]');
        if(sv.kg===''&&ik.placeholder){sv.kg=ik.placeholder;ik.value=sv.kg;}
        if(sv.kg===''&&j>0&&x.serie[j-1].kg!==''){sv.kg=x.serie[j-1].kg;ik.value=sv.kg;}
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
    DB.put('impostazioni','allenamento',{inizio:ini,carichi:car});gymSel=null;toast('✓ Programma aggiornato');vAllenamento();};
  tick();
}

/* ---------- ▶ Esecuzione: omino animato, muscoli, scheda tecnica e storico ---------- */
let gxRaf=null;
async function vEsercizio(){
  await loadPiano();const key=decodeURIComponent(location.hash.split('/').slice(2).join('/')),sc=PIANO&&PIANO.schede[key];
  let nome=sc?sc.nome:'';const usi=[];
  if(PIANO)PIANO.settimane.forEach(s=>s.giorni.forEach(g=>g.esercizi.forEach(e=>{if(e.scheda===key){if(!nome)nome=e.nome;if(!usi.includes(e.nome))usi.push(e.nome);}})));
  const ak=animOf(key,nome);
  if(!sc&&!ak){app.innerHTML=bar('Esecuzione','allenamento')+'<div class="card empty">Esercizio non trovato.</div>';return;}
  const tab=ak?MACT[ak]||{}:{},mx=k=>{const v=tab[k];return Array.isArray(v)?Math.max(...v):v;},ks=Object.keys(tab).filter(k=>mx(k)>=.15).sort((a,b)=>mx(b)-mx(a));
  const storia=Object.values(DB.all('allenamenti')).flatMap(l=>Object.entries(l.esercizi||{}).filter(([n])=>usi.includes(n)).map(([n,v])=>({data:l.data,serie:setsOf(v).filter(x=>x.ok!==false&&(x.kg!==''||x.rip!=='')),note:v.note}))).filter(x=>x.serie.length||x.note).sort((a,b)=>b.data.localeCompare(a.data));
  const tit=s=>s==="What it's for"?'A cosa serve':s.startsWith('Correct execution')?'Esecuzione corretta':s;
  app.innerHTML=bar(nome,'allenamento')+
    (ak?'<div class="card gx-stage"><div id="gx-fig"></div><div class="gx-ph" id="gx-ph"></div><div class="gx-ctl"><button type="button" id="gx-pp">❚❚ Pausa</button><button type="button" id="gx-sl">Lento</button></div></div>'+
      '<div class="card"><div class="hrow" style="border:0;padding-top:0;flex-wrap:wrap"><b>Muscoli al lavoro</b><span class="gx-leg"><i style="background:'+OM.mcol(0)+'"></i>riposo<i style="background:'+OM.mcol(.35)+'"></i>medio<i style="background:'+OM.mcol(1)+'"></i>massimo</span></div>'+
      ks.map(k=>'<div class="gx-mrow"><span>'+MUSN[k]+(mx(k)>=.7?'<em>principale</em>':'')+'</span><span class="gx-mbar"><i id="gx-mb-'+k+'"></i></span><span class="gx-mv" id="gx-mv-'+k+'">0%</span></div>').join('')+
      '<div class="small muted" style="margin-top:6px">L’intensità cambia con la fase del movimento: è una stima di quanto lavora ogni muscolo rispetto al suo massimo in questo esercizio.</div></div>':'')+
    (sc?sc.sezioni.map(s=>'<div class="ghd">'+esc(tit(s.titolo))+'</div><div class="card" style="white-space:pre-line">'+esc(s.testo)+'</div>').join(''):'')+
    (sc&&sc.immagini?'<a class="btn sec full" href="'+esc(sc.immagini)+'" target="_blank" rel="noopener">🔗 Immagini su Google</a>':'')+
    '<div class="ghd">Storico</div><div class="card lst gx-hist">'+(storia.length?storia.map(x=>{const t=topSet(x.serie);
      return '<div class="it"><div class="tx"><b>'+fmtShort(x.data)+(t!=null?' · max '+kgTxt(t)+' kg':'')+'</b><span>'+esc(x.serie.map(s=>(s.kg!==''?s.kg+' kg':'')+(s.rip!==''?' × '+s.rip:'')).join(' · '))+'</span>'+(x.note?'<span>📝 '+esc(x.note)+'</span>':'')+'</div></div>';}).join(''):'<div class="empty">Ancora nessuna serie registrata.</div>')+'</div>';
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
