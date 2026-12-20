'use strict';
/* =========================================================================
   MyLife · sezione Allenamento (programma di GymApp).
   File separato da index.html, così la sezione si può modificare a parte.
   Usa le funzioni comuni definite in index.html (DB, HABITS, bar, goalRow,
   toast, esc, date…) e deve essere caricato PRIMA dello script principale.
   Espone: vAllenamento, vEsercizio, loadPiano, gymSessOf, sessione,
   titoloSess, PIANO, gymSel.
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
let gymSel=null,gymT=null;
async function vAllenamento(){
  if(!PIANO){app.innerHTML=bar('Allenamento')+'<div class="card empty">Carico il programma…</div>';await loadPiano();if(lastView!=='allenamento')return;
    if(!PIANO){app.innerHTML=bar('Allenamento')+'<div class="card empty">Non riesco a caricare il programma. Riprova con la rete.</div>';return;}}
  const def=gymDefault();if(!gymSel)gymSel={w:def.w,gi:def.gi};
  const {w,gi}=gymSel,S=PIANO.settimane[w],sess=sessione(w,gi),iso=gymDate(w,gi),t=TODAY(),isToday=iso===t;
  const h=HABITS.find(x=>x.id==='allenamento'),done=habitDone(iso,h);
  const log=DB.get('allenamenti',logId(w,gi))||{esercizi:{}},prevLog=w>0?(DB.get('allenamenti',logId(w-1,gi))||{esercizi:{}}):{esercizi:{}};
  let avviso='';
  if(def.stato==='prima')avviso='Il programma inizia '+fmtLong(GSET().inizio).toLowerCase()+'. Intanto puoi guardare le sessioni.';
  else if(def.stato==='finito')avviso='Hai finito le 13 settimane del programma. Puoi ripartire cambiando la data di inizio qui sotto.';
  else if(def.stato==='riposo'&&gymSel.w===def.w&&gymSel.gi===def.gi)avviso='🧘 Oggi riposo. Ecco la prossima sessione.';
  const chips=S.giorni.map((g,i)=>{const d=gymDate(w,i),dn=habitDone(d,h);
    return '<button type="button" class="gchip'+(i===gi?' on':'')+(d===t?' today':'')+'" data-gi="'+i+'"><b>'+GYM_NOMI[i]+' '+dateOf(d).getDate()+'</b><span>'+esc(titoloSess(g))+'</span>'+(dn?'<i>✓</i>':'')+'</button>';}).join('');
  const ex=sess.esercizi.map((e,i)=>{
    const tk=targetKg(e.carico),L=log.esercizi[e.nome]||{},P=prevLog.esercizi[e.nome]||{};
    const kg=parseFloat(String(L.kg||'').replace(',','.')),pk=parseFloat(String(P.kg||'').replace(',','.'));
    const delta=!isNaN(kg)&&!isNaN(pk)?(kg-pk>0?'+':'')+(Math.round((kg-pk)*100)/100).toLocaleString('it-IT')+' kg rispetto alla settimana scorsa':(!isNaN(pk)?'Settimana scorsa: '+P.kg+' kg':'');
    return '<div class="card exc"><div class="exh"><span class="num">'+(i+1)+'</span><b>'+esc(e.nome)+'</b></div>'+
      '<div class="pills">'+(e.serie?'<span class="pill">🔁 '+esc(e.serie)+'</span>':'')+(e.rec?'<span class="pill">⏱️ '+esc(e.rec.replace("''",'″'))+'</span>':'')+(tk!=null?'<span class="pill ok">🎯 '+kgFmt(tk)+'</span>':e.carico?'<span class="pill wait">🎯 imposta il carico iniziale</span>':'')+'</div>'+
      (e.note?'<div class="small muted" style="margin-top:8px">'+esc(e.note)+'</div>':'')+
      '<div class="two" style="margin-top:4px"><div><label class="f">Kg usati</label><input class="t" inputmode="decimal" data-kg="'+esc(e.nome)+'" value="'+esc(L.kg||'')+'" placeholder="'+(tk!=null?String(tk).replace('.',','):'es. 20')+'"></div>'+
      '<div style="display:flex;align-items:flex-end">'+(e.scheda&&PIANO.schede[e.scheda]?'<a class="btn sec full" href="#/esercizio/'+encodeURIComponent(e.scheda)+'">📄 Scheda</a>':'')+'</div></div>'+
      '<div class="small" style="color:var(--sea);margin-top:4px;min-height:1em" data-delta="'+esc(e.nome)+'">'+esc(delta)+'</div>'+
      '<label class="f">Note (esecuzione, RIR, sensazioni)</label><textarea class="t" data-note="'+esc(e.nome)+'" placeholder="Scrivi qui…">'+esc(L.note||'')+'</textarea></div>';}).join('');
  const s=GSET();
  app.innerHTML=bar('Allenamento')+
    (avviso?'<div class="card small" style="border-color:#6b5520">'+avviso+'</div>':'')+
    '<div class="card"><div class="calh"><button type="button" id="wp" aria-label="Settimana precedente"'+(w===0?' disabled':'')+'>‹</button><div style="text-align:center"><b>Settimana '+S.n+' di '+PIANO.settimane.length+'</b><div class="small muted">Fase '+esc(S.fase)+' · '+fmtShort(gymDate(w,0))+'</div></div><button type="button" id="wn" aria-label="Settimana successiva"'+(w>=PIANO.settimane.length-1?' disabled':'')+'>›</button></div>'+
      '<div class="gchips">'+chips+'</div>'+
      (w!==def.w||gi!==def.gi?'<button type="button" class="btn sec full" id="goToday" style="margin-top:10px">↩︎ Torna '+(def.stato==='oggi'?'a oggi':'alla prossima sessione')+'</button>':'')+'</div>'+
    '<div class="ghd">'+esc(fmtLong(iso))+'</div><h2 style="margin:0 0 10px">'+esc(sess.titolo)+'</h2>'+
    (isToday?'<div class="card">'+goalRow({k:'hab:allenamento',e:'🏋️',n:'Allenamento fatto',s:'Lo ritrovi anche negli Obiettivi',done})+'</div>':'')+
    ex+
    '<details class="more card"><summary>⚙️ Impostazioni del programma</summary>'+
      '<label class="f">Data di inizio (settimana 1)</label><input class="t" type="date" id="g_ini" value="'+esc(s.inizio)+'">'+
      '<div class="small muted" style="margin-top:6px">Le 4 sessioni cadono di lunedì, martedì, giovedì e venerdì.</div>'+
      '<label class="f">Carichi della settimana 1 (kg)</label>'+PIANO.alzate.map(a=>'<div class="hrow" style="align-items:center"><span><b>'+esc(a.nome)+'</b><div class="small muted">+'+String(a.inc).replace('.',',')+' kg a settimana</div></span><input class="t" style="width:96px" inputmode="decimal" data-al="'+a.riga+'" value="'+esc(s.carichi[a.riga]??'')+'"></div>').join('')+
      '<div style="margin-top:12px"><button class="btn full" id="g_save" type="button">Salva</button></div>'+
      '<div class="small muted" style="margin-top:10px">'+esc(PIANO.titolo)+'. '+PIANO.note.map(esc).join(' ')+'</div></details>';
  $('#wp').onclick=()=>{if(w>0){gymSel={w:w-1,gi:Math.min(gi,PIANO.settimane[w-1].giorni.length-1)};vAllenamento();window.scrollTo(0,0);}};
  $('#wn').onclick=()=>{if(w<PIANO.settimane.length-1){gymSel={w:w+1,gi:Math.min(gi,PIANO.settimane[w+1].giorni.length-1)};vAllenamento();window.scrollTo(0,0);}};
  app.querySelectorAll('.gchip').forEach(b=>b.onclick=()=>{gymSel={w,gi:+b.dataset.gi};vAllenamento();});
  const gt=$('#goToday');if(gt)gt.onclick=()=>{gymSel=null;vAllenamento();window.scrollTo(0,0);};
  const g=app.querySelector('.goal[data-k]');if(g)g.onclick=e=>{e.preventDefault();setHabit(iso,'allenamento',!done);if(!done)toast('✓ Allenamento completato');vAllenamento();};
  const salva=()=>{const cur=DB.get('allenamenti',logId(w,gi))||{esercizi:{}},es=Object.assign({},cur.esercizi);
    app.querySelectorAll('[data-kg]').forEach(i=>{const n=i.dataset.kg,nt=app.querySelector('[data-note="'+CSS.escape(n)+'"]');const kg=i.value.trim(),note=nt?nt.value.trim():'';
      if(kg||note)es[n]={kg,note};else delete es[n];});
    DB.put('allenamenti',logId(w,gi),{settimana:w+1,sessione:sess.titolo,data:iso,esercizi:es});};
  app.querySelectorAll('[data-kg],[data-note]').forEach(i=>{i.addEventListener('input',()=>{clearTimeout(gymT);gymT=setTimeout(salva,500);
      if(i.dataset.kg!=null){const d=app.querySelector('[data-delta="'+CSS.escape(i.dataset.kg)+'"]'),P=prevLog.esercizi[i.dataset.kg]||{},kg=parseFloat(i.value.replace(',','.')),pk=parseFloat(String(P.kg||'').replace(',','.'));
        if(d)d.textContent=!isNaN(kg)&&!isNaN(pk)?(kg-pk>0?'+':'')+(Math.round((kg-pk)*100)/100).toLocaleString('it-IT')+' kg rispetto alla settimana scorsa':(!isNaN(pk)?'Settimana scorsa: '+P.kg+' kg':'');}});
    i.addEventListener('blur',()=>{clearTimeout(gymT);salva();});});
  $('#g_save').onclick=()=>{const ini=$('#g_ini').value;if(!ini){toast('Scegli la data di inizio');return;}
    const car={};app.querySelectorAll('[data-al]').forEach(i=>{const v=i.value.trim().replace(',','.');if(v!==''&&!isNaN(+v))car[i.dataset.al]=+v;});
    DB.put('impostazioni','allenamento',{inizio:ini,carichi:car});gymSel=null;toast('✓ Programma aggiornato');vAllenamento();};
}
/* scheda tecnica di un esercizio, con lo storico dei carichi */
async function vEsercizio(){
  await loadPiano();const key=decodeURIComponent(location.hash.split('/').slice(2).join('/')),sc=PIANO&&PIANO.schede[key];
  if(!sc){app.innerHTML=bar('Esercizio','allenamento')+'<div class="card empty">Scheda non trovata.</div>';return;}
  const storia=Object.values(DB.all('allenamenti')).flatMap(l=>Object.entries(l.esercizi||{}).filter(([n,v])=>v.kg&&PIANO.settimane.some(s=>s.giorni.some(g=>g.esercizi.some(e=>e.nome===n&&e.scheda===key)))).map(([n,v])=>({data:l.data,kg:v.kg,note:v.note}))).sort((a,b)=>b.data.localeCompare(a.data));
  app.innerHTML=bar(sc.nome,'allenamento')+
    sc.sezioni.map(s=>'<div class="ghd">'+esc(s.titolo==="What it's for"?'A cosa serve':s.titolo.startsWith('Correct execution')?'Esecuzione corretta':s.titolo)+'</div><div class="card" style="white-space:pre-line">'+esc(s.testo)+'</div>').join('')+
    (sc.immagini?'<a class="btn sec full" href="'+esc(sc.immagini)+'" target="_blank" rel="noopener">🔗 Immagini su Google</a>':'')+
    '<div class="ghd">Storico carichi</div><div class="card lst">'+(storia.length?storia.map(x=>'<div class="it"><div class="tx"><b>'+esc(x.kg)+' kg</b><div class="small muted">'+fmtShort(x.data)+(x.note?' · '+esc(x.note):'')+'</div></div></div>').join(''):'<div class="empty">Ancora nessun carico registrato.</div>')+'</div>';
}

