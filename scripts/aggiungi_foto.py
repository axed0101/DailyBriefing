#!/usr/bin/env python3
"""Aggiunge le foto al briefing prima della pubblicazione.

- Per ogni notizia: prende la foto di anteprima (og:image) dell'articolo della
  prima fonte in `link` e la salva nel campo `immagine`.
- Per ogni barca: cerca una foto dell'esterno (`foto_esterno`) e una degli
  interni (`foto_interno`) con una ricerca immagini.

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
import urllib.parse
import urllib.request

UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/131.0 Safari/537.36")
MAX_IMG = 8 * 1024 * 1024
TIMEOUT = 20


def get(url, referer=None, accept="text/html,application/xhtml+xml,*/*;q=0.8"):
    h = {"User-Agent": UA, "Accept": accept, "Accept-Language": "it-IT,it;q=0.9,en;q=0.8"}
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
    try:
        url = "https://www.bing.com/images/search?" + urllib.parse.urlencode(
            {"q": query, "form": "HDRSC2", "first": "1", "qft": "+filterui:imagesize-large"})
        _, _, body = get(url)
        t = body.decode("utf-8", "ignore")
        for raw in re.findall(r'\bm="(\{.*?\})"', t):
            try:
                m = json.loads(html.unescape(raw))
            except ValueError:
                continue
            if m.get("murl"):
                out.append({"img": m["murl"], "page": m.get("purl", ""),
                            "title": (m.get("t", "") + " " + m.get("desc", "")).strip()})
    except Exception as e:
        print(f"  ! Bing non disponibile ({e})")
    if len(out) < 5:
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
            "cabina", "galley", "cucina", "inside", "belowdeck", "below deck", "sottocoperta", "innen")


def is_interior(r):
    hay = norm(r["title"] + " " + r["page"] + " " + r["img"])
    return any(f" {w} " in hay or w.replace(" ", "") in hay.replace(" ", "") for w in INTERIOR)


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
    name = hashlib.sha1(url.encode()).hexdigest()[:16] + ext[kind]
    os.makedirs(os.path.join(site, "img"), exist_ok=True)
    with open(os.path.join(site, "img", name), "wb") as f:
        f.write(body)
    return "img/" + name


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
        "esterno": [f'"{nome}" yacht', f"{nome} boat exterior"],
        "interno": [f'"{nome}" interior', f"{nome} interior saloon cabin"],
    }[kind]
    for q in queries:
        found = [r for r in search_images(q) if r["img"] not in avoid and matches_boat(r, tokens)]
        if kind == "interno":
            found = [r for r in found if is_interior(r)]
        else:
            found.sort(key=is_interior)  # per l'esterno, prima le foto non degli interni
        for r in found[:6]:
            p = download(r["img"], site, referer=r["page"] or None)
            if p:
                return r["img"], p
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
            for kind in ("esterno", "interno"):
                key = "foto_" + kind
                if b.get(key):
                    used.append(b[key])
                    b[key] = local_or_remote(b[key], site)
                else:
                    src, p = None, None
                    if kind == "esterno" and b.get("prezzo_url"):
                        # la foto di anteprima della pagina sulla barca (prova, annuncio)
                        src = og_image(b["prezzo_url"])
                        p = download(src, site, referer=b["prezzo_url"]) if src else None
                    if not p:
                        src, p = boat_photo(nome, kind, site, avoid=used)
                    if p:
                        used.append(src)
                        b[key] = p
                    print(f"  {kind}: {b.get(key)}  <- {src}")

    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
