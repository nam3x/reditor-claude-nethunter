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
Hasil: referensi/learned-styles/<slug>.md (dibaca manusia & agen) + <slug>.json (parameter).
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
def analyze(v):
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
    bands, bright, sat = [0.0] * 10, None, None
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
    top_band = max(range(10), key=lambda i: bands[i]) if any(bands) else None
    return {"rasio": "9:16" if h > w else "16:9", "resolusi_sumber": f"{w}x{h}", "dianalisis_dtk": round(dur, 1),
            "potongan": len(cuts), "shot_rata_dtk": round(statistics.mean(shots), 2) if shots else None,
            "shot_p90_dtk": round(sorted(shots)[int(len(shots) * 0.9) - 1], 2) if len(shots) >= 3 else None,
            "potongan_per_10dtk": round(len(cuts) / dur * 10, 1) if dur else None,
            "potongan_3dtk_awal": sum(1 for c in cuts if c <= 3.0),
            "pita_teks_%": bands, "pita_teks_dominan": None if top_band is None else f"{top_band * 10}-{top_band * 10 + 10}% tinggi layar",
            "kecerahan": bright, "saturasi_%": sat}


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
    return P


def write_md(slug, P, path):
    r = P["ringkas"]
    L = [f"# Profil gaya: {slug}", "", f"Sumber: {P['sumber']} · dibuat {P['dibuat']}", "", "## Video yang dipelajari"]
    L += [f"- {v['judul']} ({v.get('views') or '?'} views) — https://youtu.be/{v['id']}" for v in P["video"]]
    L += ["", "## Pola terukur (median)",
          f"- Rasio layar: {r['rasio']}",
          f"- Ritme: shot rata-rata {r['shot_rata_dtk']} dtk (p90 {r['shot_p90_dtk']} dtk), {r['potongan_per_10dtk']} potongan per 10 dtk, {r['potongan_3dtk_awal']} potongan di 3 dtk pertama",
          f"- Bicara: {r['kata_per_dtk']} kata/dtk; loudness {r['loudness_LUFS']} LUFS; musik latar: {', '.join(r['musik_latar']) or 'tidak terukur'}",
          f"- Teks paling sering di pita {r['pita_teks']}", "", "## Hook 0-3 dtk (subtitle, bahan pola, JANGAN disalin)"]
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
    json.dump(act, open(ACTIVE + ".tmp", "w"), indent=1, ensure_ascii=False)
    os.replace(ACTIVE + ".tmp", ACTIVE)
    log(f"gaya aktif -> {slug}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("sumber", nargs="?")
    ap.add_argument("--maks", type=int, default=3)
    ap.add_argument("--nama")
    ap.add_argument("--aktifkan", action="store_true")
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
    rows = []
    for i, v in enumerate(vids, 1):
        log(f"({i}/{len(vids)}) {v['judul'][:60]}")
        try:
            rows.append(analyze(v))
        except subprocess.TimeoutExpired:
            rows.append({"id": v["id"], "judul": v["judul"], "catatan": ["batas waktu habis"]})
    slug = a.nama or slugify(src.split(" ", 1)[1] if " " in src else src)
    P = profile(src, vids, rows)
    json.dump(P, open(os.path.join(STY, slug + ".json"), "w"), indent=1, ensure_ascii=False)
    md = a.out_md or os.path.join(STY, slug + ".md")
    write_md(slug, P, os.path.join(ROOT, md) if not os.path.isabs(md) else md)
    log(f"profil -> referensi/learned-styles/{slug}.json + {os.path.relpath(md if os.path.isabs(md) else os.path.join(ROOT, md), ROOT)}")
    if a.aktifkan or not os.path.exists(ACTIVE):
        activate(slug)
    shutil.rmtree(TMP, ignore_errors=True)


if __name__ == "__main__":
    main()
