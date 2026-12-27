/* MyLife · Fumo: quante sigarette al giorno, limite, giorni liberi, settimana e archivio.
   Ogni aggiunta o tolta è una voce singola (DB.voce → /api/fumo), così non si scontra con il «+» del widget. */
'use strict';
const FUMO_COL='#8FA3B5';
const fumoImp=()=>DB.get('impostazioni','fumo')||{};
const fumoG=iso=>DB.get('fumo',iso);
const fumoN=iso=>REGOLE.FUMO.quante(fumoG(iso));
const fumoLim=iso=>REGOLE.FUMO.limite(fumoImp(),iso);
const fumoLibero=iso=>REGOLE.FUMO.libero(fumoImp(),fumoG(iso),iso);
const sig=n=>n===1?'1 sigaretta':n+' sigarette';
function fumoPiu(iso,ora){const id=uid();DB.voce('fumo',iso,'s:'+id,ora||adessoHM());return id;}
/* il primo giorno segnato: da lì in poi un giorno vuoto vale zero, prima non si sa */
const fumoDal=()=>Object.keys(DB.all('fumo')).filter(k=>fumoN(k)).sort()[0]||null;
/* stato di un giorno rispetto al limite: ok | quasi | oltre | libero */
const fumoCome=iso=>{const n=fumoN(iso),l=fumoLim(iso);return fumoLibero(iso)?'libero':n>l?'oltre':iso===TODAY()&&n>=l*.8?'quasi':'ok';};
const FUMO_TINTE={ok:'var(--ok)',quasi:'var(--scad)',oltre:'var(--red)',libero:'var(--sec)'};
const daQuanto=hm=>{const [h,m]=hm.split(':').map(Number),d=new Date(),x=d.getHours()*60+d.getMinutes()-h*60-m;return x<1?'adesso':minTxt(x)+' fa';};

let fumoSett=0,fumoTutti=false;
function vFumo(){
  const t=TODAY(),n=fumoN(t),lim=fumoLim(t),lib=fumoLibero(t),come=fumoCome(t),orari=REGOLE.FUMO.orari(fumoG(t)),ult=orari[orari.length-1],dal=fumoDal();
  const resta=lib?'Oggi senza limite':n<lim?'Ne restano '+(lim-n):n===lim?'Sei al limite':sig(n-lim)+' oltre il limite';
  /* settimana */
  const ws=addDays(weekStart(t),fumoSett*7),gg=[0,1,2,3,4,5,6].map(i=>addDays(ws,i)),veri=gg.filter(k=>k<=t&&dal&&k>=dal),tot=veri.reduce((s,k)=>s+fumoN(k),0);
  const prima=gg.map(k=>addDays(k,-7)).filter(k=>dal&&k>=dal),media=l=>l.length?l.reduce((s,k)=>s+fumoN(k),0)/l.length:null,mm=media(veri),mp=media(prima);
  const contati=veri.filter(k=>!fumoLibero(k)&&(k<t||fumoN(k)>fumoLim(k))),dentro=contati.filter(k=>fumoN(k)<=fumoLim(k)).length;
  const alto=Math.max(1,...veri.map(fumoN),...gg.map(fumoLim)),h=v=>Math.round(v/alto*96),dec=x=>x.toLocaleString('it-IT',{maximumFractionDigits:1});
  const barre=gg.map(k=>{const v=veri.includes(k)?fumoN(k):null;return '<button type="button" data-fg="'+k+'"'+(k>t?' disabled':'')+' aria-label="'+esc(fmtLong(k))+(v===null?'':', '+sig(v))+'"><b>'+(v===null?'':v)+'</b><span class="fb"><i style="height:'+(v===null?0:Math.max(v?4:2,h(v)))+'px;background:'+FUMO_TINTE[fumoCome(k)]+'"></i>'+(k<=t&&fumoLibero(k)?'':'<s style="bottom:'+h(fumoLim(k))+'px"></s>')+'</span><em'+(k===t?' class="on"':'')+'>'+INIZ[dow(k)]+'</em></button>';}).join('');
  const diff=mm!==null&&mp!==null?Math.round((mm-mp)*10)/10:null;
  /* archivio: dal giorno prima di oggi all'indietro */
  const arch=[];if(dal)for(let k=addDays(t,-1);k>=dal&&arch.length<(fumoTutti?3650:7);k=addDays(k,-1))arch.push(k);
  const altri=dal&&addDays(t,-8)>=dal;
  app.innerHTML=bar('Fumo','altro').replace(/<\/div>$/,'<button type="button" class="ib" id="fu_imp" aria-label="Limite e giorni liberi">'+ico('settings-2',21)+'</button></div>')+
    '<section class="hero" style="'+tinta(come==='oltre'?'#FF8F6B':FUMO_COL)+'"><div class="su">'+ico('cigarette',18)+'<span>Oggi</span></div>'+
      '<div class="ce"><span><h2 class="funo">'+n+(lib?'':'<small> di '+lim+'</small>')+'</h2><p>'+resta+(ult?' · ultima '+daQuanto(ult):'')+'</p></span></div>'+
      (lib?'':'<div class="meter" style="height:9px;margin:-4px 0 16px"><i style="width:'+Math.min(100,lim?n*100/lim:n?100:0)+'%;background:'+FUMO_TINTE[come]+'"></i></div>')+
      '<button type="button" class="btn" id="fu_piu">'+ico('plus',20,2.4)+'Aggiungi sigaretta</button>'+(n?'<button type="button" class="testo" id="fu_meno" style="color:inherit;opacity:.85">Togli l\'ultima</button>':'')+'</section>'+
    '<div class="g" style="margin-top:14px"><label class="r">'+gi('skip-forward')+'<span class="t"><b>Oggi senza limite</b><small>Le sigarette si contano, il limite no</small></span><input type="checkbox" class="tg" id="fu_lib"'+(lib?' checked':'')+'></label>'+
      (n?riga({ic:gi('clock'),t:'Orari di oggi',s:esc(orari.slice(-5).join(' · ')),attr:'data-fg="'+t+'"'}):'')+'</div>'+
    '<div class="lab">Settimana</div><div class="card"><div class="periodo" style="margin:0 0 14px"><button type="button" class="ib" id="fu_i" aria-label="Settimana precedente"'+(!dal||ws<=dal?' disabled':'')+'>'+ico('chevron-left',19)+'</button><span>'+intervallo(ws,addDays(ws,6))+'</span><button type="button" class="ib" id="fu_a" aria-label="Settimana successiva"'+(fumoSett>=0?' disabled':'')+'>'+ico('chevron-right',19)+'</button></div>'+
      '<div class="fubar">'+barre+'</div>'+
      '<div class="stats" style="margin-top:16px"><div class="stat"><b>'+tot+'</b><span>in totale</span></div><div class="stat"><b>'+(mm===null?'–':dec(mm))+'</b><span>al giorno</span></div><div class="stat"><b>'+(contati.length?dentro+' su '+contati.length:'–')+'</b><span>entro il limite</span></div></div>'+
      (diff!==null?'<p class="hint" style="text-align:center">'+(diff===0?'Come la settimana prima':dec(Math.abs(diff))+' al giorno in '+(diff<0?'meno':'più')+' della settimana prima')+'</p>':'')+'</div>'+
    fumoCapire()+
    '<div class="lab">Archivio</div>'+(arch.length?'<div class="g">'+arch.map(k=>{const c=fumoCome(k);return riga({t:esc(maiusc(fmtShort(k))),s:c==='libero'?'Senza limite':'Limite '+fumoLim(k),v:'<span style="font-weight:700;color:'+(c==='libero'?'var(--ink)':c==='oltre'?'var(--red)':'var(--ok)')+'">'+fumoN(k)+'</span>',attr:'data-fg="'+k+'"',cls:'bassa'});}).join('')+'</div>'+(altri?'<button type="button" class="testo" id="fu_tutti">'+(fumoTutti?'Mostra meno':'Mostra tutto')+'</button>':''):vuoto('Da domani qui trovi i giorni passati.'));
  const on=(s,f)=>{const e=$(s);if(e)e.onclick=f;};
  on('#fu_piu',()=>{const id=fumoPiu(t);render(true);const m=fumoN(t);toast(fumoLibero(t)?sig(m)+' oggi':m+' di '+fumoLim(t),()=>{DB.voce('fumo',t,'s:'+id,null);render(true);});});
  on('#fu_meno',()=>{const l=REGOLE.FUMO.voci(fumoG(t)).pop();if(!l)return;DB.voce('fumo',t,'s:'+l[0],null);render(true);toast('Tolta quella delle '+l[1],()=>{DB.voce('fumo',t,'s:'+l[0],l[1]);render(true);});});
  $('#fu_lib').onchange=e=>{fumoSegnaLibero(t,e.target.checked);render(true);};
  on('#fu_i',()=>{fumoSett--;render(true);});on('#fu_a',()=>{fumoSett++;render(true);});on('#fu_tutti',()=>{fumoTutti=!fumoTutti;render(true);});on('#fu_imp',fumoOpzioni);
  app.querySelectorAll('[data-fg]').forEach(b=>b.onclick=()=>fumoGiorno(b.dataset.fg));
}
/* quando fumi di più e quanto spendi: ultimi 30 giorni, senza oggi */
function fumoCapire(){
  const t=TODAY(),dal=fumoDal(),gg=[];for(let i=1;i<=30;i++){const k=addDays(t,-i);if(dal&&k>=dal)gg.push(k);}
  if(gg.length<3)return '';
  const f=[0,0,0,0,0,0,0,0];gg.forEach(k=>REGOLE.FUMO.orari(fumoG(k)).forEach(o=>{f[Math.floor(+o.slice(0,2)/3)]++;}));
  const tot=f.reduce((a,b)=>a+b,0),mx=Math.max(...f),i=f.indexOf(mx),pr=fumoImp().prezzo,g=tot/gg.length;if(!tot)return '';
  return '<div class="lab">Ultimi '+gg.length+' giorni</div><div class="card"><b>Fumi di più tra le '+i*3+' e le '+(i*3+3)+'</b><div class="muted small" style="margin:2px 0 12px">'+Math.round(mx*100/tot)+'% delle sigarette</div><div class="fasce" role="img" aria-label="'+f.map((n,j)=>'dalle '+j*3+' alle '+(j*3+3)+': '+n).join(', ')+'">'+f.map((n,j)=>'<div><b>'+(n||'')+'</b><i style="height:'+Math.max(2,Math.round(n/mx*58))+'px'+(j===i?';background:var(--scad)':'')+'"></i><em>'+j*3+'</em></div>').join('')+'</div>'+
    (pr?'<div class="hrow" style="margin-top:14px"><span class="muted">Spesi</span><b>'+eur2(tot*pr/20)+'</b></div><div class="hrow"><span class="muted">In un anno, a questo ritmo</span><b>'+eur(g*365*pr/20)+'</b></div>':'')+'</div>';
}
const eur2=n=>n.toLocaleString('it-IT',{style:'currency',currency:'EUR'});
/* se la scelta coincide con l'abitudine della settimana non serve ricordarla */
function fumoSegnaLibero(iso,v){DB.voce('fumo',iso,'libero',v===REGOLE.FUMO.libero(fumoImp(),null,iso)?null:v);}

/* un giorno: orari, correzioni, senza limite */
function fumoGiorno(iso){
  foglio('Sigarette del giorno',f=>{const l=REGOLE.FUMO.voci(fumoG(iso)),t=TODAY(),lib=fumoLibero(iso);
    f.el.innerHTML='<div class="man"></div><div class="shh"><div><h2>'+(iso===t?'Oggi':esc(maiusc(fmtShort(iso))))+'</h2><p class="muted">'+sig(l.length)+', '+(lib?'senza limite':'limite '+fumoLim(iso))+'</p></div>'+chiudiX+'</div>'+
      '<div class="g" style="margin-top:16px">'+l.map(([id,o])=>'<div class="r bassa">'+gi('cigarette')+'<span class="t"><b>'+esc(o)+'</b></span><button type="button" class="sp" data-via="'+esc(id)+'" aria-label="Togli quella delle '+esc(o)+'">'+ico('x',18)+'</button></div>').join('')+
        '<div class="r bassa">'+gi('plus')+'<span class="t"><b style="font-weight:500">Aggiungi alle</b></span><input type="time" class="ora" id="fu_o" value="'+(iso===t?adessoHM():'12:00')+'" aria-label="Orario"><button type="button" class="btnp" id="fu_ok">Aggiungi</button></div></div>'+
      '<div class="g" style="margin-top:12px"><label class="r">'+gi('skip-forward')+'<span class="t"><b>Senza limite</b></span><input type="checkbox" class="tg" id="fu_l2"'+(lib?' checked':'')+'></label></div>';
    const poi=()=>{f.ridisegna();render(true);};
    f.qq('[data-via]').forEach(b=>b.onclick=()=>{DB.voce('fumo',iso,'s:'+b.dataset.via,null);poi();});
    f.q('#fu_ok').onclick=()=>{const o=f.q('#fu_o').value;if(!o)return;fumoPiu(iso,o);poi();};
    f.q('#fu_l2').onchange=e=>{fumoSegnaLibero(iso,e.target.checked);poi();};});
}
/* limite e giorni della settimana senza limite: valgono da oggi, i giorni passati tengono i loro */
function fumoSalva(v){
  const t=TODAY(),imp=fumoImp(),ieri=addDays(t,-1),x=Object.assign({limite:fumoLim(t),liberi:[]},imp),dal=fumoDal();
  if(dal&&dal<t&&('limite' in v||'liberi' in v||'calo' in v)&&!(x.prima||[]).some(p=>p.fino===ieri))x.prima=(x.prima||[]).concat({fino:ieri,limite:x.limite,liberi:x.liberi,calo:imp.calo});
  DB.put('impostazioni','fumo',Object.assign(x,v));
}
function fumoOpzioni(){
  foglio('Limite',f=>{const t=TODAY(),imp=fumoImp(),lim=fumoLim(t),liberi=imp.liberi||[];
    const calo=imp.calo,salva=v=>{fumoSalva(v);f.ridisegna();render(true);};
    f.el.innerHTML='<div class="shtop" style="'+tinta(FUMO_COL)+'"><div class="man"></div><div class="shh"><div><h2>Limite al giorno</h2><p>'+(calo?'Scende di 1 ogni '+calo.ogni+' giorni, fino a '+calo.fino:'Vale da oggi in poi')+'</p></div>'+chiudiX+'</div><div class="pas"><button type="button" class="ib" data-d="-1" aria-label="Meno">'+ico('minus',24)+'</button><div><input type="number" inputmode="numeric" min="0" max="99" value="'+lim+'" aria-label="Limite"><br>sigarette</div><button type="button" class="ib pri" data-d="1" aria-label="Più">'+ico('plus',24,2.4)+'</button></div></div>'+
      '<div class="lab">Giorni senza limite</div><div class="g"><div class="r unariga">'+gi('calendar-days')+'<span class="t" style="flex:1 0 auto"><b>Ogni settimana</b></span></div><div class="r" style="justify-content:center"><span class="gg" style="gap:9px">'+LUNDOM.map(d=>'<button type="button" data-gio="'+d+'" class="'+(liberi.includes(d)?'on':'')+'" aria-pressed="'+liberi.includes(d)+'" aria-label="'+GNOMI[d]+'">'+INIZ[d]+'</button>').join('')+'</span></div></div>'+
      '<div class="lab">Ridurre piano piano</div><div class="g"><label class="r">'+gi('trending-down','#4CC58C')+'<span class="t"><b>Abbassa il limite da solo</b><small>Una in meno ogni tanti giorni</small></span><input type="checkbox" class="tg" id="fu_ca"'+(calo?' checked':'')+'></label>'+(calo?'<div class="r">'+gi('calendar-days')+'<span class="t"><b>Ogni</b></span><input class="num2" type="number" inputmode="numeric" min="1" max="90" id="fu_og" value="'+calo.ogni+'" aria-label="Ogni quanti giorni"><span class="v">giorni</span></div><div class="r">'+gi('flag')+'<span class="t"><b>Fino a</b></span><input class="num2" type="number" inputmode="numeric" min="0" max="99" id="fu_fi" value="'+calo.fino+'" aria-label="Fino a quante"><span class="v">al giorno</span></div>':'')+'</div>'+
      '<div class="lab">Spesa</div><div class="g"><div class="r">'+gi('euro')+'<span class="t"><b>Un pacchetto costa</b><small>Da 20 sigarette</small></span><input class="num2" type="number" inputmode="decimal" step="any" min="0" id="fu_pr" value="'+(imp.prezzo||'')+'" placeholder="–" aria-label="Prezzo del pacchetto"><span class="v">€</span></div></div>'+
      '<p class="hint">Per un giorno solo usa «Oggi senza limite», o tocca il giorno nella settimana.</p>';
    const metti=n=>{const l=Math.max(0,Math.min(99,Math.round(n)||0));salva({limite:l,calo:calo?{dal:t,da:l,ogni:calo.ogni,fino:Math.min(calo.fino,l)}:undefined});};
    f.q('#fu_ca').onchange=e=>salva(e.target.checked?{calo:{dal:t,da:lim,ogni:7,fino:0}}:{limite:lim,calo:undefined});
    const cn=(s,k,a,b)=>{const i=f.q(s);if(i)i.onchange=()=>salva({calo:{dal:t,da:lim,ogni:calo.ogni,fino:calo.fino,[k]:Math.max(a,Math.min(b,Math.round(+i.value)||a))}});};cn('#fu_og','ogni',1,90);cn('#fu_fi','fino',0,99);
    f.q('#fu_pr').onchange=e=>salva({prezzo:+e.target.value||null});
    f.qq('[data-d]').forEach(b=>b.onclick=()=>metti(lim+(+b.dataset.d)));
    const i=f.q('.pas input');i.onfocus=()=>i.select();i.onchange=()=>metti(+i.value);i.onkeydown=e=>{if(e.key==='Enter')i.blur();};
    f.qq('[data-gio]').forEach(b=>b.onclick=()=>{const d=+b.dataset.gio;salva({liberi:liberi.includes(d)?liberi.filter(x=>x!==d):liberi.concat(d)});});});
}

/* ---- Altro: il resto dell'app ---- */
function vAltro(){
  const t=TODAY(),sc=Object.values(DB.all('scadenze')).filter(s=>!s.fatto).sort((a,b)=>a.data.localeCompare(b.data))[0],n=fumoN(t),di=Object.keys(DB.all('diario')).length,tr=Object.keys(DB.all('traguardi')).length;
  app.innerHTML=testata('Altro')+
    '<div class="g">'+riga({ic:gi('briefcase',SABBIA),t:'Lavoro',s:sc?esc(sc.titolo)+' · '+traQuanto(sc.data).toLowerCase():'Partita IVA e logbook',href:'#/lavoro'})+
      riga({ic:gi('cigarette',FUMO_COL),t:'Fumo',s:n||fumoDal()?'Oggi '+n+(fumoLibero(t)?', senza limite':' di '+fumoLim(t)):'Conta le sigarette e tieni un limite',href:'#/fumo'})+riga({ic:gi('anchor',NAV_COL),t:'A bordo',s:navOggi()?'Attiva: valgono gli obiettivi di bordo':'Obiettivi diversi quando sei in barca',attr:'id="al_b"'})+'</div>'+
    '<div class="g" style="margin-top:14px">'+riga({ic:gi('notebook-text','#F28DB2'),t:'Diario',s:di?di+(di===1?' giorno scritto':' giorni scritti'):'',href:'#/progressi/diario'})+riga({ic:gi('flag','#FF8F6B'),t:'Traguardi',s:tr?tr+' in corso':'',href:'#/progressi/traguardi'})+riga({ic:gi('clipboard-check','#4CC58C'),t:'Revisione settimanale',href:'#/progressi/revisione'})+'</div>'+
    '<div class="g" style="margin-top:14px">'+riga({ic:gi('sparkles','#F3B52F'),t:'Chiedi',s:'Comandi e domande a parole',attr:'id="al_c"'})+riga({ic:gi('target'),t:'Obiettivi',href:'#/elenco'})+riga({ic:gi('settings'),t:'Impostazioni',href:'#/impostazioni'})+'</div>';
  $('#al_b').onclick=bordoSheet;$('#al_c').onclick=()=>chiediSheet();
}
