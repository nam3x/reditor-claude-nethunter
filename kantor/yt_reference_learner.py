#!/usr/bin/env python3
"""yt_reference_learner.py — pelajari gaya video referensi YouTube secara otomatis.

  reditor belajar "<link video|shorts|playlist|channel>" [--maks 3] [--aktifkan] [--nama slug]
  reditor belajar "kata kunci / deskripsi topik"           (cari video teratas lewat API, lalu dipelajari)
  reditor belajar --aktif <slug>                            jadikan profil tersimpan sebagai gaya aktif
  reditor belajar --daftar                                  daftar profil di referensi/learned-styles/

Yang diukur per video (file sementara di .reditor-work/ref/, SELALU dihapus setelah dianalisis):
  hook     : teks 0-3 dtk (subtitle), jumlah potongan gambar di 3 dtk pertama, pola judul
  ritme    : potongan gambar (ffmpeg scdet), rata-rata & p90 durasi shot, potongan per 10 dtk
  tipografi: pita tinggi layar yang paling sering berisi teks (kepadatan tepi kontras tinggi), kecerahan & warna dominan, rasio layar
  audio    : loudness, jeda bicara (silencedetect), kata/dtk, ada tidaknya musik saat jeda bicara
  animasi  : jenis transisi tiap potongan (cut / flash / fade, dari 10 fps), energi gerak di dalam shot, porsi frame diam,
             porsi latar datar (motion graphic vs footage), palet dominan, lembar frame (ikhtisar + hook 0-3 dtk)
Hasil: referensi/learned-styles/<slug>.md (dibaca manusia & agen) + <slug>.json (parameter)
       + <slug>/lembar-*.jpg (frame kecil untuk dianalisis, tidak di-commit)
       + <slug>-animasi.md (skill gaya animasi; ditulis Claude dari lembar frame bila --skill, `claude -p` hanya boleh Read).
--aktifkan menulis referensi/active-style.json -> `reditor produksi` menyalinnya ke studio/src/kit/style.json.
Profil adalah POLA (angka & struktur), bukan salinan: jangan meniru teks, aset, atau desain kanal lain.
"""
import argparse, json, os, re, shutil, statistics, subprocess, sys, time, urllib.parse

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(ROOT, "editor"))
sys.path.insert(0, os.path.join(ROOT, "kantor"))
from yt import get, n  # noqa: E402
from youtube_channel import iso_sec, resolve, videos_of  # noqa: E402

REF = os.path.join(ROOT, "referensi")
STY = os.path.join(REF, "learned-styles")
ACTIVE = os.path.join(REF, "active-style.json")
TMP = os.path.join(ROOT, ".reditor-work", "ref")
STATUS = os.path.join(ROOT, ".reditor-work", "belajar-status.json")  # di luar status/ agar tidak bentrok dengan slug produksi


def log(m):
    print(f"[belajar] {m}", flush=True)
    os.makedirs(os.path.dirname(STATUS), exist_ok=True)
    json.dump({"pesan": m, "waktu": time.time()}, open(STATUS, "w"))


def run(cmd, timeout=600):
    return subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)


def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:48] or "referensi"


# ------------------------------------------------------------------ input -> daftar video
def resolve_input(q, maks):
    u = urllib.parse.urlparse(q if "://" in q else "https://" + q) if re.match(r"^(https?://)?(www\.|m\.)?(youtube\.com|youtu\.be)", q) else None
    if u:
        qs = urllib.parse.parse_qs(u.query)
        if "list" in qs and "v" not in qs:
            pl = qs["list"][0]
            r = get("playlistItems", part="contentDetails", playlistId=pl, maxResults=min(50, maks * 4))
            ids = [i["contentDetails"]["videoId"] for i in r.get("items", [])]
            return "playlist " + pl, rank(ids, maks)
        m = re.search(r"/(shorts|embed|live)/([\w-]{11})", u.path) or re.search(r"youtu\.be/([\w-]{11})", q)
        if m:
            vid = m.group(m.lastindex)
            return "video " + vid, rank([vid], 1)
        if "v" in qs:
            return "video " + qs["v"][0], rank([qs["v"][0]], 1)
        m = re.search(r"/(channel/(UC[\w-]+)|(@[\w.-]+))", u.path)
        if m:
            ch = resolve(m.group(2) or m.group(3))
            vs = videos_of(ch, limit=200)
            vs.sort(key=lambda v: v["views"], reverse=True)
            return "channel " + ch["snippet"]["title"], [{"id": v["id"], "judul": v["judul"], "views": v["views"], "durasi": v["durasi_dtk"]} for v in vs[:maks]]
        sys.exit(f"link YouTube tidak dikenali: {q}")
    # kata kunci / deskripsi
    r = get("search", part="id", q=q, type="video", maxResults=min(25, maks * 5), order="viewCount", relevanceLanguage="id")
    ids = [i["id"]["videoId"] for i in r.get("items", [])]
    if not ids:
        sys.exit(f"tidak ada video untuk kata kunci: {q}")
    return "topik " + q, rank(ids, maks)


def rank(ids, maks):
    v = get("videos", part="snippet,statistics,contentDetails", id=",".join(ids[:50])).get("items", [])
    rows = [{"id": x["id"], "judul": x["snippet"]["title"], "channel": x["snippet"]["channelTitle"], "views": n(x["statistics"].get("viewCount")),
             "durasi": iso_sec(x["contentDetails"]["duration"])} for x in v]
    rows.sort(key=lambda r: r["views"], reverse=True)
    return rows[:maks]


# ------------------------------------------------------------------ analisis satu video
def analyze(v, lembar=None):
    d = os.path.join(TMP, v["id"])
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)
    url = f"https://www.youtube.com/watch?v={v['id']}"
    res = {"id": v["id"], "judul": v["judul"], "views": v.get("views"), "durasi": v.get("durasi"), "catatan": []}
    try:
        # subtitle (Indonesia dulu; satu bahasa saja agar tidak kena 429)
        for lang in ("id.*", "en.*"):
            run(["yt-dlp", "--no-warnings", "--skip-download", "--write-auto-subs", "--write-subs", "--sub-langs", lang,
                 "--sub-format", "json3", "-o", os.path.join(d, "s.%(ext)s"), url], 180)
            if any(f.endswith(".json3") for f in os.listdir(d)):
                break
        words = subs_words(d)
        # video resolusi rendah, maks 120 dtk pertama
        sec = "*0-120" if (v.get("durasi") or 0) > 130 else "*0-inf"
        p = run(["yt-dlp", "--no-warnings", "-S", "res:360,+size", "-f", "bv*+ba/b", "--merge-output-format", "mp4",
                 "--download-sections", sec, "-o", os.path.join(d, "v.%(ext)s"), url], 600)
        vid = os.path.join(d, "v.mp4")
        if not os.path.exists(vid):
            res["catatan"].append("video tidak bisa diunduh (yt-dlp: " + (p.stderr.strip().splitlines() or ["?"])[-1][:120] + "); hanya metadata & subtitle")
            res.update(audio_text(words, None))
            return res
        res.update(visual(vid))
        try:
            res["animasi"] = motion(vid, [float(c) for c in res.pop("_cuts", [])])
        except Exception as e:  # analisis tambahan: jangan gagalkan profil
            res["catatan"].append(f"analisis animasi gagal: {e}"[:160])
        if lembar:
            res["lembar"] = sheets(vid, lembar, v["id"], res.get("dianalisis_dtk") or 0)
        res.update(audio_text(words, vid))
        return res
    finally:
        shutil.rmtree(d, ignore_errors=True)


def subs_words(d):
    f = next((os.path.join(d, x) for x in os.listdir(d) if x.endswith(".json3")), None)
    if not f:
        return []
    J = json.load(open(f))
    out = []
    for ev in J.get("events", []):
        t0 = ev.get("tStartMs", 0) / 1000
        for s in ev.get("segs", []) or []:
            w = s.get("utf8", "").strip()
            if w and w != "\n":
                out.append((t0 + s.get("tOffsetMs", 0) / 1000, w))
    return out


def visual(vid):
    import numpy as np
    pr = json.loads(run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height:format=duration", "-of", "json", vid]).stdout)
    w, h = pr["streams"][0]["width"], pr["streams"][0]["height"]
    dur = float(pr["format"]["duration"])
    sc = run(["ffmpeg", "-hide_banner", "-nostdin", "-i", vid, "-vf", "scale=240:-2,scdet=threshold=10", "-an", "-f", "null", "-"]).stderr
    cuts = [float(x) for x in re.findall(r"lavfi\.scd\.time:\s*([0-9.]+)", sc)]
    shots = [b - a for a, b in zip([0.0] + cuts, cuts + [dur]) if b - a > 0.05]
    # 1 fps grayscale kecil -> pita teks (kepadatan tepi tajam per 10 pita horizontal) + warna
    W2, H2 = 90, int(90 * h / w) // 2 * 2
    raw = subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-v", "error", "-i", vid, "-vf", f"fps=1,scale={W2}:{H2}", "-f", "rawvideo",
                          "-pix_fmt", "rgb24", "-"], capture_output=True, timeout=600).stdout
    fr = np.frombuffer(raw, np.uint8)
    bands, bright, sat, pal, flat = [0.0] * 10, None, None, [], None
    if fr.size >= W2 * H2 * 3:
        k = fr.size // (W2 * H2 * 3)
        F = fr[: k * W2 * H2 * 3].reshape(k, H2, W2, 3).astype(np.float32)
        g = F.mean(axis=3)
        edge = np.abs(np.diff(g, axis=2)) > 60          # tepi tajam (teks/garis kontras)
        prof = edge.mean(axis=(0, 2))
        bands = [round(float(prof[int(i * H2 / 10):int((i + 1) * H2 / 10)].mean()) * 100, 2) for i in range(10)]
        bright = round(float(g.mean()), 1)
        mx, mn = F.max(axis=3), F.min(axis=3)
        sat = round(float(((mx - mn) / (mx + 1e-6)).mean()) * 100, 1)
        pal, flat = palette(F)
    top_band = max(range(10), key=lambda i: bands[i]) if any(bands) else None
    return {"rasio": "9:16" if h > w else "16:9", "resolusi_sumber": f"{w}x{h}", "dianalisis_dtk": round(dur, 1),
            "potongan": len(cuts), "shot_rata_dtk": round(statistics.mean(shots), 2) if shots else None,
            "shot_p90_dtk": round(sorted(shots)[int(len(shots) * 0.9) - 1], 2) if len(shots) >= 3 else None,
            "potongan_per_10dtk": round(len(cuts) / dur * 10, 1) if dur else None,
            "potongan_3dtk_awal": sum(1 for c in cuts if c <= 3.0),
            "pita_teks_%": bands, "pita_teks_dominan": None if top_band is None else f"{top_band * 10}-{top_band * 10 + 10}% tinggi layar",
            "kecerahan": bright, "saturasi_%": sat, "palet": pal, "latar_datar_%": flat, "_cuts": cuts}


def palette(F, k=5):
    """Warna dominan (kuantisasi 4 bit/kanal) + porsi frame berlatar datar (satu warna >= 35% layar)."""
    import numpy as np
    q = (F.astype(np.uint8) >> 4).astype(np.int32)
    code = (q[..., 0] << 8) | (q[..., 1] << 4) | q[..., 2]
    flat = round(float(np.mean([np.bincount(c.ravel(), minlength=4096).max() / c.size >= 0.35 for c in code])) * 100, 1)
    cnt = np.bincount(code.ravel(), minlength=4096)
    out = []
    for c in np.argsort(cnt)[::-1]:
        if cnt[c] / code.size < 0.01 or len(out) >= k:
            break
        rgb = (((c >> 8) & 15) * 16 + 8, ((c >> 4) & 15) * 16 + 8, (c & 15) * 16 + 8)
        if all(sum(abs(a - b) for a, b in zip(rgb, o[1])) > 60 for o in out):   # buang warna yang nyaris sama
            out.append(("#%02X%02X%02X" % rgb, rgb))
    return [h for h, _ in out], flat


def classify_cuts(d, b, cuts, fps=10):
    """d[j] = beda rata-rata frame j vs j-1, b[j] = kecerahan frame j (0-255). Kembalikan jenis tiap potongan."""
    kinds = []
    n_ = len(b)
    for c in cuts:
        i = int(round(c * fps))
        if i < 4 or i + 4 >= n_:
            continue
        lo, hi = i - 4, i + 4
        win = b[i - 2:i + 3]
        edge = max(b[lo], b[hi])
        if max(win) > edge + 35:
            kinds.append("flash")
            continue
        if min(win) < min(b[lo], b[hi]) - 35:
            kinds.append("dip")
            continue
        seg = d[i - 5:i + 6]
        peak = max(seg) if len(seg) else 0
        busy = sum(1 for x in seg if x > 0.35 * peak) if peak > 0 else 0
        kinds.append("fade" if busy >= 4 else "cut")
    return kinds


def motion(vid, cuts, fps=10):
    """Energi gerak di dalam shot & jenis transisi, dari grayscale 64 px pada 10 fps."""
    import numpy as np
    W3 = 64
    pr = json.loads(run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=width,height", "-of", "json", vid]).stdout)
    w, h = pr["streams"][0]["width"], pr["streams"][0]["height"]
    H3 = max(2, int(W3 * h / w) // 2 * 2)
    raw = subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-v", "error", "-i", vid, "-vf", f"fps={fps},scale={W3}:{H3}", "-f", "rawvideo",
                          "-pix_fmt", "gray", "-"], capture_output=True, timeout=600).stdout
    k = len(raw) // (W3 * H3)
    if k < 10:
        return {}
    g = np.frombuffer(raw[: k * W3 * H3], np.uint8).reshape(k, H3, W3).astype(np.float32)
    b = g.mean(axis=(1, 2)).tolist()
    d = [0.0] + np.abs(np.diff(g, axis=0)).mean(axis=(1, 2)).tolist()
    near = set()
    for c in cuts:
        i = int(round(c * fps))
        near.update(range(i - 3, i + 4))
    inside = [d[j] for j in range(1, k) if j not in near]
    kinds = classify_cuts(d, b, cuts, fps)
    tot = max(1, len(kinds))
    return {"transisi": {x: round(kinds.count(x) / tot * 100) for x in ("cut", "flash", "dip", "fade")} if kinds else {},
            "gerak_median": round(float(np.median(inside)), 2) if inside else None,
            "gerak_p90": round(float(np.percentile(inside, 90)), 2) if inside else None,
            "frame_diam_%": round(sum(1 for x in inside if x < 1.0) / max(1, len(inside)) * 100, 1)}


def sheets(vid, outdir, vid_id, dur):
    """Lembar frame kecil: ikhtisar 24 frame merata + hook 0-3 dtk (4 fps). Hanya untuk dianalisis, tidak di-commit."""
    os.makedirs(outdir, exist_ok=True)
    out = []
    jobs = [(f"lembar-{vid_id}-ikhtisar.jpg", ["-vf", f"fps={24 / max(dur, 1):.4f},scale=180:-2,tile=6x4:padding=4"]),
            (f"lembar-{vid_id}-hook.jpg", ["-t", "3", "-vf", "fps=4,scale=180:-2,tile=6x2:padding=4"])]
    for name, args in jobs:
        p = os.path.join(outdir, name)
        run(["ffmpeg", "-hide_banner", "-nostdin", "-v", "error", "-y", "-i", vid] + args + ["-frames:v", "1", "-q:v", "4", p], 300)
        if os.path.exists(p):
            out.append(os.path.relpath(p, ROOT))
    return out


def audio_text(words, vid):
    out = {}
    if words:
        out["hook_0_3dtk"] = " ".join(w for t, w in words if t < 3.0)[:200]
        span = max(1.0, words[-1][0] - words[0][0])
        out["kata_per_dtk"] = round(len(words) / span, 2)
    else:
        out["hook_0_3dtk"] = None
    if vid:
        st = run(["ffmpeg", "-hide_banner", "-nostdin", "-i", vid, "-af", "silencedetect=n=-38dB:d=0.25,ebur128", "-vn", "-f", "null", "-"]).stderr
        sil = [float(x) for x in re.findall(r"silence_duration: ([0-9.]+)", st)]
        I = re.findall(r"I:\s+(-?[0-9.]+) LUFS", st)
        out["loudness_LUFS"] = float(I[-1]) if I else None
        out["jeda_bicara"] = {"jumlah": len(sil), "rata_dtk": round(statistics.mean(sil), 2) if sil else 0}
        # musik: level saat celah antar-kata subtitle (> 0,4 dtk) vs keseluruhan
        if words:
            gaps = [(a[0] + 0.15, b[0] - 0.1) for a, b in zip(words, words[1:]) if b[0] - a[0] > 0.6][:12]
            lv = []
            for s, e in gaps:
                r = run(["ffmpeg", "-hide_banner", "-nostdin", "-ss", f"{s:.2f}", "-t", f"{max(0.2, e - s):.2f}", "-i", vid, "-af", "volumedetect", "-vn", "-f", "null", "-"]).stderr
                m = re.search(r"mean_volume: (-?[0-9.]+)", r)
                if m:
                    lv.append(float(m.group(1)))
            if lv:
                med = statistics.median(lv)
                out["musik_saat_jeda_dB"] = round(med, 1)
                out["musik_latar"] = "ada (terdengar di jeda bicara)" if med > -45 else "tipis/tidak ada"
    return out


# ------------------------------------------------------------------ profil
def profile(src, vids, rows):
    def med(key):
        xs = [r[key] for r in rows if r.get(key) is not None]
        return round(statistics.median(xs), 2) if xs else None
    shot = med("shot_rata_dtk")
    p90 = med("shot_p90_dtk")
    bands = [r["pita_teks_dominan"] for r in rows if r.get("pita_teks_dominan")]
    rasio = [r["rasio"] for r in rows if r.get("rasio")]
    P = {
        "sumber": src, "dibuat": time.strftime("%Y-%m-%d %H:%M"), "video": [{"id": v["id"], "judul": v["judul"], "views": v.get("views")} for v in vids],
        "ringkas": {"rasio": max(set(rasio), key=rasio.count) if rasio else None, "shot_rata_dtk": shot, "shot_p90_dtk": p90,
                    "potongan_per_10dtk": med("potongan_per_10dtk"), "potongan_3dtk_awal": med("potongan_3dtk_awal"),
                    "kata_per_dtk": med("kata_per_dtk"), "loudness_LUFS": med("loudness_LUFS"),
                    "pita_teks": max(set(bands), key=bands.count) if bands else None,
                    "musik_latar": [r.get("musik_latar") for r in rows if r.get("musik_latar")]},
        "detail": rows,
    }
    # parameter yang dipakai pipeline (dibatasi ke rentang aman agar tidak meniru ekstrem)
    # aturan studio: perubahan visual tiap 1,5-2,5 dtk. Referensi yang lebih lambat tidak melonggarkan aturan ini.
    tgt = min(2.5, max(1.5, shot or 2.0))
    P["caption"] = {"wordsPerScreen": 1, "uppercase": False}
    P["pacing"] = {"targetCutSec": round(tgt, 2), "maxStaticSec": round(min(2.5, max(1.8, (p90 or tgt * 1.3))), 2),
                   "catatan": "dibatasi ke aturan studio 1,5-2,5 dtk" if (shot or 0) > 2.5 or (p90 or 0) > 2.5 else ""}
    P["hook"] = {"maxSec": 3}
    P["anim"], P["ringkas"]["animasi"] = anim_params(rows, P["ringkas"].get("potongan_per_10dtk"))
    P["lembar"] = [x for r in rows for x in r.get("lembar", [])]
    return P


# Gaya animasi -> parameter kit (studio/src/kit). Dibatasi ke rentang aman; palet TIDAK diterapkan (desain tetap milik Cetakinds).
CAPTION_IN = {"tenang": {"damping": 18, "stiffness": 160, "fromScale": 0.88},
              "sedang": {"damping": 13, "stiffness": 260, "fromScale": 0.72},
              "energik": {"damping": 12, "stiffness": 320, "fromScale": 0.6}}


def anim_params(rows, cps):
    A = [r["animasi"] for r in rows if r.get("animasi")]
    tr = {}
    for a in A:
        for kk, vv in (a.get("transisi") or {}).items():
            tr[kk] = tr.get(kk, 0) + vv
    tr = {kk: round(vv / max(1, len(A))) for kk, vv in tr.items()}
    gm = [a["gerak_median"] for a in A if a.get("gerak_median") is not None]
    gerak = statistics.median(gm) if gm else None
    flats = [r["latar_datar_%"] for r in rows if r.get("latar_datar_%") is not None]
    flat = statistics.median(flats) if flats else None
    cps = cps or 0
    if cps >= 5 or (gerak or 0) >= 6:
        energi = "energik"
    elif cps < 2.5 and (gerak if gerak is not None else 3) < 2:
        energi = "tenang"
    else:
        energi = "sedang"
    top = max(tr, key=tr.get) if tr else "flash"
    kind = {"flash": "flash", "dip": "fade", "fade": "fade", "cut": "cut"}[top]
    pal = []
    for r in rows:
        for c in r.get("palet") or []:
            if c not in pal:
                pal.append(c)
    ringkas = {"energi": energi, "gerak_median": gerak, "transisi_%": tr, "latar_datar_%": flat,
               "jenis": None if flat is None else ("motion graphic / latar datar" if flat >= 40 else "footage / live action"),
               "palet_referensi": pal[:8]}
    anim = {"energy": energi, "captionIn": CAPTION_IN[energi], "transition": {"kind": kind}}
    return anim, ringkas


def write_md(slug, P, path):
    r = P["ringkas"]
    L = [f"# Profil gaya: {slug}", "", f"Sumber: {P['sumber']} · dibuat {P['dibuat']}", "", "## Video yang dipelajari"]
    L += [f"- {v['judul']} ({v.get('views') or '?'} views) — https://youtu.be/{v['id']}" for v in P["video"]]
    L += ["", "## Pola terukur (median)",
          f"- Rasio layar: {r['rasio']}",
          f"- Ritme: shot rata-rata {r['shot_rata_dtk']} dtk (p90 {r['shot_p90_dtk']} dtk), {r['potongan_per_10dtk']} potongan per 10 dtk, {r['potongan_3dtk_awal']} potongan di 3 dtk pertama",
          f"- Bicara: {r['kata_per_dtk']} kata/dtk; loudness {r['loudness_LUFS']} LUFS; musik latar: {', '.join(r['musik_latar']) or 'tidak terukur'}",
          f"- Teks paling sering di pita {r['pita_teks']}"]
    an = r.get("animasi") or {}
    if an:
        L += ["", "## Gaya animasi (terukur)",
              f"- Energi: {an['energi']} (gerak median {an['gerak_median']}); jenis: {an['jenis'] or '?'} (latar datar {an['latar_datar_%']}%)",
              "- Transisi: " + (", ".join(f"{kk} {vv}%" for kk, vv in an["transisi_%"].items() if vv) or "tidak terukur"),
              f"- Palet referensi (info saja, tidak diterapkan): {' '.join(an['palet_referensi']) or '-'}",
              f"- Dipakai kit: takarir masuk {P['anim']['captionIn']}, transisi adegan '{P['anim']['transition']['kind']}'"]
        if P.get("lembar"):
            L += ["- Lembar frame: " + ", ".join(P["lembar"])]
    L += ["", "## Hook 0-3 dtk (subtitle, bahan pola, JANGAN disalin)"]
    L += [f"- {d.get('hook_0_3dtk') or '(tanpa subtitle)'}" for d in P["detail"]]
    L += ["", "## Dipakai pipeline (referensi/active-style.json bila diaktifkan)",
          f"- pacing.targetCutSec = {P['pacing']['targetCutSec']} dtk, pacing.maxStaticSec = {P['pacing']['maxStaticSec']} dtk (dicek QC `reditor produksi`)",
          f"- caption.wordsPerScreen = {P['caption']['wordsPerScreen']}", "",
          "## Cara pakai untuk agen",
          "- Naskah: tiru STRUKTUR hook (jenis pembuka, panjang, taruhan), bukan kalimatnya.",
          "- Editor/VFX: samakan ritme potongan & posisi teks; palet, aset, dan desain tetap milik Cetakinds.",
          "- Catatan teknis: " + "; ".join(c for d in P["detail"] for c in d.get("catatan", [])) if any(d.get("catatan") for d in P["detail"]) else "- Catatan teknis: semua video berhasil dianalisis."]
    open(path, "w").write("\n".join(L) + "\n")


def activate(slug):
    p = os.path.join(STY, slug + ".json")
    if not os.path.exists(p):
        sys.exit(f"profil tidak ada: {p}")
    P = json.load(open(p))
    act = {"slug": slug, "caption": P["caption"], "pacing": P["pacing"], "hook": P["hook"], "ringkas": P["ringkas"], "aktif_sejak": time.strftime("%Y-%m-%d %H:%M")}
    if P.get("anim"):
        act["anim"] = P["anim"]
    skill = os.path.join(STY, slug + "-animasi.md")
    if os.path.exists(skill):
        act["skill_animasi"] = os.path.relpath(skill, ROOT)
    json.dump(act, open(ACTIVE + ".tmp", "w"), indent=1, ensure_ascii=False)
    os.replace(ACTIVE + ".tmp", ACTIVE)
    log(f"gaya aktif -> {slug}")


SKILL_PROMPT = """Kamu adalah agen VFX/Editor Studio Cetakinds. Pelajari GAYA ANIMASI dari video referensi lewat lembar frame berikut
(baca tiap gambar dengan tool Read): {lembar}
Data terukur (JSON): {data}

Tulis skill gaya animasi dalam Markdown berbahasa Indonesia untuk dipakai agen saat membuat komposisi Remotion di studio/src/kit.
Judul '# Skill animasi: {slug}'. Bagian wajib:
1. Ringkasan gaya (3 kalimat).
2. Tipografi & takarir: bobot, kapital, posisi, cara teks masuk/keluar (pop, slide, ketik, mask), penekanan kata.
3. Gerak kamera & elemen: zoom/pan/shake, parallax, easing (spring/linear), durasi tipikal dalam frame @30 fps.
4. Transisi antar-adegan: jenis dan kapan dipakai.
5. Komposisi & latar: footage/ilustrasi/latar datar, layer, ikon/stiker, kepadatan.
6. Resep Remotion: 4-8 butir konkret (komponen kit yang dipakai: WordCaption, Scenes, useSp, SourceChip; nilai spring/interpolate).
7. Larangan: jangan menyalin teks, logo, karakter, aset, atau palet merek referensi; palet & desain tetap milik Cetakinds; tanpa watermark.
Hanya yang terlihat di frame atau data; tandai dugaan dengan '(dugaan)'. Keluarkan HANYA isi Markdown, tanpa pembuka/penutup."""


def write_skill(slug, P):
    """Minta Claude Code (claude -p, hanya tool Read) menulis <slug>-animasi.md dari lembar frame + data terukur."""
    claude = shutil.which("claude") or os.path.expanduser("~/.local/bin/claude")
    if not P.get("lembar"):
        log("skill animasi dilewati: tidak ada lembar frame (video tidak terunduh)")
        return None
    if not os.path.exists(claude):
        log("skill animasi dilewati: perintah claude tidak ditemukan")
        return None
    data = {"ringkas": P["ringkas"], "anim": P.get("anim"), "video": [v["judul"] for v in P["video"]]}
    prompt = SKILL_PROMPT.format(lembar=", ".join(P["lembar"]), data=json.dumps(data, ensure_ascii=False), slug=slug)
    log("menulis skill animasi (Claude membaca lembar frame)")
    try:
        p = subprocess.run([claude, "-p", prompt, "--output-format", "text", "--allowedTools", "Read"], cwd=ROOT,
                           capture_output=True, text=True, timeout=900, stdin=subprocess.DEVNULL)
    except subprocess.TimeoutExpired:
        log("skill animasi gagal: batas waktu habis")
        return None
    txt = p.stdout.strip()
    if p.returncode != 0 or not txt.startswith("#"):
        log("skill animasi gagal: " + (p.stderr.strip() or txt)[-200:])
        return None
    path = os.path.join(STY, slug + "-animasi.md")
    open(path, "w").write(txt + "\n")
    log(f"skill animasi -> {os.path.relpath(path, ROOT)}")
    return path


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("sumber", nargs="?")
    ap.add_argument("--maks", type=int, default=3)
    ap.add_argument("--nama")
    ap.add_argument("--aktifkan", action="store_true")
    ap.add_argument("--skill", action="store_true", help="minta Claude menulis <slug>-animasi.md (skill gaya animasi) dari lembar frame")
    ap.add_argument("--aktif")
    ap.add_argument("--daftar", action="store_true")
    ap.add_argument("--out-md", help="tulis md ke path ini (mis. referensi/cetakinds-base-style.md)")
    a = ap.parse_args()
    os.makedirs(STY, exist_ok=True)
    if a.daftar:
        cur = json.load(open(ACTIVE))["slug"] if os.path.exists(ACTIVE) else None
        for f in sorted(os.listdir(STY)):
            if f.endswith(".json"):
                print(("* " if f[:-5] == cur else "  ") + f[:-5])
        return
    if a.aktif:
        activate(a.aktif); return
    if not a.sumber:
        ap.print_help(); sys.exit(2)
    if not shutil.which("yt-dlp"):
        sys.exit("yt-dlp belum terpasang: pip install --break-system-packages yt-dlp")
    src, vids = resolve_input(a.sumber.strip(), max(1, a.maks))
    log(f"{src}: {len(vids)} video dipelajari")
    slug = a.nama or slugify(src.split(" ", 1)[1] if " " in src else src)
    lembar = os.path.join(STY, slug)
    shutil.rmtree(lembar, ignore_errors=True)
    rows = []
    for i, v in enumerate(vids, 1):
        log(f"({i}/{len(vids)}) {v['judul'][:60]}")
        try:
            rows.append(analyze(v, lembar))
        except subprocess.TimeoutExpired:
            rows.append({"id": v["id"], "judul": v["judul"], "catatan": ["batas waktu habis"]})
    P = profile(src, vids, rows)
    json.dump(P, open(os.path.join(STY, slug + ".json"), "w"), indent=1, ensure_ascii=False)
    md = a.out_md or os.path.join(STY, slug + ".md")
    write_md(slug, P, os.path.join(ROOT, md) if not os.path.isabs(md) else md)
    log(f"profil -> referensi/learned-styles/{slug}.json + {os.path.relpath(md if os.path.isabs(md) else os.path.join(ROOT, md), ROOT)}")
    old_skill = os.path.join(STY, slug + "-animasi.md")
    if a.skill:
        if os.path.exists(old_skill):
            os.remove(old_skill)   # skill lama dari profil sebelumnya tidak boleh menempel ke data baru
        write_skill(slug, P)
    if a.aktifkan or not os.path.exists(ACTIVE):
        activate(slug)
    shutil.rmtree(TMP, ignore_errors=True)


if __name__ == "__main__":
    main()
