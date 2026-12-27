/* MyLife · Lavoro: i conti di una stagione in barca. Senza dipendenze: li usano l'app (lavoro.js), l'assistente (comandi.js) e il server.
   Raccolte:
     uscite/<id>       l'uscita con tutto ciò che la riguarda: {data, tipo 'uscita'|'libero'|'altro', giorni, sunset, cliente (descrizione), clienti [{id, n, parte}],
                       mance [{id, importo, da, parte 'daily'|'sunset'|'', giorno 1…n}], formula 'esclusiva'|'condivisa'|'trasferimento', barca, partenza, rientro 'HH:MM', nota}
                       le più vecchie hanno una mancia sola, senza dire di chi: {mancia}. Si legge sempre con mance(u)
                       giorni = uscite che contano per il contratto; un solo sunset ha giorni 0 e sunset 1
     provvigioni/<id>  {genere ('' uscita venduta | 'bordo' cibo e bevande a bordo), uscita (id dell'uscita), data, cliente, prezzo, costi, dettaglio, effettiva (solo se diversa dal calcolo), modo 'fattura'|'cash'}
     fatture/<id>      {data (emissione), numero, competenza 'AAAA-MM', nota, importo, incassata, incasso, accantonato}
     stagioni/<anno>   {contratto {incluse, extra, sunset, percento, inFattura, mesi {'05': 1300, …}}, fisco {coeff, inps, imposta, commercialista, imprevisti, acconto}, incassi [{data, importo, nota}], premioAvuto {importo, data}}
                       contratto, voci facoltative: tutte (il fisso comprende ogni uscita: niente extra), sunsetSett (sunset compresi ogni settimana, si paga solo oltre), soloSunset (false: un giorno di solo sunset
                       non conta tra le incluse), premio (netto) e premioEntro 'MM-GG', riposo (€ per ogni riposo settimanale non goduto), fuori {daily, sunset, insieme} (netti, nei mesi senza fisso),
                       percentoBordo, bozza (proposta non ancora confermata)
   Una stagione senza termini suoi usa quelli dell'ultima che li ha. */
var STAGIONE=(function(){
  var num=function(x){return +x||0;},som=function(l){return l.reduce(function(a,b){return a+num(b);},0);},arr=function(o){return Object.entries(o||{}).map(function(x){return Object.assign({},x[1],{id:x[0]});});};
  var piu=function(k,n){return new Date(Date.parse(k+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);};
  /* la pagina si apre sull'anno in corso; da ottobre si può già preparare quello dopo */
  function corrente(oggi){return +oggi.slice(0,4);}
  function anni(A,oggi){var s={};s[corrente(oggi)]=1;if(oggi.slice(5,7)>='10')s[+oggi.slice(0,4)+1]=1;Object.values(A.all('uscite')).concat(Object.values(A.all('provvigioni'))).forEach(function(u){if(u.data)s[+u.data.slice(0,4)]=1;});Object.values(A.all('fatture')).forEach(function(f){var k=comp(f);if(k)s[+k.slice(0,4)]=1;});Object.keys(A.all('stagioni')).forEach(function(y){s[+y]=1;});return Object.keys(s).map(Number).sort(function(a,b){return b-a;});}
  function comp(f){return f.competenza||(f.data||'').slice(0,7);}
  function termini(A,y){ /* i termini della stagione, o quelli ereditati */
    var st=A.all('stagioni'),da=function(k){if(st[y]&&st[y][k])return {v:st[y][k],da:y};var p=Object.keys(st).map(Number).filter(function(a){return a<y&&st[a][k];}).sort(function(a,b){return b-a;})[0];return p?{v:st[p][k],da:p}:{v:null,da:null};};
    var c=da('contratto'),f=da('fisco'),iva=A.get('impostazioni','iva')||{};
    return {contratto:Object.assign({incluse:null,extra:0,sunset:0,percento:10,inFattura:false,mesi:{}},c.v),daC:c.da,fisco:Object.assign({coeff:iva.coeff==null?null:iva.coeff,inps:iva.contributi==null?null:iva.contributi,imposta:iva.imposta==null?15:iva.imposta,commercialista:0,imprevisti:0,acconto:100},f.v),daF:f.da,incassi:(st[y]||{}).incassi||[],premioAvuto:(st[y]||{}).premioAvuto||null};
  }
  var ore=function(u){if(!u.partenza||!u.rientro)return 0;var m=function(o){return +o.slice(0,2)*60+ +o.slice(3);},d=m(u.rientro)-m(u.partenza);return (d<0?d+1440:d)/60;};
  var fine=function(u){return piu(u.data,Math.max(1,num(u.giorni))-1);};
  function uscite(A,y){return arr(A.all('uscite')).filter(function(u){return u.data&&+u.data.slice(0,4)===+y;}).sort(function(a,b){return a.data<b.data?-1:a.data>b.data?1:(a.partenza||'')<(b.partenza||'')?-1:1;});}
  var genere=function(u){return u.tipo==='libero'||u.tipo==='altro'?u.tipo:num(u.giorni)>1?'multi':num(u.giorni)===1?'daily':'sunset';};
  function mance(u){return Array.isArray(u.mance)?u.mance:num(u.mancia)?[{id:'m0',importo:num(u.mancia),da:''}]:[];}
  var totMance=function(u){return som(mance(u).map(function(m){return m.importo;}));};
  /* cosa è successo ogni giorno: data → uscite, con le uscite di più giorni su tutti i loro giorni */
  function perGiorno(l){var g={};l.forEach(function(u){var n=u.tipo==='uscita'?Math.max(1,num(u.giorni)):1;for(var i=0;i<n;i++){var k=piu(u.data,i);(g[k]=g[k]||[]).push(Object.assign({},u,{giorno:i+1}));}});return g;}
  function somma(l){var u=l.filter(function(x){return x.tipo==='uscita';}),m=u.map(totMance).filter(Boolean);
    return {uscite:som(u.map(function(x){return x.giorni;})),sunset:som(u.map(function(x){return x.sunset;})),ore:som(u.map(ore)),mance:som(m),conMancia:m.length,liberi:l.filter(function(x){return x.tipo==='libero';}).length,altri:l.filter(function(x){return x.tipo==='altro';}).length,multi:u.filter(function(x){return num(x.giorni)>1;}).length,righe:u.length};}
  /* provvigione: percentuale sul netto, salvo un importo effettivo diverso */
  function provv(p,perc){var netto=num(p.prezzo)-num(p.costi),c=Math.round(netto*perc)/100,e=p.effettiva==null||p.effettiva===''?c:num(p.effettiva);return {netto:netto,calcolata:c,vale:e};}
  var percDi=function(p,c){return p.genere==='bordo'&&c.percentoBordo!=null?num(c.percentoBordo):num(c.percento);};
  function provvigioni(A,y){var ct=termini(A,y).contratto;return arr(A.all('provvigioni')).filter(function(p){return p.data&&+p.data.slice(0,4)===+y;}).sort(function(a,b){return a.data<b.data?-1:1;}).map(function(p){return Object.assign(p,provv(p,percDi(p,ct)));});}
  /* il lunedì della settimana */
  var lun=function(k){return piu(k,-((new Date(k+'T00:00:00Z').getUTCDay()+6)%7));};
  /* giorno per giorno: quante daily e quanti sunset. In un'uscita lunga i sunset vanno sui primi giorni */
  function giorni(l){var g={};l.forEach(function(u){if(u.tipo!=='uscita')return;var n=Math.max(1,num(u.giorni)),s=num(u.sunset);for(var i=0;i<n;i++){var k=piu(u.data,i),x=g[k]=g[k]||{d:0,s:0};if(num(u.giorni))x.d++;x.s+=i===n-1?s:Math.min(1,s);s-=i===n-1?s:Math.min(1,s);}});return g;}
  /* il periodo del compenso fisso: dal primo giorno del primo mese all'ultimo dell'ultimo */
  function periodo(c,y){var m=Object.keys(c.mesi||{}).filter(function(k){return num(c.mesi[k]);}).sort();if(!m.length)return null;return {da:y+'-'+m[0]+'-01',a:new Date(Date.UTC(+y,+m[m.length-1],0)).toISOString().slice(0,10)};}
  /* un riposo a settimana, cumulabile: quanti ne spettano in tutto e finora, quanti sono stati segnati come giorno libero */
  function riposi(l,c,y,oggi){var p=periodo(c,y);if(!p||!num(c.riposo))return null;var gg=function(a,b){return Math.round((Date.parse(b)-Date.parse(a))/864e5)+1;},tot=Math.round(gg(p.da,p.a)/7),finora=oggi<p.da?0:oggi>=p.a?tot:Math.min(tot,Math.floor(gg(p.da,oggi)/7)),s={};
    l.forEach(function(u){if(u.tipo==='libero'&&u.data>=p.da&&u.data<=p.a&&u.data<=oggi)s[u.data]=1;});var g=Object.keys(s).length;return {tot:tot,finora:finora,goduti:g,saldo:finora-g,finita:oggi>p.a};}
  /* sunset della settimana di un giorno */
  function sunsetSett(l,k){var a=lun(k),b=piu(a,6),g=giorni(l);return som(Object.keys(g).filter(function(d){return d>=a&&d<=b;}).map(function(d){return g[d].s;}));}
  /* la stagione fino a un giorno, contando solo i giorni già passati delle uscite lunghe */
  function fino(l,k){return l.filter(function(u){return u.data<=k;}).map(function(u){if(u.tipo!=='uscita'||fine(u)<=k)return u;var n=Math.round((Date.parse(k)-Date.parse(u.data))/864e5)+1;return Object.assign({},u,{giorni:n,sunset:Math.min(num(u.sunset),n)});});}
  /* la stagione accanto a quella prima. In corso: alla stessa data; finita o futura: quella prima per intero */
  function confronto(A,y,oggi){var a=uscite(A,y-1),b=uscite(A,y),ay=+oggi.slice(0,4);if(!a.some(function(u){return u.tipo==='uscita';}))return null;var viva=ay===+y,pari=(y-1)+oggi.slice(4),mm=oggi.slice(5,7),a1=viva?fino(a,pari):a,b1=viva?fino(b,oggi):b,del=function(l,m){return somma(l.filter(function(u){return u.data.slice(5,7)===m;}));},s={};
    a.concat(b1).forEach(function(u){s[u.data.slice(5,7)]=1;});
    return {viva:viva,futura:+y>ay,ora:somma(b1),prima:somma(a1),tutto:somma(a),mesi:Object.keys(s).sort().map(function(m){var da_venire=+y>ay||(viva&&m>mm);return {m:m,incorso:viva&&m===mm,ora:da_venire?null:del(b1,m),prima:del(viva&&m===mm?a1:a,m)};})};}
  function conti(A,y){
    var t=termini(A,y),c=t.contratto,f=t.fisco,l=uscite(A,y),S=somma(l),P=provvigioni(A,y),fat=arr(A.all('fatture')).filter(function(x){return comp(x).slice(0,4)===String(y);});
    var G=giorni(l),dentro=function(k){return !c.fuori||num((c.mesi||{})[k.slice(5,7)])>0;},gd=Object.keys(G).filter(dentro),solo=c.soloSunset===false?0:gd.filter(function(k){return !G[k].d&&G[k].s;}).length;
    var contate=som(l.filter(function(u){return u.tipo==='uscita'&&dentro(u.data);}).map(function(u){return u.giorni;}))+solo,ex=c.tutte||c.incluse==null?0:Math.max(0,contate-c.incluse),impEx=ex*num(c.extra);
    var sett={};gd.forEach(function(k){sett[lun(k)]=(sett[lun(k)]||0)+G[k].s;});var suPag=c.sunsetSett==null?som(gd.map(function(k){return G[k].s;})):som(Object.keys(sett).map(function(k){return Math.max(0,sett[k]-c.sunsetSett);})),impSu=suPag*num(c.sunset);
    var fuoriMesi={},fuoriN=0;if(c.fuori)Object.keys(G).filter(function(k){return !dentro(k);}).forEach(function(k){var x=G[k],due=Math.min(x.d,x.s),v=due*num(c.fuori.insieme)+(x.d-due)*num(c.fuori.daily)+(x.s-due)*num(c.fuori.sunset),m=k.slice(5,7);fuoriMesi[m]=(fuoriMesi[m]||0)+v;fuoriN++;});
    var fuori=som(Object.keys(fuoriMesi).map(function(m){return fuoriMesi[m];})),premio=t.premioAvuto?num(t.premioAvuto.importo):num(c.premio),dovuto=(c.inFattura?0:impEx+impSu)+fuori,contanti=som(t.incassi.map(function(x){return x.importo;}));
    var mesi={};Object.keys(c.mesi||{}).forEach(function(m){if(num(c.mesi[m]))mesi[m]=1;});fat.forEach(function(x){mesi[comp(x).slice(5)]=1;});P.forEach(function(p){if(p.modo!=='cash')mesi[p.data.slice(5,7)]=1;});
    var km=Object.keys(mesi).sort(),ult=Object.keys(c.mesi||{}).filter(function(m){return num(c.mesi[m]);}).sort().pop(),pronto=f.coeff!=null&&f.inps!=null,k=num(f.coeff)/100,i=num(f.inps)/100,s=num(f.imposta)/100;
    var righe=km.map(function(m){var q=fat.filter(function(x){return comp(x).slice(5)===m;}),base=num((c.mesi||{})[m])+(m===ult&&c.inFattura?impEx+impSu:0),pr=som(P.filter(function(p){return p.modo!=='cash'&&p.data.slice(5,7)===m;}).map(function(p){return p.vale;})),em=som(q.map(function(x){return x.importo;})),v=q.length?em:base+pr,im=v*k,inps=im*i,imp=(im-inps)*s;
      return {m:m,fatture:q,base:base,provv:pr,prevista:base+pr,emessa:em,vale:v,imponibile:im,inps:inps,imposta:imp,accantonato:som(q.map(function(x){return x.accantonato;}))};});
    var tot=function(z){return som(righe.map(function(r){return r[z];}));},F=tot('vale');
    righe.forEach(function(r){var q=F?r.vale/F:0;r.comm=num(f.commercialista)*q;r.impr=num(f.imprevisti)*q;r.daParte=r.inps+r.imposta+r.comm+r.impr;r.utile=r.vale-r.daParte;});
    var tasse=tot('inps')+tot('imposta'),daParte=tot('daParte'),acc=tot('accantonato')||num(((A.get('impostazioni','iva')||{}).parte||{})[y]),cash=som(P.filter(function(p){return p.modo==='cash';}).map(function(p){return p.vale;})),acconto=tasse*num(f.acconto)/100;
    return Object.assign(S,{anno:+y,lista:l,termini:t,provv:P,provvTot:som(P.map(function(p){return p.vale;})),provvNetta:som(P.map(function(p){return p.modo==='cash'?p.vale:p.vale*(1-k*i-k*(1-i)*s);})),extra:ex,impExtra:impEx,impSunset:impSu,contanti:contanti,contate:contate,soloSunset:solo,sunsetPagati:suPag,fuori:fuori,fuoriMesi:fuoriMesi,fuoriN:fuoriN,premio:premio,dovuto:dovuto,resta:dovuto-(c.inFattura&&!fuori?0:contanti),provvCash:cash,
      righe:righe,pronto:pronto,fatturato:F,emesso:tot('emessa'),previsto:tot('prevista'),inps:tot('inps'),imposta:tot('imposta'),tasse:tasse,comm:tot('comm'),impr:tot('impr'),daParte:daParte,accantonato:acc,manca:daParte-acc,utile:F-daParte,netto:F-daParte+premio+fuori,disponibile:F-daParte+contanti+cash+premio,acconto:acconto,versare:tasse+acconto,fabbisogno:daParte+acconto});
  }
  /* mese per mese, come la tabella dell'Excel */
  function mensile(A,y){var C=conti(A,y),m={};C.lista.forEach(function(u){(m[u.data.slice(5,7)]=m[u.data.slice(5,7)]||[]).push(u);});C.righe.forEach(function(r){m[r.m]=m[r.m]||[];});var pm=C.premio?((C.termini.premioAvuto||{}).data||'').slice(5,7)||(C.termini.contratto.premioEntro||'10').slice(0,2):'';if(pm)m[pm]=m[pm]||[];
    return Object.keys(m).sort().map(function(k){var r=C.righe.find(function(x){return x.m===k;})||{},s=somma(m[k]);return {m:k,uscite:s.uscite,sunset:s.sunset,ore:s.ore,mance:s.mance,fatturato:r.vale||0,daParte:r.daParte||0,utile:(r.utile||0)+(C.fuoriMesi[k]||0)+(k===pm?C.premio:0)};});}

  return {percDi:percDi,riposi:riposi,sunsetSett:sunsetSett,confronto:confronto,periodo:periodo,provvigioni:provvigioni,mance:mance,totMance:totMance,corrente:corrente,anni:anni,termini:termini,uscite:uscite,perGiorno:perGiorno,somma:somma,genere:genere,ore:ore,fine:fine,conti:conti,mensile:mensile,provv:provv,comp:comp,piu:piu};
})();
if(typeof module==='object'&&module.exports)module.exports=STAGIONE;
