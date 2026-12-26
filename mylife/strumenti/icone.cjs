// Crea public/icone.js con le sole icone usate da MyLife (Lucide, licenza ISC).
//   npm i lucide-static  (in una cartella qualsiasi)
//   node mylife/strumenti/icone.cjs <cartella>/node_modules/lucide-static
const fs = require('fs'), path = require('path');
const OBIETTIVI = ['star', 'newspaper', 'compass', 'dumbbell', 'book-open', 'notebook-pen', 'languages', 'video', 'droplets', 'footprints', 'flower', 'guitar', 'music', 'house', 'pill', 'apple', 'moon', 'smartphone', 'pencil', 'laptop', 'sailboat', 'camera', 'heart', 'phone', 'piggy-bank', 'leaf', 'coffee', 'bike', 'waves', 'brain', 'palette', 'dog'];
const APP = ['sun', 'chart-no-axes-column', 'briefcase', 'settings', 'settings-2', 'flame', 'check', 'plus', 'minus', 'x', 'chevron-right', 'chevron-left', 'chevron-down', 'chevron-up', 'calendar-days', 'calendar-clock', 'calendar-range', 'bell', 'target', 'clock', 'flag', 'skip-forward', 'library', 'clipboard-check', 'notebook-text', 'receipt-euro', 'play', 'pause', 'square', 'circle-check-big', 'sun-moon', 'archive', 'lock', 'database-backup', 'download', 'log-out', 'search', 'list-checks', 'timer', 'ship', 'layers', 'ellipsis', 'rotate-ccw', 'trash-2', 'trophy', 'volume-2'];
const dir = path.join(process.argv[2], 'icons'), o = {};
for (const n of [...OBIETTIVI, ...APP]) {
  const s = fs.readFileSync(path.join(dir, n + '.svg'), 'utf8');
  o[n] = s.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[\s\S]*?>/, '').replace('</svg>', '').replace(/\s*\n\s*/g, '').trim();
}
fs.writeFileSync(path.join(__dirname, '../public/icone.js'), `/* MyLife · icone Lucide (lucide.dev, licenza ISC). Creato da strumenti/icone.cjs */\nvar ICONE_OBIETTIVI=${JSON.stringify(OBIETTIVI)};\nvar ICONE=${JSON.stringify(o)};\nfunction ico(n,s,w){return '<svg class="i" width="'+(s||22)+'" height="'+(s||22)+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(w||1.9)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICONE[n]||ICONE.star)+'</svg>';}\n`);
console.log(Object.keys(o).length, 'icone');
