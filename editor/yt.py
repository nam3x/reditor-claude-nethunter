#!/usr/bin/env python3
"""reditor yt — data YouTube untuk tim agen (YouTube Data API v3, hanya baca data publik).

  reditor yt cek                              cek kunci API (1 unit kuota)
  reditor yt cari "<kueri>" [--maks 15] [--hari 90]
        video pesaing + skor OUTLIER (views video ÷ rata-rata views per video channel-nya) -> analisis/yt_cari_<kueri>.json
  reditor yt channel <@handle|ID channel>     statistik channel + 10 video terbaru -> kantor (SPK › Channel)
  reditor yt retensi <file.csv> [--slug <proyek>] [--durasi <dtk>]
        baca ekspor "Audience retention" YouTube Studio: titik penonton keluar paling tajam + adegan/kalimat di detik itu

Kunci: baris YOUTUBE_KEY=... di ~/.config/reditor/keys (atau env YOUTUBE_KEY). Kuota gratis 10.000 unit/hari;
`cari` ±102 unit (search 100 + videos 1 + channels 1), `channel` ±3 unit.
"""
import csv
import datetime as dt
import json
import os
import re
import statistics
import sys
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
API = "https://www.googleapis.com/youtube/v3/"


def key():
    k = os.environ.get("YOUTUBE_KEY")
    p = os.path.expanduser("~/.config/reditor/keys")
    if not k and os.path.exists(p):
        for ln in open(p):
            if ln.strip().startswith("YOUTUBE_KEY="):
                k = ln.split("=", 1)[1].strip()
    if not k:
        sys.exit("Kunci YouTube belum ada. Tambahkan baris YOUTUBE_KEY=... ke ~/.config/reditor/keys (lihat `reditor yt -h`).")
    return k


def get(ep, **q):
    q["key"] = key()
    url = API + ep + "?" + urllib.parse.urlencode(q)
    try:
        with urllib.request.urlopen(url, timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            err = json.load(e)["error"]
            msg = f"{err.get('code')} {err.get('message')}"
        except Exception:
            msg = str(e)
        sys.exit(f"YouTube API menolak: {msg}")


def n(x):
    return int(x) if str(x).isdigit() else 0


def ribu(v):
    return f"{v / 1e6:.1f} jt" if v >= 1e6 else f"{v / 1e3:.0f} rb" if v >= 1e3 else str(v)


def cek():
    d = get("videos", part="id", chart="mostPopular", regionCode="ID", maxResults=1)
    print("OK kunci YouTube berfungsi (video populer ID:", d["items"][0]["id"] + ")")


def cari(kueri, maks=15, hari=90):
    since = (dt.datetime.utcnow() - dt.timedelta(days=hari)).strftime("%Y-%m-%dT%H:%M:%SZ")
    s = get("search", part="id", q=kueri, type="video", maxResults=min(50, maks), regionCode="ID", relevanceLanguage="id",
            order="viewCount", publishedAfter=since)
    ids = [i["id"]["videoId"] for i in s.get("items", [])]
    if not ids:
        sys.exit("tidak ada hasil")
    v = get("videos", part="snippet,statistics,contentDetails", id=",".join(ids))["items"]
    chs = list({x["snippet"]["channelId"] for x in v})
    c = {x["id"]: x for x in get("channels", part="snippet,statistics", id=",".join(chs[:50]))["items"]}
    rows = []
    for x in v:
        st, ch = x["statistics"], c.get(x["snippet"]["channelId"], {})
        cs = ch.get("statistics", {})
        avg = n(cs.get("viewCount")) / max(1, n(cs.get("videoCount")))
        views = n(st.get("viewCount"))
        dur = x["contentDetails"]["duration"]
        sec = sum(int(a or 0) * m for a, m in zip(re.match(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", dur).groups(), (3600, 60, 1)))
        rows.append({"judul": x["snippet"]["title"], "channel": x["snippet"]["channelTitle"], "url": f"https://youtu.be/{x['id']}",
                     "tayang": x["snippet"]["publishedAt"][:10], "views": views, "suka": n(st.get("likeCount")),
                     "komentar": n(st.get("commentCount")), "durasi_dtk": sec, "short": sec <= 180,
                     "subscriber": n(cs.get("subscriberCount")), "rata_views_channel": round(avg),
                     "outlier": round(views / avg, 1) if avg else None})
    rows.sort(key=lambda r: r["outlier"] or 0, reverse=True)
    os.makedirs(os.path.join(ROOT, "analisis"), exist_ok=True)
    out = os.path.join(ROOT, "analisis", "yt_cari_" + re.sub(r"[^a-z0-9]+", "-", kueri.lower()).strip("-") + ".json")
    json.dump({"kueri": kueri, "diambil": dt.date.today().isoformat(), "hari": hari, "video": rows}, open(out, "w"), ensure_ascii=False, indent=1)
    print(f"[data] {len(rows)} video '{kueri}' ({hari} hari terakhir), urut skor outlier (views ÷ rata-rata channel):")
    for r in rows:
        print(f"  {r['outlier'] or '-':>6}x  {ribu(r['views']):>7}  {'S' if r['short'] else 'L'}  {r['judul'][:60]}  — {r['channel']}")
    print("->", out)


def channel(h):
    q = {"forHandle": h} if h.startswith("@") else {"id": h}
    it = get("channels", part="snippet,statistics,contentDetails", **q).get("items")
    if not it:
        sys.exit("channel tidak ditemukan")
    ch = it[0]
    up = ch["contentDetails"]["relatedPlaylists"]["uploads"]
    pl = get("playlistItems", part="contentDetails", playlistId=up, maxResults=10).get("items", [])
    vids = get("videos", part="snippet,statistics", id=",".join(p["contentDetails"]["videoId"] for p in pl)).get("items", []) if pl else []
    st = ch["statistics"]
    data = {"nama": ch["snippet"]["title"], "handle": h, "diambil": dt.datetime.now().strftime("%Y-%m-%d %H:%M"),
            "subscriber": n(st.get("subscriberCount")), "views": n(st.get("viewCount")), "video": n(st.get("videoCount")),
            "terbaru": [{"judul": v["snippet"]["title"], "tayang": v["snippet"]["publishedAt"][:10], "views": n(v["statistics"].get("viewCount")),
                         "suka": n(v["statistics"].get("likeCount")), "url": f"https://youtu.be/{v['id']}"} for v in vids]}
    med = statistics.median([v["views"] for v in data["terbaru"]]) if data["terbaru"] else 0
    data["median_views_10"] = int(med)
    p = os.path.join(ROOT, "kantor", "src", "channel.json")
    json.dump(data, open(p + ".tmp", "w"), ensure_ascii=False, indent=1)
    os.replace(p + ".tmp", p)
    print(f"[data] {data['nama']}: {ribu(data['subscriber'])} subscriber · {ribu(data['views'])} views · {data['video']} video · median 10 terbaru {ribu(int(med))}")
    for v in data["terbaru"]:
        print(f"  {ribu(v['views']):>7}  {v['tayang']}  {v['judul'][:70]}")
    print("-> kantor/src/channel.json (tampil di SPK › Channel)")


def retensi(path, slug=None, durasi=None):
    rows = list(csv.reader(open(path, encoding="utf-8-sig")))
    head = [h.lower() for h in rows[0]]
    ip = next((i for i, h in enumerate(head) if "position" in h or "posisi" in h), 0)
    ir = next((i for i, h in enumerate(head) if ("retention" in h or "retensi" in h) and "relative" not in h and "relatif" not in h), 1)
    pts = []
    for r in rows[1:]:
        try:
            pos, ret = float(r[ip].replace(",", ".").rstrip("%")), float(r[ir].replace(",", ".").rstrip("%"))
        except (ValueError, IndexError):
            continue
        pts.append((pos * 100 if pos <= 1.0001 else pos, ret * 100 if ret <= 1.5 and max(1, ret) == 1 else ret))
    if len(pts) < 5:
        sys.exit("CSV tidak dikenali: butuh kolom posisi video (%) dan retensi penonton (%)")
    tl = None
    if slug:
        p = os.path.join(ROOT, "studio", "src", "timeline.stick.json")
        t = json.load(open(p)) if os.path.exists(p) else {}
        tl = t if t.get("slug") == slug else None
        if tl and not durasi:
            durasi = tl["fullDurationInFrames"] / tl.get("fps", 30)
    drops = sorted(((pts[i][1] - pts[i + 1][1], pts[i][0], pts[i + 1][0]) for i in range(len(pts) - 1)), reverse=True)[:5]
    print(f"[data] retensi: awal {pts[0][1]:.0f}% → akhir {pts[-1][1]:.0f}% ({len(pts)} titik)")
    b = next((p for p in pts if p[0] >= 3 * 100 / durasi), None) if durasi else None
    if b:
        print(f"  bertahan setelah 3 dtk pertama (hook): {b[1]:.0f}%")
    print("  5 penurunan paling tajam:")
    for d, a, z in sorted(drops, key=lambda x: x[1]):
        lab = f"{a:.0f}–{z:.0f}%"
        extra = ""
        if durasi:
            s0 = a / 100 * durasi
            lab += f" (±{s0:.1f} dtk)"
            if tl:
                sc = next((s for s in tl["fullScenes"] if s["startFrame"] / 30 <= s0 < (s["startFrame"] + s["durationInFrames"]) / 30), None)
                if sc:
                    extra = f"  ← {sc['id']}: \"{sc['captionText'][:60]}\""
        print(f"    −{d:.1f} poin  {lab}{extra}")
    print("[saran] perbaiki dulu penurunan terbesar: re-hook lebih cepat, potong kalimat pengantar, atau tambahkan visual baru di detik itu.")


def main():
    a = sys.argv[1:]
    if not a or a[0] in ("-h", "--help", "help"):
        print(__doc__)
        return
    opt = lambda k, d=None: a[a.index(k) + 1] if k in a and a.index(k) + 1 < len(a) else d
    if a[0] == "cek":
        cek()
    elif a[0] == "cari" and len(a) > 1:
        cari(a[1], int(opt("--maks", 15)), int(opt("--hari", 90)))
    elif a[0] == "channel" and len(a) > 1:
        channel(a[1])
    elif a[0] == "retensi" and len(a) > 1:
        d = opt("--durasi")
        retensi(a[1], opt("--slug"), float(d) if d else None)
    else:
        print(__doc__)
        sys.exit(2)


if __name__ == "__main__":
    main()
