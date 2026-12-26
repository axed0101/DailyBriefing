#!/usr/bin/env python3
"""Aggiunge le foto al briefing prima della pubblicazione.

- Per ogni notizia: prende la foto di anteprima (og:image) dell'articolo della
  prima fonte in `link` e la salva nel campo `immagine`.
- Per ogni curiosità: l'immagine principale della pagina indicata in
  `immagine_pagina` (di solito la voce di Wikipedia sull'argomento) o, se manca,
  quella della voce di Wikipedia più pertinente.
- Per ogni barca: prende una foto dell'esterno (`foto_esterno`) e una degli
  interni (`foto_interno`) dalla pagina del modello sul sito del cantiere
  (`foto_pagina`); solo se non bastano, prova una ricerca immagini.

Le immagini vengono scaricate nella cartella del sito (img/), così la pagina
non dipende dai blocchi anti-hotlink dei siti di origine. I campi già presenti
in oggi.json non vengono toccati: se il briefing quotidiano scrive già un URL,
viene solo scaricato.

Uso:  python3 scripts/aggiungi_foto.py <cartella_sito>
Usa solo la libreria standard.
"""
import hashlib
import html
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0 Safari/537.36")
MAX_IMG = 8 * 1024 * 1024
TIMEOUT = 20


# Wikimedia chiede ai programmi automatici di presentarsi come tali
WIKI_UA = "BriefingFotoBot/1.0 (personal non-commercial use; Python urllib)"


def is_wiki(url):
    host = urllib.parse.urlparse(url).hostname or ""
    return host.endswith("wikipedia.org") or host.endswith("wikimedia.org")


def get(url, referer=None, accept="text/html,application/xhtml+xml,*/*;q=0.8"):
    if is_wiki(url):
        time.sleep(1)  # niente raffiche di richieste a Wikipedia
    h = {"User-Agent": WIKI_UA if is_wiki(url) else UA, "Accept": accept, "Accept-Language": "it-IT,it;q=0.9,en;q=0.8"}
    if referer:
        h["Referer"] = referer
    req = urllib.request.Request(url, headers=h)
    with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
        return r.geturl(), r.headers.get("Content-Type", ""), r.read(MAX_IMG + 1)


def og_image(page_url):
    """URL dell'immagine di anteprima dell'articolo (og:image / twitter:image)."""
    try:
        final, ctype, body = get(page_url)
    except Exception as e:
        print(f"  ! pagina non raggiungibile: {page_url} ({e})")
        return None
    text = body[:600_000].decode("utf-8", "ignore")
    for tag in re.findall(r"<meta\b[^>]*>", text, re.I):
        attrs = dict((k.lower(), html.unescape(v)) for k, _, v in
                     re.findall(r'([\w:-]+)\s*=\s*(["\'])(.*?)\2', tag, re.S))
        key = (attrs.get("property") or attrs.get("name") or "").lower()
        if key in ("og:image", "og:image:url", "og:image:secure_url", "twitter:image", "twitter:image:src"):
            c = attrs.get("content", "").strip()
            if c:
                return urllib.parse.urljoin(final, c)
    m = re.search(r'<link[^>]+rel=["\']image_src["\'][^>]*href=["\']([^"\']+)', text, re.I)
    return urllib.parse.urljoin(final, html.unescape(m.group(1))) if m else None


def search_images(query, n=30):
    """Ricerca immagini (Bing, poi DuckDuckGo).

    Restituisce una lista di dict {img, page, title} per poter verificare che
    ogni risultato parli davvero della barca cercata."""
    out = []
    for attempt in range(3):
        try:
            url = "https://www.bing.com/images/search?" + urllib.parse.urlencode(
                {"q": query, "form": "HDRSC2", "first": "1", "cc": "us", "setlang": "en"})
            _, _, body = get(url)
            t = body.decode("utf-8", "ignore")
            n0 = len(out)
            for raw in re.findall(r'\bm="(\{.*?\})"', t):
                try:
                    m = json.loads(html.unescape(raw))
                except ValueError:
                    continue
                if m.get("murl"):
                    out.append({"img": m["murl"], "page": m.get("purl", ""),
                                "title": (m.get("t", "") + " " + m.get("desc", "")).strip()})
            if len(out) > n0:
                break
            time.sleep(3 + 4 * attempt)
        except Exception as e:
            print(f"  ! Bing non disponibile ({e})")
            time.sleep(3)
    print(f"  ricerca «{query}»: {len(out)} risultati da Bing")
    if True:
        try:
            _, _, body = get("https://duckduckgo.com/?" + urllib.parse.urlencode({"q": query, "iax": "images", "ia": "images"}))
            vqd = re.search(r'vqd=["\']?([\d-]+)', body.decode("utf-8", "ignore"))
            if vqd:
                _, _, body = get("https://duckduckgo.com/i.js?" + urllib.parse.urlencode(
                    {"l": "it-it", "o": "json", "q": query, "vqd": vqd.group(1), "f": ",,,,,", "p": "1"}),
                    referer="https://duckduckgo.com/", accept="application/json")
                for r in json.loads(body).get("results", []):
                    if r.get("image"):
                        out.append({"img": r["image"], "page": r.get("url", ""), "title": r.get("title", "")})
        except Exception as e:
            print(f"  ! DuckDuckGo non disponibile ({e})")
    seen, res = set(), []
    for r in out:
        if r["img"].startswith("https://") and r["img"] not in seen:
            seen.add(r["img"])
            res.append(r)
    return res[:n]


def norm(s):
    s = urllib.parse.unquote(str(s)).lower()
    return " " + re.sub(r"[^a-z0-9]+", " ", s) + " "


def name_tokens(nome):
    """Parole del nome della barca che devono comparire nel risultato."""
    return [t for t in norm(nome).split() if len(t) > 1 or t.isdigit()]


def matches_boat(r, tokens):
    """Tutte le parole del nome (es. 'bavaria', 'c42') devono comparire nel
    titolo, nella pagina o nell'URL dell'immagine. I numeri del modello possono
    essere attaccati alle lettere (c42 / c 42)."""
    hay = norm(r["title"] + " " + r["page"] + " " + r["img"])
    flat = hay.replace(" ", "")
    for t in tokens:
        if f" {t} " in hay:
            continue
        if any(ch.isdigit() for ch in t) and t in flat:
            continue
        return False
    return True


INTERIOR = ("interior", "interieur", "interni", "interno", "saloon", "salon", "dinette", "cabin",
            "cabina", "galley", "cucina", "inside", "belowdeck", "below deck", "sottocoperta", "innen",
            "stairs", "staircase", "lounge", "dining", "stateroom", "bedroom", "master suite", "owner suite",
            "spa", "gym", "cinema", "library", "bathroom", "suite")


def is_interior(r):
    """Parole intere nel titolo, nella pagina o nel nome del file (non nel
    nome del server, dove 'spa' di 'digitaloceanspaces' darebbe falsi positivi)."""
    hay = norm(r["title"] + " " + urllib.parse.urlparse(r["page"]).path + " " + urllib.parse.urlparse(r["img"]).path)
    hay = re.sub(r"(?<=[a-z])(?=\d)|(?<=\d)(?=[a-z])", " ", hay)
    return any(f" {w} " in hay for w in INTERIOR)


def download(url, site, referer=None):
    """Scarica l'immagine in <site>/img e restituisce il percorso relativo."""
    try:
        _, ctype, body = get(url, referer=referer, accept="image/avif,image/webp,image/*,*/*;q=0.8")
    except Exception as e:
        print(f"  ! immagine non scaricabile: {url} ({e})")
        return None
    if len(body) > MAX_IMG or len(body) < 3000:
        return None
    ext = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/avif": ".avif", "image/gif": ".gif"}
    kind = ctype.split(";")[0].strip().lower()
    if kind not in ext:
        sig = body[:12]
        kind = ("image/jpeg" if sig[:3] == b"\xff\xd8\xff" else
                "image/png" if sig[:4] == b"\x89PNG" else
                "image/webp" if sig[8:12] == b"WEBP" else "")
        if not kind:
            return None
    os.makedirs(os.path.join(site, "img"), exist_ok=True)
    base = hashlib.sha1(url.encode()).hexdigest()[:16]
    small = shrink(body)
    if small:
        body, suffix = small, ".jpg"
    else:
        suffix = ext[kind]
    with open(os.path.join(site, "img", base + suffix), "wb") as f:
        f.write(body)
    return "img/" + base + suffix


def shrink(body, max_w=1100):
    """Riduce la foto (larghezza massima 1100 px, JPEG di qualità 80) così si
    carica in fretta. Senza Pillow, o se il formato non è leggibile, la lascia com'è."""
    try:
        from PIL import Image
        import io
        im = Image.open(io.BytesIO(body))
        im.load()
        if im.width < 300:
            return None
        im = im.convert("RGB")
        if im.width > max_w:
            im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=80, optimize=True, progressive=True)
        return buf.getvalue() if buf.tell() < len(body) or not body[:3] == b"\xff\xd8\xff" else None
    except Exception:
        return None


def local_or_remote(url, site, referer=None):
    return download(url, site, referer) or url


def all_news(data):
    for s in data.get("sezioni", []):
        for n in s.get("notizie", []) or []:
            yield n
        for g in s.get("gruppi", []) or []:
            for n in g.get("notizie", []) or []:
                yield n


def boat_photo(nome, kind, site, avoid=()):
    """Foto dell'esterno o degli interni della barca, solo da risultati che
    citano il nome della barca. Meglio nessuna foto che una sbagliata."""
    tokens = name_tokens(nome)
    queries = {
        "esterno": [f"{nome}", f"{nome} boat exterior", f"{nome} yacht for sale"],
        "interno": [f"{nome} interior", f"{nome} interior saloon cabin", f"{nome} interni"],
    }[kind]
    for q in queries:
        res = search_images(q)
        found = [r for r in res if r["img"] not in avoid and matches_boat(r, tokens)]
        print(f"    {len(found)} risultati citano «{nome}»")
        if not found and os.environ.get("DEBUG_FOTO"):
            for r in res[:8]:
                print("     -", r["title"][:80], "|", r["page"][:80], "|", r["img"][:80])
        if kind == "interno":
            found = [r for r in found if is_interior(r)]
        else:
            found.sort(key=is_interior)  # per l'esterno, prima le foto non degli interni
        for r in found[:6]:
            p = download(r["img"], site, referer=r["page"] or None)
            if p:
                return r["img"], p
    return None, None


def page_images(page_url, nome=""):
    """Foto della pagina del modello sul sito del cantiere.

    Restituisce (esterno, [interni...]): l'esterno è l'immagine di anteprima
    della pagina (og:image) o, se manca, la prima foto grande che non sembra
    degli interni; gli interni sono le foto con interior/saloon/cabin...
    nel testo alternativo o nel nome del file."""
    try:
        final, _, body = get(page_url)
    except Exception as e:
        print(f"  ! pagina del cantiere non raggiungibile: {page_url} ({e})")
        return None, []
    text = body[:3_000_000].decode("utf-8", "ignore")
    cands = []
    for tag in re.findall(r"<(?:img|source)\b[^>]*>", text, re.I):
        attrs = dict((k.lower(), html.unescape(v)) for k, _, v in
                     re.findall(r'([\w:-]+)\s*=\s*(["\'])(.*?)\2', tag, re.S))
        urls = []
        for k in ("data-src", "data-lazy-src", "data-original", "src"):
            if attrs.get(k) and not attrs[k].startswith("data:"):
                urls.append(attrs[k])
        for k in ("data-srcset", "srcset"):
            if attrs.get(k):
                # la variante più grande dello srcset
                parts = [p.strip().split(" ") for p in attrs[k].split(",") if p.strip()]
                def width(p):
                    try:
                        return int(re.sub(r"\D", "", p[1])) if len(p) > 1 else 0
                    except ValueError:
                        return 0
                if parts:
                    urls.insert(0, max(parts, key=width)[0])
        for u in urls:
            u = urllib.parse.urljoin(final, u)
            if not u.startswith("https://") or re.search(r"\.svg|logo|icon|sprite|placeholder|flag", u, re.I):
                continue
            cands.append({"img": u, "page": final, "title": attrs.get("alt", "") + " " + attrs.get("title", "")})
            break
    for u in re.findall(r'https://[^"\'\s<>()]+?\.(?:jpe?g|webp|png)(?:\?[^"\'\s<>()]*)?', text, re.I):
        u = html.unescape(u)
        if not re.search(r"logo|icon|sprite|placeholder|flag", u, re.I):
            cands.append({"img": u, "page": final, "title": ""})
    seen, uniq = set(), []
    for c in cands:
        if c["img"] not in seen:
            seen.add(c["img"])
            uniq.append(c)
    og = og_image(final)
    ext = og or next((c["img"] for c in uniq if not is_interior(c)), None)
    # la pagina può mostrare anche altri modelli del cantiere: per gli interni
    # serve anche il nome del modello (senza il cantiere) nel file o nella descrizione
    model = name_tokens(nome)[1:] or name_tokens(nome)
    ints = [c["img"] for c in uniq if is_interior(c) and c["img"] != ext and (not model or matches_boat(dict(c, page=""), model))]
    # della stessa foto si tiene la versione più grande (…-3840x2560.webp)
    def size(u):
        m = re.search(r"-(\d{3,5})x(\d{3,5})\.\w+$", u)
        return int(m.group(1)) if m else 0
    best = {}
    for u in ints:
        k = re.sub(r"-\d{3,5}x\d{3,5}(\.\w+)$", r"\1", u)
        if k not in best or size(u) > size(best[k]):
            best[k] = u
    ints = list(best.values())
    print(f"  pagina del cantiere: {len(uniq)} immagini, {len(ints)} degli interni")
    if os.environ.get("DEBUG_FOTO"):
        for c in uniq[:60]:
            print("     -", c["img"][:150], "|", c["title"][:60])
    return ext, ints


def wikipedia_page_image(page_url):
    """Immagine principale di una voce di Wikipedia tramite l'API ufficiale."""
    u = urllib.parse.urlparse(page_url)
    m = re.match(r"/wiki/(.+)$", u.path)
    if not m:
        return None
    api = f"https://{u.hostname}/api/rest_v1/page/summary/{m.group(1)}"
    try:
        _, _, body = get(api, accept="application/json")
        j = json.loads(body)
    except Exception as e:
        print(f"  ! Wikipedia non disponibile ({e})")
        return None
    orig = j.get("originalimage") or {}
    thumb = (j.get("thumbnail") or {}).get("source")
    if orig.get("source") and orig.get("width", 99999) <= 2560 and not orig["source"].lower().endswith(".gif"):
        return orig["source"]
    if thumb and "/thumb/" in thumb:
        # Wikimedia accetta solo le misure standard delle miniature
        return re.sub(r"(?<=[/-])\d+px-", "1280px-", thumb)
    return thumb or orig.get("source")


def wikipedia_image(query):
    """Immagine principale della voce di Wikipedia più pertinente (prima in
    italiano, poi in inglese). Restituisce (url, voce) oppure (None, None)."""
    for lang in ("it", "en"):
        url = f"https://{lang}.wikipedia.org/w/api.php?" + urllib.parse.urlencode({
            "action": "query", "format": "json", "generator": "search", "gsrsearch": query,
            "gsrlimit": "4", "prop": "pageimages", "piprop": "thumbnail", "pithumbsize": "1280"})
        try:
            _, _, body = get(url, accept="application/json")
            pages = sorted(json.loads(body).get("query", {}).get("pages", {}).values(), key=lambda p: p.get("index", 99))
        except Exception as e:
            print(f"  ! Wikipedia non disponibile ({e})")
            continue
        for pg in pages:
            src = pg.get("thumbnail", {}).get("source", "")
            if src.startswith("https://") and not re.search(r"\.svg|logo|flag|map", src, re.I):
                return src, pg.get("title")
    return None, None


def main():
    site = sys.argv[1] if len(sys.argv) > 1 else "."
    path = os.path.join(site, "data", "oggi.json")
    with open(path, encoding="utf-8") as f:
        data = json.load(f)

    for n in all_news(data):
        links = [l.get("url") for l in (n.get("link") or []) if isinstance(l, dict) and str(l.get("url", "")).startswith("https://")]
        print("Notizia:", n.get("titolo"))
        img = n.get("immagine")
        if not img:
            for u in links:
                img = og_image(u)
                if img:
                    break
        if img:
            n["immagine"] = local_or_remote(img, site, referer=links[0] if links else None)
            print("  ->", n["immagine"])

    for s in data.get("sezioni", []):
        for b in s.get("barche", []) or []:
            nome = b.get("nome", "").strip()
            if not nome:
                continue
            print("Barca:", nome)
            used = []
            site_ext, site_int = (page_images(b["foto_pagina"], nome) if str(b.get("foto_pagina", "")).startswith("https://")
                                  else (None, []))
            for kind in ("esterno", "interno"):
                key = "foto_" + kind
                if b.get(key):
                    used.append(b[key])
                    b[key] = local_or_remote(b[key], site)
                else:
                    src, p = None, None
                    # 1) la pagina del modello sul sito del cantiere
                    for u in ([site_ext] if kind == "esterno" else site_int[:5]):
                        if u and u not in used:
                            p = download(u, site, referer=b.get("foto_pagina"))
                            if p:
                                src = u
                                break
                    if not p and kind == "esterno" and b.get("prezzo_url"):
                        # la foto di anteprima della pagina sulla barca (prova, annuncio)
                        src = og_image(b["prezzo_url"])
                        p = download(src, site, referer=b["prezzo_url"]) if src else None
                    if not p:
                        src, p = boat_photo(nome, kind, site, avoid=used)
                    if p:
                        used.append(src)
                        b[key] = p
                    print(f"  {kind}: {b.get(key)}  <- {src}")

    curs = [s.get(k) for s in data.get("sezioni", []) for k in ("curiosita", "astrofisica")]
    for c in curs:
        if not isinstance(c, dict):
            continue
        print("Curiosità:", c.get("titolo"))
        src, p = c.get("immagine"), None
        if src:
            p = download(src, site)
        if not p and str(c.get("immagine_pagina", "")).startswith("https://"):
            src = (wikipedia_page_image(c["immagine_pagina"]) if is_wiki(c["immagine_pagina"])
                   else og_image(c["immagine_pagina"]))
            p = download(src, site, referer=c["immagine_pagina"]) if src else None
            if p and "wikipedia.org" in c["immagine_pagina"]:
                c.setdefault("immagine_fonte", "Wikipedia")
        if not p:
            for q in (c.get("immagine_ricerca"),):  # solo se indicata: meglio nessuna immagine che una sbagliata
                if not q:
                    continue
                src, voce = wikipedia_image(q)
                p = download(src, site) if src else None
                if p:
                    c.setdefault("immagine_fonte", "Wikipedia")
                    break
        if p:
            c["immagine"] = p
        else:
            c.pop("immagine", None)
        print(f"  -> {c.get('immagine')}  <- {src}")

    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
