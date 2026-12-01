#!/usr/bin/env python3
"""youtube_channel.py — data & analisis channel YouTube (YouTube Data API v3, data publik saja).

  reditor channel sync [ID|@handle]     tarik SEMUA video publik -> kantor/yt-channel-data.json (channel milik)
                                        channel lain -> analisis/yt_channel_<nama>.json (tidak menimpa data milik)
  reditor channel laporan               ringkasan + brief untuk agen -> kantor/yt-channel-brief.md

Analisis: performa tinggi vs rendah per format (Shorts <= 180 dtk / panjang) memakai skor relatif terhadap median
format itu; pola judul (angka, tanda tanya/seru, kata 'Part', panjang), hari/jam unggah, rasio suka & komentar,
dan konsistensi jadwal. Brief dipakai agen (.claude/skills/reditor-nethunter/references/tim-agen.md) untuk menulis
5 judul high-CTR, konsep thumbnail, evaluasi hook 3 detik, deskripsi & tag SEO, serta ide konten.
"""
import datetime as dt, json, os, re, statistics, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.join(ROOT, "editor"))
from yt import get, n  # noqa: E402  (satu klien API untuk seluruh proyek)

OWN = os.environ.get("REDITOR_CHANNEL_ID", "UCFWzPwuzYrViMxDhf7ligBg")
DATA = os.path.join(ROOT, "kantor", "yt-channel-data.json")
BRIEF = os.path.join(ROOT, "kantor", "yt-channel-brief.md")
HARI = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]


def iso_sec(d):
    m = re.match(r"P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", d or "")
    if not m:
        return 0
    dd, h, mi, s = (int(x or 0) for x in m.groups())
    return dd * 86400 + h * 3600 + mi * 60 + s


def resolve(ch):
    q = {"forHandle": ch} if ch.startswith("@") else {"id": ch}
    it = get("channels", part="snippet,statistics,contentDetails", **q).get("items")
    if not it:
        sys.exit(f"channel tidak ditemukan: {ch}")
    return it[0]


def videos_of(ch_item, limit=500):
    up = ch_item["contentDetails"]["relatedPlaylists"]["uploads"]
    ids, tok = [], None
    while len(ids) < limit:
        q = {"part": "contentDetails", "playlistId": up, "maxResults": 50}
        if tok:
            q["pageToken"] = tok
        r = get("playlistItems", **q)
        ids += [i["contentDetails"]["videoId"] for i in r.get("items", [])]
        tok = r.get("nextPageToken")
        if not tok:
            break
    out = []
    for i in range(0, len(ids), 50):
        for v in get("videos", part="snippet,statistics,contentDetails", id=",".join(ids[i:i + 50])).get("items", []):
            st, sn = v["statistics"], v["snippet"]
            sec = iso_sec(v["contentDetails"]["duration"])
            t = dt.datetime.fromisoformat(sn["publishedAt"].replace("Z", "+00:00")).astimezone(dt.timezone(dt.timedelta(hours=7)))
            views = n(st.get("viewCount"))
            out.append({"id": v["id"], "url": f"https://youtu.be/{v['id']}", "judul": sn["title"], "tayang": t.strftime("%Y-%m-%d %H:%M"),
                        "hari": HARI[t.weekday()], "jam": t.hour, "durasi_dtk": sec, "format": "short" if sec <= 180 else "panjang",
                        "views": views, "suka": n(st.get("likeCount")), "komentar": n(st.get("commentCount")),
                        "rasio_suka": round(n(st.get("likeCount")) / views * 100, 2) if views else 0.0,
                        "tags": sn.get("tags", [])[:20]})
    return out


def judul_fitur(t):
    return {"angka": bool(re.search(r"\d", t)), "tanya": "?" in t, "seru": "!" in t, "part": bool(re.search(r"(?i)\bpart\b|bagian \d|\d+/\d+", t)),
            "panjang": len(t), "kok_bisa": bool(re.search(r"(?i)\bkok\b|kenapa|bagaimana", t))}


def analisis(vs):
    res = {}
    for fmt in ("short", "panjang"):
        g = [v for v in vs if v["format"] == fmt]
        if not g:
            continue
        med = statistics.median(v["views"] for v in g) or 1
        for v in g:
            v["skor"] = round(v["views"] / med, 2)
        g.sort(key=lambda v: v["skor"], reverse=True)
        k = max(1, len(g) // 4)
        top, bot = g[:k], g[-k:]

        def ratio(sub, key):
            return round(sum(judul_fitur(v["judul"])[key] for v in sub) / len(sub) * 100)

        res[fmt] = {
            "jumlah": len(g), "median_views": int(med), "rata_rasio_suka": round(statistics.mean(v["rasio_suka"] for v in g), 2),
            "tertinggi": [{k2: v[k2] for k2 in ("judul", "views", "skor", "rasio_suka", "url", "tayang")} for v in top],
            "terendah": [{k2: v[k2] for k2 in ("judul", "views", "skor", "rasio_suka", "url", "tayang")} for v in bot],
            "pola_judul_%": {f: {"atas": ratio(top, f), "bawah": ratio(bot, f)} for f in ("angka", "tanya", "seru", "part", "kok_bisa")},
            "panjang_judul": {"atas": round(statistics.mean(len(v["judul"]) for v in top)), "bawah": round(statistics.mean(len(v["judul"]) for v in bot))},
        }
    # jadwal & konsistensi
    days = sorted({v["tayang"][:10] for v in vs})
    if len(days) > 1:
        d0 = [dt.date.fromisoformat(d) for d in days]
        gaps = [(b - a).days for a, b in zip(d0, d0[1:])]
        res["jadwal"] = {"hari_unggah": len(days), "jeda_rata_hari": round(statistics.mean(gaps), 1), "jeda_terlama_hari": max(gaps),
                         "unggah_terakhir": days[-1],
                         "per_hari": {h: sum(1 for v in vs if v["hari"] == h) for h in HARI},
                         "per_jam": {str(j): sum(1 for v in vs if v["jam"] == j) for j in sorted({v["jam"] for v in vs})}}
    return res


def sync(ch=OWN):
    c = resolve(ch)
    vs = videos_of(c)
    st = c["statistics"]
    own = c["id"] == OWN
    data = {"channel_id": c["id"], "nama": c["snippet"]["title"], "handle": c["snippet"].get("customUrl"), "milik_sendiri": own,
            "diambil": dt.datetime.now().strftime("%Y-%m-%d %H:%M"), "subscriber": n(st.get("subscriberCount")),
            "views": n(st.get("viewCount")), "jumlah_video": n(st.get("videoCount")), "video": vs, "analisis": analisis(vs)}
    path = DATA if own else os.path.join(ROOT, "analisis", "yt_channel_" + re.sub(r"[^a-z0-9]+", "-", data["nama"].lower()).strip("-") + ".json")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    json.dump(data, open(path + ".tmp", "w"), ensure_ascii=False, indent=1)
    os.replace(path + ".tmp", path)
    print(f"[channel] {data['nama']} ({data['handle']}): {data['subscriber']} subscriber, {len(vs)} video -> {os.path.relpath(path, ROOT)}")
    if own:
        laporan()
    return data


def laporan():
    if not os.path.exists(DATA):
        sys.exit("belum ada data: jalankan `reditor channel sync` dulu")
    d = json.load(open(DATA))
    A = d["analisis"]
    L = [f"# Brief channel {d['nama']} ({d['handle']})", "", f"Diambil {d['diambil']} · {d['subscriber']} subscriber · {d['jumlah_video']} video · {d['views']} views", ""]
    for fmt, x in ((k, A[k]) for k in ("short", "panjang") if k in A):
        L += [f"## {'Shorts' if fmt == 'short' else 'Video panjang'} ({x['jumlah']} video, median {x['median_views']} views, rasio suka rata-rata {x['rata_rasio_suka']}%)", "",
              "Performa tertinggi (skor = views ÷ median format):"]
        L += [f"- {v['skor']}x · {v['views']} views · suka {v['rasio_suka']}% — {v['judul']}" for v in x["tertinggi"]]
        L += ["", "Performa terendah:"] + [f"- {v['skor']}x · {v['views']} views — {v['judul']}" for v in x["terendah"]]
        L += ["", "Pola judul (% video atas vs bawah): " + ", ".join(f"{k} {v['atas']}/{v['bawah']}" for k, v in x["pola_judul_%"].items()),
              f"Panjang judul rata-rata: atas {x['panjang_judul']['atas']} vs bawah {x['panjang_judul']['bawah']} karakter", ""]
    if "jadwal" in A:
        j = A["jadwal"]
        L += ["## Jadwal", f"{j['hari_unggah']} hari unggah, jeda rata-rata {j['jeda_rata_hari']} hari, terlama {j['jeda_terlama_hari']} hari, terakhir {j['unggah_terakhir']}.",
              "Per hari: " + ", ".join(f"{h} {c}" for h, c in j["per_hari"].items() if c), ""]
    L += ["## Tugas agen (pakai data di atas, jangan mengarang angka)",
          "1. 5 variasi judul high-CTR per video baru (<= 60 karakter, subjek di 40 karakter pertama, pola judul video atas).",
          "2. Konsep thumbnail: 1 objek besar + maks 3 kata, tidak mengulang judul.",
          "3. Evaluasi hook 3 detik: larangan/kontradiksi/pertanyaan dengan taruhan jelas, visual bergerak di frame 0.",
          "4. Deskripsi (2 baris pertama = kueri pencarian), tag disambiguasi <= 15, hashtag <= 5.",
          "5. 3 ide konten berpotensi viral yang memperluas pola video atas (cek outlier pesaing dengan `reditor yt cari`).", ""]
    open(BRIEF, "w").write("\n".join(L))
    print(f"-> {os.path.relpath(BRIEF, ROOT)}")


def main():
    a = sys.argv[1:]
    if not a or a[0] in ("-h", "--help", "help"):
        print(__doc__); return
    if a[0] == "sync":
        sync(a[1] if len(a) > 1 else OWN)
    elif a[0] == "laporan":
        laporan()
    else:
        print(__doc__); sys.exit(2)


if __name__ == "__main__":
    main()
