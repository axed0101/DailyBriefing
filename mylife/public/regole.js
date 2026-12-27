/* MyLife · regole degli obiettivi, le stesse per l'app, il server e i widget.
   File senza dipendenze: nel browser crea REGOLE, nel Worker si importa.

   Un obiettivo è un documento della raccolta "obiettivi":
     n nome · ic icona · col colore · e emoji (vecchi obiettivi senza icona)
     tipo 'spunta' | 'quantita' | 'timer' · obj quanto al giorno · u unità · passo
     giorni [0 = domenica … 6 = sabato] · prima [{fino, giorni}] i giorni validi in passato
     ora 'HH:MM' · promemoria ['HH:MM', …] · salta si può saltare · sezione 'studio' | ''
     dal, fine, archiviato date 'AAAA-MM-GG' · ordine
     dove 'terra' | 'bordo' (manca = sempre) · primaDove [{fino, dove}] com'era prima · legame 'briefing' | 'allenamento' | 'lettura' | 'diario': a che parte dell'app è collegato
   Quello che si fa sta in giorni/<data>: abitudini, misure, saltati, capitoli. */
var REGOLE=(function(){
  var INIZIO='2026-12-21'; /* MyLife conta da qui */
  var CAPITOLI=['rifl','english','news','nautica','curiosita'];
  var COLORI=['#F3B52F','#5CC0E6','#FF8F6B','#B7A2FF','#F28DB2','#5CD0C0','#9CCB6B'];
  var ORARI={briefing:'08:00',yachtmaster:'10:00',allenamento:'18:00',lettura:'21:00',diario:'21:30'};
  var TUTTI=[0,1,2,3,4,5,6],FERIALI=[1,2,3,4,5];
  var BASE=[
    {id:'briefing',n:'Briefing',ic:'newspaper',col:COLORI[0],e:'📰',tipo:'spunta',giorni:TUTTI,salta:false,legame:'briefing'},
    {id:'yachtmaster',n:'Yachtmaster',ic:'compass',col:COLORI[1],e:'⛵',tipo:'timer',obj:90,u:'min',passo:15,giorni:FERIALI,salta:true,sezione:'studio'},
    {id:'allenamento',n:'Allenamento',ic:'dumbbell',col:COLORI[2],e:'🏋️',tipo:'spunta',giorni:[1,2,4,5],salta:true,legame:'allenamento'},
    {id:'lettura',n:'Lettura',ic:'book-open',col:COLORI[3],e:'📖',tipo:'quantita',obj:50,u:'pagine',passo:1,giorni:FERIALI,salta:true,sezione:'studio',legame:'lettura'},
    {id:'diario',n:'Diario',ic:'notebook-pen',col:COLORI[4],e:'📓',tipo:'spunta',giorni:TUTTI,salta:false,legame:'diario'}];
  var EMOJI={'🎥':'video','🧘':'flower','💧':'droplets','🚶':'footprints','🏃':'footprints','🎸':'guitar','🎹':'music','🧹':'house','💊':'pill','🥗':'apple','😴':'moon','📵':'smartphone','🗣️':'languages','✍️':'pencil','💻':'laptop'};

  /* gli obiettivi com'erano prima: impostazioni/obiettivi e impostazioni/promemoria */
  function daVecchie(ob,pm){
    ob=ob||{};pm=pm||{};var orari=Object.assign({},ORARI,pm.orari||{}),spenti=pm.spenti||{};
    var conOra=function(g){g.ora=orari[g.id]||'09:00';g.promemoria=spenti[g.id]?[]:[g.ora];g.dal=INIZIO;return g;};
    var l=BASE.map(function(b){var v=ob[b.id]||{},g=Object.assign({},b);g.giorni=(v.giorni||b.giorni).slice();if(b.obj&&v.obj)g.obj=v.obj;return conOra(g);});
    (ob.custom||[]).filter(function(c){return c&&c.id;}).forEach(function(c,i){
      l.push(conOra({id:c.id,n:c.n,ic:EMOJI[c.e]||'star',col:COLORI[(5+i)%COLORI.length],e:c.e||'✅',tipo:'spunta',giorni:(c.giorni||[]).slice(),salta:true}));});
    l.forEach(function(g,i){g.ordine=i;});
    return l;
  }
  function dow(iso){return new Date(iso+'T00:00:00Z').getUTCDay();}
  function giorniAl(g,iso){var p=(g.prima||[]).filter(function(x){return iso<=x.fino;}).sort(function(a,b){return a.fino<b.fino?-1:1;})[0];return (p||g).giorni||[];}
  /* dove valeva quel giorno: come per i giorni della settimana, un cambio non tocca il passato */
  function doveAl(g,iso){var p=(g.primaDove||[]).filter(function(x){return iso<=x.fino;}).sort(function(a,b){return a.fino<b.fino?-1:1;})[0];return p?p.dove:g.dove;}
  /* previsto quel giorno? palestra: true/false se il programma decide, undefined se non è iniziato */
  function previsto(g,iso,palestra,bordo){
    var dv=doveAl(g,iso);if(dv&&dv!==(bordo?'bordo':'terra'))return false;
    if(iso<INIZIO||iso<(g.dal||INIZIO)||(g.fine&&iso>g.fine)||(g.archiviato&&iso>=g.archiviato))return false;
    var gg=giorniAl(g,iso);
    if(g.legame==='allenamento'&&palestra!==undefined)return !!palestra&&gg.length>0;
    return gg.indexOf(dow(iso))>=0;
  }
  /* a bordo quel giorno? imp = impostazioni/bordo {periodi:[{da,a}]}, a manca = ancora a bordo */
  function aBordo(imp,iso){return ((imp&&imp.periodi)||[]).some(function(p){return iso>=p.da&&(!p.a||iso<=p.a);});}
  function valore(g,d){return g.obj?((d&&d.misure||{})[g.id]||0):0;}
  /* quanto ne è stato fatto, da 0 a 1 */
  function frazione(g,d,diario){
    d=d||{};
    if(g.legame==='briefing')return CAPITOLI.filter(function(k){return (d.capitoli||{})[k];}).length/CAPITOLI.length;
    if((d.abitudini||{})[g.id]||(g.legame==='diario'&&diario))return 1;
    return g.obj?Math.min(1,valore(g,d)/g.obj):0;
  }
  function saltato(g,d){return !!((d&&d.saltati||{})[g.id]);}
  /* la giornata: ctx = {giorno, diario, palestra} */
  function giornata(lista,iso,ctx){
    ctx=ctx||{};var d=ctx.giorno||{};
    var voci=lista.filter(function(g){return previsto(g,iso,ctx.palestra,ctx.bordo);}).map(function(g){
      var f=frazione(g,d,ctx.diario);return {id:g.id,g:g,fraz:f,fatto:f>=1,saltato:saltato(g,d)&&f<1,val:valore(g,d)};});
    voci.sort(function(a,b){return (a.g.ora||'99').localeCompare(b.g.ora||'99')||(a.g.ordine||0)-(b.g.ordine||0);});
    var c=voci.filter(function(v){return !v.saltato;}),fatti=c.filter(function(v){return v.fatto;}).length;
    var somma=c.reduce(function(s,v){return s+v.fraz;},0),piena=c.length>0&&fatti===c.length;
    return {voci:voci,fatti:fatti,totale:c.length,piena:piena,pct:!c.length?0:piena?100:Math.min(99,Math.round(somma*100/c.length))};
  }
  /* giorni completi di fila fino a oggi. Un giorno senza niente in programma non aggiunge e non rompe;
     una volta al mese un giorno storto non rompe (jolly): non aggiunge, ma la serie continua */
  function serieDi(conta,oggi){
    var n=0,jolly=[],attesa=[],usati={},meno=function(d){return new Date(Date.parse(d+'T00:00:00Z')-864e5).toISOString().slice(0,10);};
    if(conta(oggi).piena)n++;
    for(var d=meno(oggi);d>=INIZIO&&n<3650;d=meno(d)){
      var x=conta(d);if(!x.totale)continue;
      if(x.piena){n++;jolly=jolly.concat(attesa);attesa=[];continue;}
      var m=d.slice(0,7);if(usati[m])break;usati[m]=1;attesa.push(d);
    }
    return {n:n,jolly:jolly};
  }
  function serie(conta,oggi){return serieDi(conta,oggi).n;}
  /* ---- fumo: giorno = {s:{id:'HH:MM'}, libero?}, imp = impostazioni/fumo {limite, liberi:[giorni], prima:[{fino,limite,liberi}]} ---- */
  function fumoAl(imp,iso){imp=imp||{};return (imp.prima||[]).filter(function(x){return iso<=x.fino;}).sort(function(a,b){return a.fino<b.fino?-1:1;})[0]||imp;}
  var FUMO={
    LIMITE:10,
    voci:function(g){return Object.entries((g&&g.s)||{}).sort(function(a,b){return a[1]<b[1]?-1:a[1]>b[1]?1:0;});},
    orari:function(g){return FUMO.voci(g).map(function(x){return x[1];});},
    quante:function(g){return Object.keys((g&&g.s)||{}).length;},
    /* calo {dal, da, ogni, fino}: il limite scende di 1 ogni tot giorni, da un numero fino a un altro */
    limite:function(imp,iso){var x=fumoAl(imp,iso),l=x.limite==null?FUMO.LIMITE:x.limite,c=x.calo;
      if(c&&iso>=c.dal)l=Math.max(Math.min(c.fino,c.da),c.da-Math.floor(Math.round((Date.parse(iso)-Date.parse(c.dal))/864e5)/c.ogni));return l;},
    /* senza limite quel giorno: la scelta del giorno vince sull'abitudine della settimana */
    libero:function(imp,g,iso){return g&&g.libero!=null?!!g.libero:(fumoAl(imp,iso).liberi||[]).indexOf(dow(iso))>=0;}
  };
  return {FUMO:FUMO,serie:serie,serieDi:serieDi,aBordo:aBordo,INIZIO:INIZIO,CAPITOLI:CAPITOLI,COLORI:COLORI,BASE:BASE,daVecchie:daVecchie,giorniAl:giorniAl,previsto:previsto,valore:valore,frazione:frazione,saltato:saltato,giornata:giornata};
})();
if(typeof module==='object'&&module.exports)module.exports=REGOLE;
