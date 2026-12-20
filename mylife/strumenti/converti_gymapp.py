#!/usr/bin/env python3
"""Converte il data.json di GymApp (axed0101/GymApp) nel piano usato da MyLife.

Uso:  python3 mylife/strumenti/converti_gymapp.py <percorso di GymApp/data.json>
Scrive mylife/public/piano-allenamento.json.
"""
import json, re, sys, unicodedata
from pathlib import Path

src = Path(sys.argv[1] if len(sys.argv) > 1 else 'data.json')
out = Path(__file__).resolve().parent.parent / 'public' / 'piano-allenamento.json'
D = json.loads(src.read_text(encoding='utf-8'))
MESI = ['January', 'February', 'March-Apr']

def v(c):
    return str(c.get('v')).strip() if isinstance(c, dict) and c.get('v') is not None else ''

def norm(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()

# --- panoramica: note e alzate principali con incremento settimanale
ov = [[v(c) for c in r] for r in D['Overview']['grid']]
titolo = ov[0][0]
note = [r[0].lstrip('• ').strip() for r in ov[2:7] if r[0].startswith('•')]
alzate = []
for i, r in enumerate(ov, start=1):
    if len(r) > 2 and r[0] and re.match(r'^-?[\d.]+$', r[2] or '') and i > 9:
        alzate.append({'riga': i, 'nome': r[0], 'inc': float(r[2]), 'nota': r[3] if len(r) > 3 else ''})

# --- schede tecniche: tutti i fogli che non sono mesi né panoramica
schede = {}
for nome, foglio in D.items():
    if nome in MESI or nome == 'Overview':
        continue
    celle = [c for r in foglio['grid'] for c in r if isinstance(c, dict) and (c.get('v') or c.get('l'))]
    link = next((c.get('l') for c in celle if c.get('l')), '')
    testi = [v(c) for c in celle if v(c) and not c.get('l')]
    sezioni, cur = [], None
    for t in testi[1:]:
        if t in ('Image',):
            continue
        if '\n' not in t and len(t) < 40 and not t.endswith('.'):
            cur = {'titolo': t, 'testo': ''}
            sezioni.append(cur)
        elif cur is not None:
            cur['testo'] = (cur['testo'] + '\n\n' + t).strip()
    schede[norm(nome)] = {'nome': nome.strip(), 'immagini': link, 'sezioni': [s for s in sezioni if s['testo']]}

def trova_scheda(nome):
    n = norm(nome)
    if n in schede:
        return n
    cand = [k for k in schede if n.startswith(k) or k.startswith(n)]
    if not cand:  # es. "Band Lat Pulldown / Straight-arm Pulldown" -> "Band Lat Pulldown Straight-arm"
        parole = set(n.split())
        cand = [k for k in schede if len(set(k.split()) & parole) >= max(2, len(k.split()) - 1)]
    return max(cand, key=len) if cand else ''

def carico(f):
    if not f.startswith('='):
        return None
    m = re.search(r'Overview!\$B\$(\d+)\+\((\d+)\)\*Overview!\$C\$(\d+)', f)
    if not m:
        return None
    molt = [float(x) for x in re.findall(r'\)\*([\d.]+),2\)', f)]
    return {'riga': int(m.group(1)), 'n': int(m.group(2)), 'molt': molt}

# --- settimane e giorni
settimane, w, d = [], None, None
for mese in MESI:
    for r in D[mese]['grid']:
        c = [v(x) for x in r] + [''] * 6
        a = c[0]
        if not a:
            continue
        if a.lower().startswith('week '):
            m = re.match(r'Week\s+(\d+).*Phase:\s*(.+)$', a)
            w = {'n': int(m.group(1)), 'fase': m.group(2).strip(), 'giorni': []}
            settimane.append(w)
            d = None
        elif a.lower().endswith('weekly plan'):
            continue
        elif re.match(r'^(day|session)\b', a, re.I):
            d = {'titolo': a, 'esercizi': []}
            w['giorni'].append(d)
        elif d is not None and a.lower() != 'exercise':
            d['esercizi'].append({'nome': a, 'serie': c[1], 'rec': c[2], 'note': c[5],
                                  'carico': carico(c[3]), 'scheda': trova_scheda(a)})

senza = sorted({e['nome'] for s in settimane for g in s['giorni'] for e in g['esercizi'] if not e['scheda']})
out.write_text(json.dumps({'fonte': 'GymApp (axed0101/GymApp)', 'titolo': titolo, 'note': note, 'alzate': alzate,
                           'settimane': settimane, 'schede': schede}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(f'{len(settimane)} settimane, {sum(len(s["giorni"]) for s in settimane)} giorni, {len(schede)} schede -> {out} ({out.stat().st_size // 1024} KB)')
print('esercizi senza scheda:', senza or 'nessuno')
