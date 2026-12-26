/* MyLife · le parole imparate nel briefing (localStorage "briefing.v2".words) salvate anche sul sito,
   raccolta "parole", divise in 16 documenti. Usato da MyLife (legge e scrive) e dalla copia pubblicata
   del briefing (solo scrive: il briefing tiene le parole in memoria mentre è aperto).
   Vince la parola cambiata su questo telefono dall'ultima volta; per le altre vince il sito. */
(function(){
  var IMPRONTE='mylife.parole',inCorso=null;
  function h(s){var x=5381;for(var i=0;i<s.length;i++)x=((x*33)^s.charCodeAt(i))>>>0;return x;}
  function firma(w){return h(JSON.stringify(Object.keys(w).sort().map(function(k){return [k,w[k]];})));}
  function leggi(k){try{return JSON.parse(localStorage.getItem(k)||'{}')||{};}catch(e){return {};}}
  async function fai(anche){
    var loc=leggi('briefing.v2').words||{},imp=leggi(IMPRONTE);
    var mie=Object.keys(loc).filter(function(k){return imp[k]!==firma(loc[k]);});
    if(!mie.length&&!anche)return false;
    var r=await fetch('/api/docs/parole',{cache:'no-store'});if(!r.ok)throw new Error(r.status);
    var doc={},sito={};(await r.json()).items.forEach(function(x){doc[x.id]=x.data;Object.assign(sito,x.data);});
    var tocca={};
    mie.forEach(function(k){
      /* prima volta su questo telefono ma parola già sul sito: tengo quella più avanti nel ripasso */
      if(sito[k]&&!(k in imp)&&String(sito[k].due||'')>=String(loc[k].due||''))return;
      sito[k]=loc[k];var d='p'+(h(k)%16);(doc[d]=doc[d]||{})[k]=loc[k];tocca[d]=1;});
    for(var d in tocca){r=await fetch('/api/docs/parole/'+d,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(doc[d])});if(!r.ok)throw new Error(r.status);}
    var nuove=0;
    if(anche){
      /* rileggo adesso: nel frattempo il briefing può aver scritto altro */
      var j=leggi('briefing.v2');j.words=j.words||{};j.days=j.days||{};
      Object.keys(sito).forEach(function(k){var ora=j.words[k];if(ora&&(!loc[k]||firma(ora)!==firma(loc[k])))return;
        if(!ora||firma(ora)!==firma(sito[k])){j.words[k]=sito[k];nuove++;}imp[k]=firma(sito[k]);});
      if(nuove)localStorage.setItem('briefing.v2',JSON.stringify(j));
    }else mie.forEach(function(k){if(sito[k]===loc[k])imp[k]=firma(loc[k]);});
    localStorage.setItem(IMPRONTE,JSON.stringify(imp));
    return nuove>0;
  }
  window.MLParole={sync:function(anche){if(inCorso)return inCorso;inCorso=fai(anche).catch(function(){return false;}).finally(function(){inCorso=null;});return inCorso;}};
})();
