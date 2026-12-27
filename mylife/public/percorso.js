/* MyLife · verso lo Yachtmaster: argomenti da studiare (impostazioni/percorso) e ripasso a schede (impostazioni/schede).
   Contenuti delle schede: norme COLREG e sistema IALA regione A. Per l'esame fa sempre fede il testo ufficiale. */
'use strict';
const ARGOMENTI=[['carteggio','Carteggio e punto nave'],['bussola','Bussola, variazione e deviazione'],['maree','Altezze di marea'],['correnti','Correnti e rotta da seguire'],['pilotaggio','Pilotaggio e portolani'],['boe','Boe e segnali IALA'],['elettronica','GPS, radar, AIS e carte elettroniche'],['meteo','Meteorologia'],['colreg','Regole per evitare gli abbordi'],['luci','Luci, segnali diurni e sonori'],['sicurezza','Sicurezza e dotazioni'],['radio','Radio VHF e soccorso'],['passaggio','Pianificare un passaggio'],['manovre','Manovre in porto e ancoraggio'],['mare','Uomo a mare e cattivo tempo'],['motore','Motore e impianti'],['barca','Stabilità e assetto'],['comando','Comando e gestione dell\'equipaggio']];
const PERC=()=>Object.assign({fatti:{},min:{},esame:'',ora:''},DB.get('impostazioni','percorso'));
const percSalva=v=>DB.put('impostazioni','percorso',Object.assign(PERC(),v));
const argNome=id=>(ARGOMENTI.find(a=>a[0]===id)||[])[1];
/* i minuti di una sessione vanno anche all'argomento scelto */
function percMinuti(ob,min){const p=PERC();if(ob==='yachtmaster'&&argNome(p.ora)&&min>0)percSalva({min:Object.assign({},p.min,{[p.ora]:(p.min[p.ora]||0)+min})});}
function percRitmo(p){
  const resta=ARGOMENTI.filter(([id])=>!p.fatti[id]).length;if(!resta)return 'Hai finito tutti gli argomenti.';if(!p.esame)return 'Ne '+(resta===1?'resta uno.':'restano '+resta+'.');
  const g=Math.round((dateOf(p.esame)-dateOf(TODAY()))/864e5);if(g<0)return 'La data dell\'esame è passata.';if(g===0)return 'L\'esame è oggi.';const ogni=g/resta;
  return (g===1?'Manca un giorno':'Mancano '+g+' giorni')+': '+(ogni>=1.5?'un argomento ogni '+Math.round(ogni)+' giorni.':ogni>=.75?'un argomento al giorno.':Math.ceil(resta/g)+' argomenti al giorno.');
}
function vPercorso(){
  const p=PERC(),n=ARGOMENTI.filter(([id])=>p.fatti[id]).length;
  app.innerHTML=bar('Percorso','studio')+'<div class="gran"><div><b>'+n+' di '+ARGOMENTI.length+'</b><small>'+percRitmo(p)+'</small></div></div><div class="meter" style="margin:14px 4px 0"><i style="width:'+n*100/ARGOMENTI.length+'%'+(n===ARGOMENTI.length?';background:var(--ok)':'')+'"></i></div>'+
    '<div class="g" style="margin-top:18px"><label class="r">'+gi('flag','#FF8F6B')+'<span class="t"><b>Data dell\'esame</b></span><input type="date" class="ora" id="pe_d" value="'+esc(p.esame)+'"></label></div>'+
    '<div class="lab">Argomenti</div><div class="g">'+ARGOMENTI.map(([id,t])=>'<div class="r'+(p.fatti[id]?' fatta':'')+'"><button type="button" class="corpo" data-ora="'+id+'"><span class="t"><b>'+esc(t)+'</b>'+(p.ora===id||p.min[id]?'<small>'+[p.ora===id?'<span style="color:var(--prog)">Lo stai studiando</span>':'',p.min[id]?minTxt(p.min[id]):''].filter(Boolean).join(' · ')+'</small>':'')+'</span></button><button type="button" class="sp" data-fat="'+id+'" aria-label="'+esc(t)+(p.fatti[id]?': fatto, togli la spunta':': segna come fatto')+'">'+(p.fatti[id]?fatIco():'<span class="o"></span>')+'</button></div>').join('')+'</div>'+
    '<p class="hint">Tocca un argomento per studiarlo: i minuti del timer andranno lì. L\'elenco è una traccia, confrontalo con il programma ufficiale della RYA.</p>';
  $('#pe_d').onchange=e=>{percSalva({esame:e.target.value});render(true);};
  app.querySelectorAll('[data-ora]').forEach(b=>b.onclick=()=>{percSalva({ora:PERC().ora===b.dataset.ora?'':b.dataset.ora});render(true);});
  app.querySelectorAll('[data-fat]').forEach(b=>b.onclick=()=>{const id=b.dataset.fat,q=PERC(),f=Object.assign({},q.fatti);if(f[id])delete f[id];else f[id]=TODAY();percSalva({fatti:f,ora:q.ora===id&&f[id]?'':q.ora});render(true);if(f[id])toast(argNome(id)+': fatto',()=>{percSalva({fatti:q.fatti,ora:q.ora});render(true);});});
}
/* le righe in fondo a Studio */
function versoEsame(timer){
  const p=PERC(),s=schedeDue().length,c=navConti(),n=ARGOMENTI.filter(([id])=>p.fatti[id]).length;
  return '<div class="lab">Verso l\'esame</div><div class="g">'+(timer?riga({ic:gi('book-open','#5CC0E6'),t:argNome(p.ora)?esc(argNome(p.ora)):'Scegli l\'argomento',s:argNome(p.ora)?'I minuti del timer vanno qui':'Così sai a cosa dedichi il tempo',attr:'id="ve_a"'}):'')+
    riga({ic:gi('list-checks','#5CC0E6'),t:'Percorso',s:n+' di '+ARGOMENTI.length+' argomenti',href:'#/studio/percorso'})+riga({ic:gi('layers','#5CC0E6'),t:'Schede',s:s?s+' da ripassare oggi':'Luci, segnali, precedenze, boe',href:'#/studio/schede'})+riga({ic:gi('sailboat',NAV_COL),t:'Logbook',s:c.giorni?nIt(c.miglia,0)+' miglia, '+c.giorni+(c.giorni===1?' giorno':' giorni')+' in mare':'Le tue navigazioni e i requisiti',href:'#/studio/logbook'})+'</div>';
}
function legaVerso(){const a=$('#ve_a');if(a)a.onclick=()=>foglio('Argomento',f=>{const p=PERC();f.el.innerHTML='<div class="man"></div><div class="shh"><h2>Su cosa studi?</h2>'+chiudiX+'</div><div class="g" style="margin-top:16px">'+ARGOMENTI.filter(([id])=>!p.fatti[id]).map(([id,t])=>'<button type="button" class="r bassa" data-s="'+id+'"><span class="t"><b>'+esc(t)+'</b></span>'+(p.ora===id?fatIco():'')+'</button>').join('')+'</div>'+(p.ora?'<button type="button" class="testo" data-s="">Nessuno in particolare</button>':'');
  f.qq('[data-s]').forEach(b=>b.onclick=()=>{percSalva({ora:b.dataset.s});f.chiudi();render(true);});});}

/* ================= schede ================= */
/* [id, gruppo, domanda, risposta, luci dall'alto in basso (R rosso, V verde, B bianco, G giallo)] */
const SCHEDE=[
['l1','Luci','Di notte vedi questi fanali in verticale, visibili tutto intorno.','Nave con manovrabilità limitata: per esempio posa cavi o lavora sul fondo.','RBR'],
['l2','Luci','Di notte vedi questi fanali in verticale.','Nave che non governa.','RR'],
['l3','Luci','Di notte vedi questi fanali in verticale.','Nave condizionata dalla propria immersione.','RRR'],
['l4','Luci','Di notte vedi questi fanali in verticale.','Peschereccio a strascico.','VB'],
['l5','Luci','Di notte vedi questi fanali in verticale.','Peschereccio che pesca, ma non a strascico.','RB'],
['l6','Luci','Di notte vedi questi fanali in verticale.','Battello pilota in servizio.','BR'],
['l7','Luci','A poppa vedi un fanale giallo sopra uno bianco.','Un rimorchiatore che rimorchia: il giallo è il fanale di rimorchio.','GB'],
['l8','Luci','In testa d\'albero vedi due fanali bianchi in verticale, con i fanali laterali.','Nave che rimorchia: il rimorchio è lungo al massimo 200 metri. Con tre bianchi supera i 200 metri.','BB'],
['l9','Luci','Un solo fanale bianco visibile tutto intorno, fermo.','Probabilmente un\'unità sotto i 50 metri all\'ancora.','B'],
['l10','Luci','Quali fanali mostra una nave incagliata?','Quelli da ancora, più due rossi in verticale.','RR'],
['l11','Luci','Su quale settore sono visibili i fanali laterali?','112,5 gradi ciascuno: dalla prua a 22,5 gradi a poppavia del traverso.'],
['l12','Luci','Su quale settore sono visibili il fanale di testa d\'albero e quello di poppa?','Testa d\'albero 225 gradi, poppa 135 gradi.'],
['l13','Luci','Una barca a vela sotto i 20 metri può riunire i suoi fanali. Come?','In un fanale tricolore in testa d\'albero. Solo a vela: a motore non si usa.'],
['l14','Luci','Vedi insieme un rosso, un verde e due bianchi allineati uno sopra l\'altro.','Una nave a motore che ti viene incontro di prua. Con due bianchi di solito è lunga almeno 50 metri.'],
['l15','Luci','Quali fanali facoltativi può alzare in testa d\'albero una barca a vela, oltre ai laterali e a quello di poppa?','Rosso sopra verde, visibili tutto intorno. Non insieme al tricolore.','RV'],
['d1','Segnali diurni','Un pallone nero a prua.','Unità all\'ancora.'],
['d2','Segnali diurni','Due palloni neri in verticale.','Nave che non governa.'],
['d3','Segnali diurni','Tre palloni neri in verticale.','Nave incagliata.'],
['d4','Segnali diurni','Pallone, bicono, pallone in verticale.','Nave con manovrabilità limitata.'],
['d5','Segnali diurni','Un cilindro nero.','Nave condizionata dalla propria immersione.'],
['d6','Segnali diurni','Un cono nero con la punta in basso.','Barca a vela che va anche a motore: conta come unità a motore.'],
['d7','Segnali diurni','Due coni uniti per la punta.','Nave intenta alla pesca.'],
['d8','Segnali diurni','Un bicono nero.','Rimorchio lungo più di 200 metri.'],
['s1','Segnali sonori','Un suono breve.','Sto accostando a dritta.'],
['s2','Segnali sonori','Due suoni brevi.','Sto accostando a sinistra.'],
['s3','Segnali sonori','Tre suoni brevi.','Le mie macchine vanno indietro.'],
['s4','Segnali sonori','Cinque o più suoni brevi e rapidi.','Non capisco le tue intenzioni, o dubito che tu stia facendo abbastanza.'],
['s5','Segnali sonori','Quanto durano un suono breve e uno prolungato?','Breve circa un secondo, prolungato da quattro a sei secondi.'],
['s6','Segnali sonori','Nebbia: un suono prolungato ogni due minuti al massimo.','Unità a motore con abbrivo.'],
['s7','Segnali sonori','Nebbia: due suoni prolungati ogni due minuti al massimo.','Unità a motore ferma e senza abbrivo.'],
['s8','Segnali sonori','Nebbia: un suono prolungato e due brevi.','Vela, pesca, rimorchio, manovrabilità limitata, che non governa o condizionata dall\'immersione.'],
['s9','Segnali sonori','Nebbia: una campana suonata per cinque secondi ogni minuto.','Unità all\'ancora.'],
['s10','Segnali sonori','Canale stretto: due suoni prolungati e uno breve.','Voglio sorpassarti sulla tua dritta. Con due brevi alla fine, sulla tua sinistra.'],
['s11','Segnali sonori','Canale stretto: prolungato, breve, prolungato, breve.','D\'accordo, puoi sorpassare.'],
['s12','Segnali sonori','Un suono prolungato vicino a una curva o a un ostacolo.','Avviso che sto arrivando. Chi è dall\'altra parte risponde allo stesso modo.'],
['p1','Precedenze','Due barche a vela con mure diverse: chi dà la precedenza?','Quella con le mure a sinistra.'],
['p2','Precedenze','Due barche a vela con le stesse mure: chi dà la precedenza?','Quella sopravvento.'],
['p3','Precedenze','Hai le mure a sinistra e vedi sopravvento una vela, ma non capisci le sue mure.','Lasci libera la rotta tu.'],
['p4','Precedenze','Due unità a motore si incrociano: chi dà la precedenza?','Chi vede l\'altra alla propria dritta. Se può, evita di passarle di prua.'],
['p5','Precedenze','Due unità a motore si vengono incontro di prua.','Accostano entrambe a dritta e passano sinistra contro sinistra.'],
['p6','Precedenze','Quando stai sorpassando, e chi dà la precedenza?','Quando arrivi da più di 22,5 gradi a poppavia del suo traverso. Dà sempre la precedenza chi sorpassa, anche a vela.'],
['p7','Precedenze','In mare aperto, a chi deve lasciare libera la rotta un\'unità a motore?','A chi non governa, a chi ha manovrabilità limitata, a chi pesca e a chi va a vela.'],
['p8','Precedenze','A chi deve lasciare libera la rotta una barca a vela?','A chi non governa, a chi ha manovrabilità limitata e a chi pesca. E non deve intralciare chi è condizionato dall\'immersione.'],
['p9','Precedenze','Come capisci se c\'è rischio di collisione?','Il rilevamento bussola dell\'altra unità non cambia in modo apprezzabile mentre si avvicina.'],
['p10','Precedenze','Come va fatta una manovra per evitare la collisione?','In anticipo, decisa e ben visibile all\'altro. Niente piccole correzioni in successione.'],
['p11','Precedenze','Hai la precedenza e l\'altro non si sposta. Che cosa fai?','Mantieni rotta e velocità finché puoi, poi puoi manovrare, e devi farlo quando lui da solo non basta più. A motore, in un incrocio, evita di accostare a sinistra.'],
['p12','Precedenze','Come attraversi uno schema di separazione del traffico?','Con la prua il più possibile ad angolo retto rispetto al flusso, anche se la corrente ti fa scarrocciare.'],
['p13','Precedenze','Dove ti tieni in un canale stretto?','Il più possibile vicino al limite esterno alla tua dritta. Sotto i 20 metri o a vela non intralci chi può navigare solo nel canale.'],
['p14','Precedenze','Nebbia: qualcuno ha la precedenza?','No, tra unità che non si vedono la regola delle precedenze non vale. Velocità di sicurezza e pronti a fermarsi.'],
['p15','Precedenze','Nebbia: vedi un\'eco solo al radar davanti al traverso. Che cosa eviti?','Di accostare a sinistra, a meno che tu la stia sorpassando.'],
['b1','Boe','Entri in porto in Mediterraneo. Che boe hai a sinistra?','Rosse, cilindriche, con luce rossa. È la regione A del sistema IALA.','R'],
['b2','Boe','Entri in porto in Mediterraneo. Che boe hai a dritta?','Verdi, coniche, con luce verde.','V'],
['b3','Boe','Cardinale nord: colori, coni e luce.','Nero sopra giallo, coni tutti e due verso l\'alto, scintillio continuo. Passa a nord.'],
['b4','Boe','Cardinale est: colori, coni e luce.','Nero, giallo, nero. Coni uniti per la base, tre scintillii. Passa a est.'],
['b5','Boe','Cardinale sud: colori, coni e luce.','Giallo sopra nero, coni tutti e due verso il basso, sei scintillii più un lampo lungo. Passa a sud.'],
['b6','Boe','Cardinale ovest: colori, coni e luce.','Giallo, nero, giallo. Coni uniti per la punta, nove scintillii. Passa a ovest.'],
['b7','Boe','Boa nera con una o più fasce rosse e due sfere nere.','Pericolo isolato, con acque libere intorno. Luce bianca a gruppi di due lampi.'],
['b8','Boe','Boa a strisce verticali bianche e rosse, con una sfera rossa.','Acque sicure: segna di solito l\'inizio di un canale.'],
['b9','Boe','Boa gialla con una X gialla.','Segnale speciale: zone riservate, condotte, allevamenti. Guarda la carta.'],
['b10','Boe','Boa a strisce verticali blu e gialle, con luce blu e gialla alternata.','Pericolo nuovo, non ancora sulla carta: per esempio un relitto recente.'],
['c1','Navigazione','Quanto è lungo un miglio nautico, e dove lo misuri sulla carta?','1.852 metri, un primo di latitudine. Si misura sul bordo destro o sinistro, all\'altezza a cui navighi.'],
['c2','Navigazione','Da rotta bussola a rotta vera: che cosa fai con variazione e deviazione est?','Si aggiungono. Quelle ovest si tolgono.'],
['c3','Navigazione','La regola dei dodicesimi.','Nelle sei ore la marea si muove di 1, 2, 3, 3, 2, 1 dodicesimi. È un\'approssimazione.'],
['c4','Navigazione','Quando ci sono le maree di sizigia?','Poco dopo la luna nuova e la luna piena: escursione massima e correnti più forti.'],
['c5','Navigazione','Che cosa cambia tra punto stimato e punto nave?','Lo stimato viene da rotta, velocità, tempo e corrente. Il punto nave da osservazioni: rilevamenti, distanze, GPS.'],
['c6','Navigazione','Quanti rilevamenti per un buon punto, e con che angoli?','Tre, con circa 60 gradi tra uno e l\'altro. Con due, l\'ideale è 90 gradi.'],
['m1','Meteo','Nell\'emisfero nord hai il vento alle spalle. Dov\'è la bassa pressione?','Alla tua sinistra.'],
['m2','Meteo','Che cosa succede quando passa un fronte freddo?','Groppi e rovesci, il vento gira a destra, la temperatura scende e la pressione risale.'],
['m3','Meteo','Forza 8 della scala Beaufort.','Burrasca: da 34 a 40 nodi.'],
['r1','Soccorso','Quando si usa MAYDAY e quando PAN PAN?','MAYDAY per un pericolo grave e imminente per la vita o l\'imbarcazione. PAN PAN per un\'urgenza senza pericolo immediato.'],
['r2','Soccorso','A che servono i canali VHF 16 e 70?','Il 16 è per chiamata e soccorso a voce, il 70 solo per la chiamata digitale DSC.'],
['r3','Soccorso','Che cosa annuncia SECURITE?','Un avviso di sicurezza: meteo o pericolo per la navigazione.'],
['r4','Soccorso','Che cosa fa un EPIRB?','Manda un allarme ai satelliti sui 406 MHz, con l\'identità dell\'imbarcazione.'],
['e1','Inglese di bordo','Heave to','Mettersi alla cappa.'],['e2','Inglese di bordo','Windward e leeward','Sopravvento e sottovento.'],['e3','Inglese di bordo','Sheet e halyard','Scotta e drizza.'],['e4','Inglese di bordo','Ready about!','Pronti a virare!'],['e5','Inglese di bordo','Gybe','Strambata, abbattuta.'],['e6','Inglese di bordo','To take in a reef','Prendere una mano di terzaroli.'],['e7','Inglese di bordo','Abeam','Al traverso.'],['e8','Inglese di bordo','Leeway','Scarroccio.'],['e9','Inglese di bordo','Give-way vessel e stand-on vessel','Chi deve manovrare, e chi mantiene rotta e velocità.'],['e10','Inglese di bordo','Not under command','Che non governa.'],['e11','Inglese di bordo','Spring e neap tides','Maree di sizigia e di quadratura.'],['e12','Inglese di bordo','Lee shore','Costa sottovento: il vento ti spinge verso terra.']];
const SK=()=>(DB.get('impostazioni','schede')||{}).s||{};
/* da ripassare oggi: quelle in calendario, più qualcuna nuova al giorno */
const NUOVE=8;
function schedeDue(){const t=TODAY(),s=SK(),vecchie=SCHEDE.filter(c=>s[c[0]]&&s[c[0]].d<=t),nuoveOggi=Object.values(s).filter(x=>x.i===t).length;return vecchie.concat(SCHEDE.filter(c=>!s[c[0]]).slice(0,Math.max(0,NUOVE-nuoveOggi)));}
let mazzoS=null;
const luciSvg=l=>{const C={R:'#FF5A4E',V:'#3BD07F',B:'#FFFFFF',G:'#FFD24A'},h=l.length*30+14;return '<svg width="60" height="'+h+'" viewBox="0 0 60 '+h+'" role="img" aria-label="'+l.split('').map(x=>({R:'rosso',V:'verde',B:'bianco',G:'giallo'}[x])).join(', ')+'">'+l.split('').map((x,i)=>'<circle cx="30" cy="'+(22+i*30)+'" r="15" fill="'+C[x]+'" opacity=".22"/><circle cx="30" cy="'+(22+i*30)+'" r="8" fill="'+C[x]+'"/>').join('')+'</svg>';};
function vSchede(){
  const t=TODAY(),s=SK(),due=schedeDue(),fine=mazzoS&&mazzoS.i>=mazzoS.l.length;
  if(!mazzoS||fine){
    const gruppi=[...new Set(SCHEDE.map(c=>c[1]))],sa=SCHEDE.filter(c=>(s[c[0]]||{}).b>=4).length;
    app.innerHTML=bar('Schede','studio')+'<div class="gran"><div><b>'+sa+' di '+SCHEDE.length+'</b><small>che sai bene</small></div></div>'+
      (fine?'<div class="hero finita" style="'+tinta('verde')+';margin-top:20px"><div class="su">'+ico('circle-check-big',18)+'Ripasso finito</div><div class="ce"><span><h2>'+mazzoS.ok+' su '+mazzoS.l.length+' giuste</h2></span></div></div>':'')+
      '<div class="lab">Oggi</div><div class="g">'+(due.length?riga({ic:gi('rotate-ccw','#5CC0E6'),t:'Ripassa',s:'Le tornano fuori quando stai per dimenticarle'.replace('Le tornano','Tornano'),v:due.length,attr:'data-mz="due"'}):'<div class="r">'+gi('check','#4CC58C')+'<span class="t"><b>Per oggi hai finito</b></span></div>')+'</div>'+
      '<div class="lab">Per argomento</div><div class="g">'+gruppi.map(g=>{const l=SCHEDE.filter(c=>c[1]===g),n=l.filter(c=>(s[c[0]]||{}).b>=4).length;return riga({t:esc(g),v:n+' di '+l.length,cls:'bassa',attr:'data-mz="'+esc(g)+'"'});}).join('')+'</div><p class="hint">Le schede seguono le norme COLREG e il sistema IALA della regione A. Per l\'esame fa fede il testo ufficiale.</p>';
    app.querySelectorAll('[data-mz]').forEach(b=>b.onclick=()=>{const k=b.dataset.mz,l=(k==='due'?due.slice():SCHEDE.filter(c=>c[1]===k)).map(x=>[Math.random(),x]).sort((a,c)=>a[0]-c[0]).map(x=>x[1]);mazzoS={l,i:0,ok:0,gira:false};render(false);});
  }else{
    const c=mazzoS.l[mazzoS.i];
    app.innerHTML=bar('Schede','studio')+'<div class="lab" style="margin-top:0">'+(mazzoS.i+1)+' di '+mazzoS.l.length+' · '+esc(c[1])+'<button type="button" id="mz_x">Chiudi</button></div>'+
      '<button type="button" class="hero flash scheda" id="mz_g" style="'+tinta('#5CC0E6')+'">'+(c[4]?luciSvg(c[4]):'')+'<b>'+esc(c[2])+'</b>'+(mazzoS.gira?'<span class="risp">'+esc(c[3])+'</span>':'<span style="opacity:.75">Tocca per la risposta</span>')+'</button>'+
      (mazzoS.gira?'<div class="two" style="margin-top:14px"><button type="button" class="btn sec" data-so="0">Non la sapevo</button><button type="button" class="btn" data-so="1">La sapevo</button></div>':'');
    $('#mz_x').onclick=()=>{mazzoS=null;render(false);};$('#mz_g').onclick=()=>{mazzoS.gira=!mazzoS.gira;render(true);};
    app.querySelectorAll('[data-so]').forEach(b=>b.onclick=()=>{const so=b.dataset.so==='1',q=SK(),p=q[c[0]]||{b:0,i:t},box=so?Math.min(6,p.b+1):1;if(so)mazzoS.ok++;
      DB.put('impostazioni','schede',{s:Object.assign({},q,{[c[0]]:{b:box,d:addDays(t,RIPASSO[box]),i:p.i}})});mazzoS.i++;mazzoS.gira=false;render(true);});
  }
}
