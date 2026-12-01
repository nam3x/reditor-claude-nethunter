#!/usr/bin/env python3
"""
stok.py — cari & unduh footage/foto stok berlisensi bebas (Pixabay, Pexels) ke raw-footage/.

  reditor stok cari "ular sawah" [--foto] [--vertikal] [--halaman 2] [--sumber pixabay|pexels|semua]
  reditor stok ambil pixabay:212324 [--foto]          -> raw-footage/pixabay_212324_<tag>.mp4
  reditor stok kredit [file ...]                      -> baris kredit untuk caption.txt

Kunci API dibaca dari env PIXABAY_KEY / PEXELS_KEY atau ~/.config/reditor/keys (baris KEY=nilai).
Hasil pencarian di-cache 24 jam (~/.cache/reditor/stok) sesuai syarat API Pixabay.
Setiap unduhan dicatat di raw-footage/.kredit.json (sumber, pembuat, link, lisensi) untuk caption/kredit.
Yang memilih klip adalah pengguna; skrip ini hanya mencari dan mengunduh pilihan itu.
"""
import argparse, hashlib, json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "raw-footage")
CREDITS = os.path.join(RAW, ".kredit.json")
CACHE = os.path.expanduser("~/.cache/reditor/stok")
UA = "reditor-stok/1.0"
LICENSE = {"pixabay": "Pixabay Content License (gratis, komersial, tanpa atribusi wajib)",
           "pexels": "Pexels License (gratis, tanpa atribusi wajib; kredit dianjurkan)"}


def keys():
    k = {}
    p = os.path.expanduser("~/.config/reditor/keys")
    if os.path.exists(p):
        for ln in open(p):
            if "=" in ln and not ln.lstrip().startswith("#"):
                a, b = ln.strip().split("=", 1)
                k[a.strip()] = b.strip()
    for n in ("PIXABAY_KEY", "PEXELS_KEY"):
        if os.environ.get(n):
            k[n] = os.environ[n]
    return k


def _https_only(url):
    """Tolak skema selain https (mis. file://) sebelum urlopen."""
    if urllib.parse.urlsplit(url).scheme != "https":
        raise SystemExit(f"URL ditolak (hanya https): {url}")
    return url


def get_json(url, headers=None):
    os.makedirs(CACHE, exist_ok=True)
    h = hashlib.sha1((url + json.dumps(headers or {}, sort_keys=True)).encode(), usedforsecurity=False).hexdigest()
    cp = os.path.join(CACHE, h + ".json")
    if os.path.exists(cp) and time.time() - os.path.getmtime(cp) < 86400:
        return json.load(open(cp))
    req = urllib.request.Request(_https_only(url), headers={"User-Agent": UA, **(headers or {})})  # noqa: S310 — skema dicek _https_only
    with urllib.request.urlopen(req, timeout=30) as r:  # noqa: S310  # nosec B310
        data = json.load(r)
    json.dump(data, open(cp, "w"))
    return data


def slug(s, n=24):
    s = re.sub(r"[^a-z0-9]+", "-", (s or "").lower()).strip("-")
    return s[:n].strip("-") or "klip"


# ---------- Pixabay ----------
def pixabay_search(q, foto, vertikal, page, per_page, key, lang):
    base = "https://pixabay.com/api/" if foto else "https://pixabay.com/api/videos/"
    # API video Pixabay tak punya filter orientasi: ambil 200 per halaman lalu saring yang vertikal
    pp = 200 if (vertikal and not foto) else per_page
    prm = {"key": key, "q": q[:100], "page": page, "per_page": pp, "safesearch": "true", "lang": lang}
    if foto:
        prm["image_type"] = "photo"
        if vertikal:
            prm["orientation"] = "vertical"
    d = get_json(base + "?" + urllib.parse.urlencode(prm))
    out = []
    for h in d.get("hits", []):
        if foto:
            w, hh = h.get("imageWidth"), h.get("imageHeight")
            it = {"thumb": h.get("webformatURL") or h.get("previewURL"), "preview": h.get("webformatURL"),
                  "w": w, "h": hh, "duration": None}
        else:
            v = h.get("videos") or {}
            best = v.get("large") or v.get("medium") or {}
            if vertikal and best.get("height", 0) <= best.get("width", 0):
                continue
            w, hh = best.get("width"), best.get("height")
            it = {"thumb": (v.get("small") or best).get("thumbnail") or best.get("thumbnail"),
                  "preview": (v.get("tiny") or v.get("small") or {}).get("url"), "w": w, "h": hh,
                  "duration": h.get("duration")}
        it.update({"id": f"pixabay:{h['id']}", "source": "pixabay", "type": "foto" if foto else "video",
                   "user": h.get("user"), "page": h.get("pageURL"), "tags": h.get("tags", ""),
                   "ai": bool(h.get("isAiGenerated"))})
        out.append(it)
    return out[:max(per_page, 40)], d.get("totalHits", 0)


def pixabay_item(pid, foto, key, maks=1080):
    base = "https://pixabay.com/api/" if foto else "https://pixabay.com/api/videos/"
    d = get_json(base + "?" + urllib.parse.urlencode({"key": key, "id": pid}))
    hits = d.get("hits") or []
    if not hits:
        raise SystemExit(f"pixabay:{pid} tidak ditemukan")
    h = hits[0]
    if foto:
        url, ext = h.get("largeImageURL") or h.get("webformatURL"), ".jpg"
    else:
        v = h["videos"]
        # pilih resolusi terbesar dengan sisi pendek <= 1080 (4K terlalu berat untuk render di HP)
        cands = [x for x in (v.get(k) for k in ("large", "medium", "small", "tiny")) if x and x.get("url")]
        ok = [x for x in cands if min(x["width"], x["height"]) <= maks] or cands[-1:]
        url, ext = ok[0]["url"], ".mp4"
        if maks > 1080:
            ext = f"_{min(ok[0]['width'], ok[0]['height'])}p.mp4"
    tag = (h.get("tags") or "").split(",")[0]
    return {"url": url, "ext": ext, "name": f"pixabay_{pid}_{slug(tag)}{ext}", "user": h.get("user"),
            "page": h.get("pageURL"), "tags": h.get("tags", ""), "ai": bool(h.get("isAiGenerated"))}


# ---------- Pexels ----------
def pexels_search(q, foto, vertikal, page, per_page, key, lang):
    base = "https://api.pexels.com/v1/search" if foto else "https://api.pexels.com/videos/search"
    prm = {"query": q[:100], "page": page, "per_page": per_page, "locale": "id-ID" if lang == "id" else "en-US"}
    if vertikal:
        prm["orientation"] = "portrait"
    d = get_json(base + "?" + urllib.parse.urlencode(prm), {"Authorization": key})
    out = []
    for h in d.get("photos" if foto else "videos", []):
        if foto:
            it = {"thumb": h["src"].get("medium"), "preview": h["src"].get("large"), "w": h.get("width"),
                  "h": h.get("height"), "duration": None, "user": h.get("photographer"), "tags": h.get("alt", "")}
        else:
            it = {"thumb": h.get("image"), "preview": None, "w": h.get("width"), "h": h.get("height"),
                  "duration": h.get("duration"), "user": (h.get("user") or {}).get("name"), "tags": ""}
            small = sorted([f for f in h.get("video_files", []) if f.get("width")], key=lambda f: f["width"])
            if small:
                it["preview"] = small[0].get("link")
        it.update({"id": f"pexels:{h['id']}", "source": "pexels", "type": "foto" if foto else "video",
                   "page": h.get("url"), "ai": False})
        out.append(it)
    return out, d.get("total_results", 0)


def pexels_item(pid, foto, key, maks=1080):
    if foto:
        h = get_json(f"https://api.pexels.com/v1/photos/{pid}", {"Authorization": key})
        url, ext, user, tag = h["src"].get("large2x") or h["src"]["original"], ".jpg", h.get("photographer"), h.get("alt", "")
    else:
        h = get_json(f"https://api.pexels.com/videos/videos/{pid}", {"Authorization": key})
        files = [f for f in h.get("video_files", []) if f.get("width") and f.get("file_type") == "video/mp4"]
        ok = [f for f in files if min(f["width"], f["height"]) <= maks] or files
        ok.sort(key=lambda f: -(f["width"] * f["height"]))
        url, ext, user, tag = ok[0]["link"], ".mp4", (h.get("user") or {}).get("name"), ""
        tag = re.sub(r"^https?://www\.pexels\.com/video/|-\d+/?$", "", h.get("url", ""))
    return {"url": url, "ext": ext, "name": f"pexels_{pid}_{slug(tag)}{ext}", "user": user, "page": h.get("url"),
            "tags": tag, "ai": False}


# ---------- perintah ----------
def search(q, foto=False, vertikal=False, page=1, per_page=24, sumber="semua"):
    k = keys()
    res, total, errs = [], {}, []
    srcs = ["pixabay", "pexels"] if sumber == "semua" else [sumber]
    for s in srcs:
        key = k.get(s.upper() + "_KEY")
        if not key:
            if sumber != "semua":
                errs.append(f"kunci API {s} belum diisi")
            continue
        fn = pixabay_search if s == "pixabay" else pexels_search
        try:
            # kata kunci bisa Inggris atau Indonesia: cari di keduanya, gabungkan (yang lebih relevan dulu)
            en, n_en = fn(q, foto, vertikal, page, per_page, key, "en")
            idn, n_id = fn(q, foto, vertikal, page, per_page, key, "id")
            # hasil lebih sedikit = kecocokan lebih spesifik (bahasa yang salah cenderung "cocok" ke banyak hal)
            first, second = (en, idn) if (n_en and (n_en <= n_id or not n_id)) else (idn, en)
            seen = set()
            items = [it for it in first + second if not (it["id"] in seen or seen.add(it["id"]))]
            res += items
            total[s] = max(n_en, n_id)
        except Exception as e:
            errs.append(f"{s}: {e}")
    return {"items": res, "total": total, "errors": errs,
            "sources": [s for s in ("pixabay", "pexels") if k.get(s.upper() + "_KEY")]}


def fetch(ident, foto=False, progress=True, maks=1080):
    src, _, pid = ident.partition(":")
    if src not in ("pixabay", "pexels") or not pid.isdigit():
        raise SystemExit("format: pixabay:<id> atau pexels:<id>")
    key = keys().get(src.upper() + "_KEY")
    if not key:
        raise SystemExit(f"kunci API {src} belum ada di ~/.config/reditor/keys")
    meta = (pixabay_item if src == "pixabay" else pexels_item)(pid, foto, key, maks)
    os.makedirs(RAW, exist_ok=True)
    dest = os.path.join(RAW, meta["name"])
    if os.path.exists(dest):
        print(f"sudah ada: raw-footage/{meta['name']}")
    else:
        req = urllib.request.Request(_https_only(meta["url"]), headers={"User-Agent": UA})  # noqa: S310 — skema dicek _https_only
        with urllib.request.urlopen(req, timeout=60) as r, open(dest + ".part", "wb") as f:  # noqa: S310  # nosec B310
            total = int(r.headers.get("Content-Length") or 0)
            got, last = 0, 0
            while True:
                b = r.read(1 << 20)
                if not b:
                    break
                f.write(b)
                got += len(b)
                if progress and total and got * 100 // total >= last + 10:
                    last = got * 100 // total
                    print(f"  {last}%  ({got / 1e6:.1f}/{total / 1e6:.1f} MB)", flush=True)
        os.replace(dest + ".part", dest)
        print(f"OK raw-footage/{meta['name']}")
    cr = json.load(open(CREDITS)) if os.path.exists(CREDITS) else {}
    cr[meta["name"]] = {"source": src, "id": pid, "user": meta["user"], "page": meta["page"], "tags": meta["tags"],
                        "license": LICENSE[src], "aiGenerated": meta["ai"], "downloaded": time.strftime("%Y-%m-%d")}
    json.dump(cr, open(CREDITS, "w"), indent=2, ensure_ascii=False)
    return meta["name"]


def credits(files=None):
    cr = json.load(open(CREDITS)) if os.path.exists(CREDITS) else {}
    names = [os.path.basename(f) for f in files] if files else list(cr)
    lines = []
    for n in names:
        c = cr.get(n)
        if c:
            lines.append(f"- {c['user']} / {c['source'].capitalize()} — {c['page']}")
    return lines


def main():
    ap = argparse.ArgumentParser(prog="reditor stok")
    sp = ap.add_subparsers(dest="cmd", required=True)
    a = sp.add_parser("cari")
    a.add_argument("q")
    a.add_argument("--foto", action="store_true")
    a.add_argument("--vertikal", action="store_true")
    a.add_argument("--halaman", type=int, default=1)
    a.add_argument("--sumber", default="semua", choices=["semua", "pixabay", "pexels"])
    a.add_argument("--json", action="store_true")
    b = sp.add_parser("ambil")
    b.add_argument("ids", nargs="+")
    b.add_argument("--foto", action="store_true")
    b.add_argument("--resolusi", type=int, default=1080, help="sisi pendek maksimum (1080 default; 2160 = 4K untuk crop 9:16)")
    c = sp.add_parser("kredit")
    c.add_argument("files", nargs="*")
    o = ap.parse_args()
    if o.cmd == "cari":
        r = search(o.q, o.foto, o.vertikal, o.halaman, 20, o.sumber)
        if o.json:
            return print(json.dumps(r, ensure_ascii=False))
        for e in r["errors"]:
            print("!", e, file=sys.stderr)
        print("total:", r["total"])
        for it in r["items"]:
            dur = f"{it['duration']}s " if it["duration"] else ""
            ai = " [AI]" if it["ai"] else ""
            print(f"{it['id']:<18} {it['w']}x{it['h']} {dur}{(it['tags'] or '')[:50]}{ai}")
        print('\nUnduh: reditor stok ambil <id> [<id> ...]' + (" --foto" if o.foto else ""))
    elif o.cmd == "ambil":
        for i in o.ids:
            fetch(i, o.foto, maks=o.resolusi)
    else:
        ls = credits(o.files)
        print("Kredit footage:\n" + "\n".join(ls) if ls else "(belum ada footage stok)")


if __name__ == "__main__":
    main()
