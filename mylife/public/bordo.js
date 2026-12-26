/* MyLife · a bordo: modalità «A bordo» e logbook (raccolta navigazioni). */
'use strict';
/* requisiti di mare RYA per l'esame Yachtmaster Offshore (rya.org.uk); i limiti fini vanno verificati con la RYA */
const RYA={giorni:50,skipper:5,miglia:2500,passaggi:5,lungo:60,notturni:2,daSkipper:2};
const NAV_COL='#5CC0E6';
const navOggi=()=>aBordo(TODAY());
function navConti(){
  const da=(+TODAY().slice(0,4)-10)+TODAY().slice(4),l=Object.entries(DB.all('navigazioni')).filter(([,n])=>n.inizio).sort((a,b)=>b[1].inizio.localeCompare(a[1].inizio)),v=l.map(x=>x[1]).filter(n=>n.inizio>=da);
  const giorni=new Set(),gsk=new Set(),mare=new Set();
  v.forEach(n=>{for(let k=n.inizio,i=0;k<=(n.fine||n.inizio)&&i<200;k=addDays(k,1),i++){giorni.add(k);if(n.ruolo==='skipper')gsk.add(k);if(n.marea)mare.add(k);}});
  const pas=v.filter(n=>(+n.miglia||0)>RYA.lungo&&n.passaggio!==false);
  return {l,giorni:giorni.size,skipper:gsk.size,marea:mare.size,miglia:v.reduce((s,n)=>s+(+n.miglia||0),0),ore:v.reduce((s,n)=>s+(+n.ore||0),0),notte:v.reduce((s,n)=>s+(+n.notte||0),0),passaggi:pas.length,notturni:pas.filter(n=>+n.notte>0).length,daSkipper:pas.filter(n=>n.ruolo==='skipper').length};
}
function logbookHtml(){
  const c=navConti(),req=(n,v,m)=>'<div class="r bassa" style="flex-wrap:wrap"><span class="t"><b>'+n+'</b></span><span class="v">'+nIt(v,0)+' di '+nIt(m,0)+'</span><span class="meter" style="width:100%;margin:0 0 4px"><i style="width:'+Math.min(100,v*100/m)+'%'+(v>=m?';background:var(--ok)':'')+'"></i></span></div>';
  return '<div class="stats"><div class="stat"><b>'+nIt(c.miglia,0)+'</b><span>miglia</span></div><div class="stat"><b>'+c.giorni+'</b><span>giorni in mare</span></div><div class="stat"><b>'+nIt(c.notte,0)+'</b><span>ore di notte</span></div></div>'+
    '<div class="lab">Verso lo Yachtmaster Offshore</div><div class="g">'+req('Giorni in mare',c.giorni,RYA.giorni)+req('Giorni da skipper',c.skipper,RYA.skipper)+req('Miglia',c.miglia,RYA.miglia)+req('Passaggi oltre 60 miglia',c.passaggi,RYA.passaggi)+req('Di cui notturni',c.notturni,RYA.notturni)+req('Di cui da skipper',c.daSkipper,RYA.daSkipper)+'</div>'+
    '<p class="hint">Conta gli ultimi 10 anni. '+(c.giorni?'In acque di marea: '+c.marea+' giorni su '+c.giorni+', ne serve almeno metà. ':'')+'Prima dell\'esame verifica i requisiti con la RYA.</p>'+
    '<div class="lab">Navigazioni</div>'+(c.l.length?'<div class="g">'+c.l.map(([id,n])=>riga({ic:gi('sailboat',NAV_COL),t:esc([n.da,n.a].filter(Boolean).join(' – ')||n.barca||'Navigazione'),s:esc([dataLunga(n.inizio),n.barca,n.ruolo==='skipper'?'skipper':''].filter(Boolean).join(' · ')),v:nIt(+n.miglia||0,0)+' miglia',attr:'data-nav="'+id+'"'})).join('')+'</div>':vuoto('Aggiungi la prima navigazione con +. Puoi inserire anche quelle passate.'));
}
function legaLogbook(){$('#l_nav').onclick=()=>navSheet();app.querySelectorAll('[data-nav]').forEach(b=>b.onclick=()=>navSheet(b.dataset.nav));}
function navSheet(id){
  const ult=navConti().l[0],n=id?DB.get('navigazioni',id):{inizio:TODAY(),fine:TODAY(),barca:ult?ult[1].barca:'',ruolo:ult?ult[1].ruolo:'equipaggio',marea:false};
  foglio('Navigazione',f=>{const c=(k,t,tp,ph)=>'<div><label class="f" for="n_'+k+'">'+t+'</label><input class="t" id="n_'+k+'" type="'+tp+'"'+(tp==='number'?' inputmode="decimal" step="any" min="0"':'')+' value="'+esc(n[k])+'" placeholder="'+(ph||'')+'"></div>';
    f.el.innerHTML='<div class="man"></div><div class="shh"><h2>'+(id?'Navigazione':'Nuova navigazione')+'</h2>'+chiudiX+'</div>'+c('barca','Barca','text','Nome e modello')+'<div class="two">'+c('da','Da','text','Olbia')+c('a','A','text','Bonifacio')+'</div><div class="two">'+c('inizio','Partenza','date')+c('fine','Arrivo','date')+'</div><div class="two">'+c('miglia','Miglia','number')+c('ore','Ore','number')+'</div>'+c('notte','Ore di notte','number')+
      '<div class="lab">Ruolo</div><div class="seg" style="margin:0">'+[['skipper','Skipper'],['equipaggio','Equipaggio']].map(([k,t])=>'<button type="button" data-ru="'+k+'" class="'+(n.ruolo===k?'on':'')+'">'+t+'</button>').join('')+'</div>'+
      '<div class="g" style="margin-top:14px"><label class="r">'+gi('waves',NAV_COL)+'<span class="t"><b>Acque di marea</b></span><input type="checkbox" class="tg" id="n_marea"'+(n.marea?' checked':'')+'></label></div>'+c('nota','Nota','text','Vento, manovre, equipaggio')+
      '<button type="button" class="btn full" data-ok style="margin-top:18px">'+(id?'Salva':'Aggiungi')+'</button>'+(id?'<button type="button" class="testo" data-via style="color:var(--red)">Elimina</button>':'');
    let ru=n.ruolo;f.qq('[data-ru]').forEach(b=>b.onclick=()=>{ru=b.dataset.ru;f.qq('[data-ru]').forEach(x=>x.classList.toggle('on',x===b));});
    f.q('[data-ok]').onclick=()=>{const v=k=>f.q('#n_'+k).value.trim(),i=v('inizio'),e=v('fine')||i;if(!i||(!+v('miglia')&&!v('da'))){toast('Servono la data e le miglia o la tratta');return;}if(e<i){toast('L\'arrivo è prima della partenza');return;}
      DB.put('navigazioni',id||uid(),{barca:v('barca'),da:v('da'),a:v('a'),inizio:i,fine:e,miglia:+v('miglia')||0,ore:+v('ore')||0,notte:+v('notte')||0,ruolo:ru,marea:f.q('#n_marea').checked,nota:v('nota')});f.chiudi();render(true);};
    const d=f.q('[data-via]');if(d)d.onclick=()=>{DB.del('navigazioni',id);f.chiudi();render(true);toast('Navigazione eliminata',()=>{DB.put('navigazioni',id,n);render(true);});};});
}
/* ---- modalità a bordo: obiettivi diversi finché sei in barca (campo «dove» dell'obiettivo) ---- */
function bordoCambia(v){
  const t=TODAY(),p=((DB.get('impostazioni','bordo')||{}).periodi||[]).map(x=>Object.assign({},x));
  if(v){const u=p[p.length-1];if(u&&(u.a===t||u.a===addDays(t,-1)))delete u.a;else p.push({da:t});}
  else p.forEach(x=>{if(!x.a)x.a=x.da===t?null:addDays(t,-1);});
  DB.put('impostazioni','bordo',{periodi:p.filter(x=>x.a!==null)});
}
function bordoSheet(){
  foglio('Modalità a bordo',f=>{const on=navOggi(),l=OB().filter(g=>!g.archiviato&&!(g.fine&&g.fine<TODAY()));
    f.el.innerHTML='<div class="shtop" style="'+tinta(NAV_COL)+'"><div class="man"></div><div class="shh"><div><h2>A bordo</h2><p>'+(on?'Attiva: valgono gli obiettivi di bordo':'Quando ti imbarchi, cambia gli obiettivi con un tocco')+'</p></div>'+chiudiX+'</div><div style="height:20px"></div></div>'+
      '<button type="button" class="btn full'+(on?' sec':'')+'" data-on>'+(on?'Sono sbarcato':'Sono a bordo')+'</button><div class="lab">Cosa resta in barca</div><div class="g">'+l.map(g=>'<label class="r">'+icoOb(g)+'<span class="t"><b>'+esc(g.n)+'</b>'+(g.dove==='bordo'?'<small>Solo a bordo</small>':'')+'</span><input type="checkbox" class="tg" data-ob="'+esc(g.id)+'"'+(g.dove==='terra'?'':' checked')+'></label>').join('')+'</div>'+
      '<p class="hint">Quelli spenti tornano quando sbarchi e intanto non rompono la serie. Per un obiettivo solo di bordo, crealo e scegli «A bordo» in «Dove vale».</p>';
    f.q('[data-on]').onclick=()=>{bordoCambia(!on);f.chiudi();render(true);toast(on?'Bentornato a terra':'Buon vento');};
    f.qq('[data-ob]').forEach(i=>i.onchange=()=>{const g=obDi(i.dataset.ob);if(i.checked)delete g.dove;else g.dove='terra';obSalva(g);render(true);});});
}
