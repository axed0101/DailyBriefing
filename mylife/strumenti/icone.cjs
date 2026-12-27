// Crea public/icone.js con le sole icone usate da MyLife (Lucide, licenza ISC).
//   npm i lucide-static  (in una cartella qualsiasi)
//   node mylife/strumenti/icone.cjs <cartella>/node_modules/lucide-static
const fs = require('fs'), path = require('path');
const OBIETTIVI = ['star', 'newspaper', 'compass', 'dumbbell', 'book-open', 'notebook-pen', 'languages', 'video', 'droplets', 'footprints', 'flower', 'guitar', 'music', 'house', 'pill', 'apple', 'moon', 'smartphone', 'pencil', 'laptop', 'sailboat', 'camera', 'heart', 'phone', 'piggy-bank', 'leaf', 'coffee', 'bike', 'waves', 'brain', 'palette', 'dog'];
const APP = ['sun', 'chart-no-axes-column', 'briefcase', 'settings', 'settings-2', 'flame', 'check', 'plus', 'minus', 'x', 'chevron-right', 'chevron-left', 'chevron-down', 'chevron-up', 'calendar-days', 'calendar-clock', 'calendar-range', 'bell', 'target', 'clock', 'flag', 'skip-forward', 'library', 'clipboard-check', 'notebook-text', 'receipt-euro', 'play', 'pause', 'square', 'circle-check-big', 'sun-moon', 'archive', 'lock', 'database-backup', 'download', 'log-out', 'search', 'list-checks', 'timer', 'ship', 'layers', 'ellipsis', 'rotate-ccw', 'trash-2', 'trophy', 'volume-2', 'cigarette', 'layout-grid', 'sparkles', 'anchor', 'trending-down', 'chart-line', 'scale', 'link', 'send', 'euro', 'heart-pulse', 'sunset', 'coffee', 'wrench', 'hand-coins', 'wallet', 'percent', 'file-text', 'hourglass', 'navigation', 'users', 'waves'];
const dir = path.join(process.argv[2], 'icons'), o = {};
for (const n of [...OBIETTIVI, ...APP]) {
  const s = fs.readFileSync(path.join(dir, n + '.svg'), 'utf8');
  o[n] = s.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[\s\S]*?>/, '').replace('</svg>', '').replace(/\s*\n\s*/g, '').trim();
}
fs.writeFileSync(path.join(__dirname, '../public/icone.js'), `/* MyLife · icone Lucide (lucide.dev, licenza ISC). Creato da strumenti/icone.cjs */\nvar ICONE_OBIETTIVI=${JSON.stringify(OBIETTIVI)};\nvar ICONE=${JSON.stringify(o)};\nfunction ico(n,s,w){return '<svg class="i" width="'+(s||22)+'" height="'+(s||22)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(w||1.9)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONE[n]||ICONE.star)+'</svg>';}\n`);
console.log(Object.keys(o).length, 'icone');
// le stesse icone per i widget dell'iPhone: ios/Comune/Icone.xcassets
const cat = path.join(__dirname, '../ios/Comune/Icone.xcassets'), info = { info: { author: 'xcode', version: 1 } };
fs.rmSync(cat, { recursive: true, force: true });
fs.mkdirSync(cat, { recursive: true });
fs.writeFileSync(path.join(cat, 'Contents.json'), JSON.stringify(info));
for (const n of [...OBIETTIVI, 'flame', 'check', 'circle-check-big', 'cigarette', 'plus']) {
  const d = path.join(cat, `ic-${n}.imageset`);
  fs.mkdirSync(d);
  fs.writeFileSync(path.join(d, n + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${o[n]}</svg>`);
  fs.writeFileSync(path.join(d, 'Contents.json'), JSON.stringify({ images: [{ filename: n + '.svg', idiom: 'universal' }], ...info, properties: { 'preserves-vector-representation': true, 'template-rendering-intent': 'template' } }));
}
