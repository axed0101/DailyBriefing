const B=`https://api.cloudflare.com/client/v4/accounts/${process.env.CF_CONTO}/ai`,H={Authorization:`Bearer ${process.env.CF_TOKEN}`,'Content-Type':'application/json'};
const r=await fetch(B+'/models/search?per_page=100&task=Text%20Generation',{headers:H}),j=await r.json();
console.log('elenco',r.status,JSON.stringify(j.errors));
for(const m of j.result||[])console.log(m.name,JSON.stringify((m.properties||[]).filter(p=>!/terms|info|lora/.test(p.property_id)).map(p=>[p.property_id,p.value])).slice(0,420));
for(const m of ['@cf/openai/gpt-oss-120b','@cf/meta/llama-3.3-70b-instruct-fp8-fast']){const t=Date.now(),x=await fetch(B+'/run/'+m,{method:'POST',headers:H,body:JSON.stringify({messages:[{role:'user',content:'Rispondi solo: ciao'}],max_tokens:200})});console.log(m,x.status,Date.now()-t,'ms',(await x.text()).slice(0,700));}
