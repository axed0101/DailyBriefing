/* MyLife · Chiedi: comandi e domande a parole. La frase la capisce l'assistente sul sito (src/chiedi.js, Workers AI);
   le azioni le esegue qui comandi.js, sui dati del telefono, così si possono annullare. Senza rete resta un riconoscimento semplice. */
'use strict';
/* l'archivio del telefono come lo vuole comandi.js */
function archivioQui(){
  const prima=new Map(),ricorda=(c,id)=>{const k=c+'/'+id;if(!prima.has(k)){const v=DB.get(c,id);prima.set(k,v===undefined?null:JSON.parse(JSON.stringify(v)));}};
  const A={oggi:TODAY(),ora:adessoHM(),prima,get:(c,id)=>c==='giorni'?Object.assign({},DB.get(c,id),{capitoli:capsOf(id)}):DB.get(c,id),all:c=>DB.all(c),
    put(c,id,v){ricorda(c,id);DB.put(c,id,v);if(c==='obiettivi')applyObiettivi();},del(c,id){ricorda(c,id);DB.del(c,id);},
    patch(iso,p){ricorda('giorni',iso);DB.put('giorni',iso,applicaPatch(dayDoc(iso),p));},fumo(iso,k,v){ricorda('fumo',iso);DB.voce('fumo',iso,k,v);},
    sessione(iso){if(!PIANO)return null;const g=gymSessOf(iso);if(!(g.gi>=0))return null;const s=sessione(g.w,g.gi);return s?{k:logId(g.w,g.gi),n:titoloSess(s)}:null;},giornata:iso=>giornataDi(iso),
    annulla:()=>annullaChiedi()};
  return A;
}
let ultimaChiedi=null;
function annullaChiedi(){
  if(!ultimaChiedi)return false;const m=ultimaChiedi;ultimaChiedi=null;
  m.forEach((v,k)=>{const i=k.indexOf('/'),c=k.slice(0,i),id=k.slice(i+1);
    if(c==='fumo'){const a=(DB.get(c,id)||{}),p=v||{s:{}};Object.keys(a.s||{}).forEach(x=>{if(!(p.s||{})[x])DB.voce(c,id,'s:'+x,null);});Object.entries(p.s||{}).forEach(([x,o])=>{if(!(a.s||{})[x])DB.voce(c,id,'s:'+x,o);});if(a.libero!==p.libero)DB.voce(c,id,'libero',p.libero===undefined?null:p.libero);}
    else if(c==='giorni')DB.put(c,id,v||{});else if(v===null)DB.del(c,id);else DB.put(c,id,v);});
  return true;
}
/* → {azioni, risposta}. Le frasi comuni le capisce il telefono, subito; le altre l'assistente sul sito */
async function capisciFrase(testo,storia){
  const qui=COMANDI.semplice(archivioQui(),testo);if(qui)return qui;
  let perche='guasto';
  if(!navigator.onLine)perche='rete';
  else try{
    const c=new AbortController(),t=setTimeout(()=>c.abort(),20000);
    const r=await fetch('/api/chiedi',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({testo,storia,contesto:COMANDI.contesto(archivioQui())}),signal:c.signal});clearTimeout(t);
    if(r.ok)return await r.json();perche=((await r.json().catch(()=>null))||{}).perche||'guasto';
  }catch(e){if(e.name!=='AbortError')perche='rete';}
  return {azioni:[],risposta:COMANDI.scusa(perche)};
}
const ESEMPI=['Cosa mi manca oggi?','Ieri ho letto 20 pagine e studiato un\'ora','Quanto ho fumato questa settimana?','Domani alle 10 ricordami di chiamare il cantiere','Oggi daily esclusiva con i belgi, 50 euro di mancia','Come sto andando?'];
let dialogo=[];
function chiediSheet(){
  let pensa=false;
  const f=foglio('Chiedi',f=>{
    f.el.innerHTML='<div class="man"></div><div class="shh"><div><h2>Chiedi</h2><p class="muted">Dillo come lo diresti a voce</p></div>'+chiudiX+'</div>'+
      '<div class="dial" role="log" aria-live="polite">'+dialogo.map((m,i)=>'<p class="'+(m.io?'d_':'r_')+'">'+esc(m.t).replace(/\n/g,'<br>')+(m.annulla&&i===dialogo.length-1&&ultimaChiedi?'<button type="button" data-ann>Annulla</button>':'')+'</p>').join('')+(pensa?'<p class="r_ pensa" aria-label="Sto pensando"><i></i><i></i><i></i></p>':'')+'</div>'+
      '<form class="chf"><input class="t" id="ch_i" autocomplete="off" enterkeyhint="send" placeholder="Scrivi o detta" aria-label="Scrivi a MyLife"><button type="submit" class="ib pri" aria-label="Invia">'+ico('send',19)+'</button></form>'+
      (dialogo.length?'':'<div class="esem">'+ESEMPI.map(e=>'<button type="button">'+esc(e)+'</button>').join('')+'</div><p class="hint">Le frasi e un riassunto dei tuoi dati passano da Cloudflare, dove sta già il tuo archivio.</p>');
    f.q('.chf').onsubmit=e=>{e.preventDefault();manda(f.q('#ch_i').value);};
    f.qq('.esem button').forEach(b=>b.onclick=()=>manda(b.textContent));
    const an=f.q('[data-ann]');if(an)an.onclick=()=>{if(annullaChiedi()){dialogo.push({t:'Annullato.'});render(true);}f.ridisegna();giu();};});
  const giu=()=>{const d=f.q('.dial');d.scrollTop=d.scrollHeight;};
  const manda=async x=>{x=x.trim().slice(0,500);if(!x||pensa)return;const storia=dialogo.slice(-8).map(m=>[m.io?'io':'lei',m.t]);dialogo.push({io:true,t:x});pensa=true;f.ridisegna();giu();
    const r=await capisciFrase(x,storia);pensa=false;
    {
      const A=archivioQui(),e=COMANDI.esegui(A,r.azioni||[]);if(A.prima.size)ultimaChiedi=A.prima;
      if(e.vai){f.chiudi();if(e.testo)dialogo.push({t:e.testo});if(e.vai.startsWith('timer:')){const g=obDi(e.vai.slice(6));if(g){pomoInizia(g.id);location.hash=rottaTimer(g);}}else if(e.vai[0]==='/')location.href=e.vai;else location.hash=e.vai;return;}
      dialogo.push({t:e.testo||r.risposta||'Non ho capito, prova a dirlo in un altro modo.',annulla:A.prima.size>0});
      if(A.prima.size){render(true);if(APP)flushNow().then(()=>nativoApp({tipo:'avvisi',aggiorna:true})).catch(()=>{});}
    }
    dialogo=dialogo.slice(-30);if(!document.contains(f.el))return;f.ridisegna();giu();f.q('#ch_i').focus();};
  setTimeout(()=>{const i=f.q('#ch_i');if(i)i.focus();giu();},260);
}
