// Una sola chiamata, la più piccola possibile: dice se i modelli rispondono e, se no, perché.
for (const m of ['@cf/openai/gpt-oss-120b', '@cf/openai/gpt-oss-20b']) {
  const r = await (await fetch('http://localhost:8799/', { method: 'POST', body: JSON.stringify({ m, i: { messages: [{ role: 'user', content: 'ciao' }], max_tokens: 30 } }) })).json();
  console.log('STATO', m, r.ok ? 'risponde, neuroni ' + (r.r.usage && r.r.usage.neurons) : r.e);
}
