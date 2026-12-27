const ai=async(m,i)=>{const t=Date.now(),r=await fetch('http://localhost:8799/',{method:'POST',body:JSON.stringify({m,i})}).then(r=>r.json()).catch(e=>({e:String(e)}));r.ms=Date.now()-t;return r;};
for(const m of ['@cf/openai/gpt-oss-120b','@cf/openai/gpt-oss-20b','@cf/meta/llama-3.3-70b-instruct-fp8-fast','@cf/google/gemma-4-26b-a4b-it','@cf/zai-org/glm-5.3-flash','@cf/qwen/qwen3-30b-a3b-fp8','@cf/mistralai/mistral-small-3.1-24b-instruct'])
  console.log(m,JSON.stringify(await ai(m,{messages:[{role:'user',content:'Rispondi solo: ciao'}],max_tokens:300})).slice(0,600));
