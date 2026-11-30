#!/usr/bin/env python3
"""Storyboard Shorts "Lapisan Web" (surface / deep / dark web) -> manifest.weblayers.json
Preset: Stick-figure Kok Bisa (Cetakinds), 9:16. Dunia: gunung es di laut; kamera turun menembus lapisan, lalu naik lagi
ke puncak di shot terakhir supaya loop ke shot pertama mulus.
shot = konfigurasi kamera/tokoh di src/stick/WebLayers.tsx. ui = elemen layar 2D. at = kata saat elemen muncul.
"""
import json, os

S = []


def sc(id, shot, mood, cap, anchor=None, **kw):
    d = {"id": id, "shot": shot, "mood": mood, "visualType": "stick", "captionText": cap}
    if anchor:
        d["anchor"] = anchor
    d.update(kw)
    S.append(d)


sc("w01-hook", "phone", "day", "Yang kamu lihat di Google, cuma sekitar empat persen dari internet.", energy="T3",
   ui=[{"type": "search", "at": "google"}, {"type": "counter", "to": 4, "suffix": "%", "at": "empat"}], expr="smug")
sc("w02-gunung", "reveal", "day", "Sisanya tersembunyi di bawah, berlapis seperti gunung es.", "sisanya tersembunyi di",
   ui=[{"type": "tag", "text": "GUNUNG ES", "at": "gunung"}], expr="shock")
sc("w03-surface", "tip", "day", "Lapisan pertama, surface web.", "lapisan pertama surface",
   ui=[{"type": "tag", "text": "SURFACE WEB", "color": "#22C55E", "at": "surface"}], expr="happy", pose="wave")
sc("w04-isi", "tip", "day", "Semua yang bisa dicari Google. Berita, video, toko online.", "semua yang bisa",
   ui=[{"type": "chips", "items": [{"t": "📰 berita", "at": "berita"}, {"t": "▶ video", "at": "video"}, {"t": "🛒 toko online", "at": "toko"}]}], expr="happy", pose="point")
sc("w05-deep", "dive", "water", "Tapi turun sedikit, kamu masuk deep web.", "tapi turun sedikit",
   ui=[{"type": "tag", "text": "DEEP WEB", "color": "#38BDF8", "at": "deep"}], expr="worried", pose="swim")
sc("w06-seram", "face", "water", "Kedengarannya seram? Padahal kamu ke sana setiap hari.", "kedengarannya seram padahal",
   ui=[{"type": "mark", "text": "?", "at": "seram"}], expr="scared", expr2={"expr": "smug", "at": "padahal"})
sc("w07-sandi", "board", "water", "Kotak emailmu, akun bankmu, kelas onlinemu. Semua terkunci kata sandi, jadi Google tidak bisa melihatnya.",
   "kotak emailmu akun", ui=[{"type": "locks", "items": [{"t": "Email", "at": "emailmu"}, {"t": "Akun bank", "at": "bankmu"}, {"t": "Kelas online", "at": "kelas"}], "lockAt": "terkunci"}],
   expr="neutral")
sc("w08-dark", "abyss", "dark", "Nah, di dasar paling gelap, ada dark web.", "nah di dasar",
   ui=[{"type": "tag", "text": "DARK WEB", "color": "#EF4444", "at": "dark"}], expr="scared", pose="swim")
sc("w09-tolak", "abyss", "dark", "Di sini, peramban biasa tidak bisa masuk.", "disini peramban biasa",
   ui=[{"type": "browser", "at": "peramban"}, {"type": "stamp", "text": "DITOLAK", "at": "tidak"}], expr="confused")
sc("w10-tor", "relay", "dark", "Kamu butuh Tor, yang melempar koneksimu lewat tiga server, berlapis-lapis seperti bawang.", "kamu butuh tor",
   ui=[{"type": "relays", "at": "tiga"}, {"type": "onion", "at": "bawang"}, {"type": "tag", "text": "TOR", "color": "#A855F7", "at": "tor"}], expr="neutral")
sc("w11-onion", "abyss", "dark", "Alamatnya pun aneh, berakhiran titik onion.", "alamatnya pun aneh",
   ui=[{"type": "address", "at": "alamatnya", "hiAt": "onion"}], expr="squint")
sc("w12-jahat", "hoods", "danger", "Memang, banyak kejahatan bersembunyi di sini.", "memang banyak kejahatan",
   ui=[{"type": "tag", "text": "⚠ BERBAHAYA", "color": "#EF4444", "at": "kejahatan"}], expr="scared")
sc("w13-navy", "lab", "indoor", "Tapi tunggu. Teknologi ini justru lahir dari laboratorium Angkatan Laut Amerika.", "tapi tunggu teknologi",
   transitionIn="flash", energy="T3", ui=[{"type": "tag", "text": "U.S. NAVAL RESEARCH LAB", "color": "#1D3A5F", "at": "laboratorium"}], expr="shock")
sc("w14-bbc", "news", "indoor", "Dan BBC punya situs dark web sendiri, supaya beritanya tetap bisa dibaca di negara yang menyensornya.", "dan bbc punya",
   ui=[{"type": "yearCard", "year": "2019", "chip": "BBC .onion", "at": "bbc"}, {"type": "cross", "at": "menyensornya"}], expr="happy", pose="point")
sc("w15-moral", "split", "dusk", "Jadi yang gelap belum tentu jahat. Yang terang juga belum tentu aman.", "jadi yang gelap",
   ui=[{"type": "stamp", "text": "BELUM TENTU JAHAT", "at": "jahat"}, {"type": "stamp2", "text": "BELUM TENTU AMAN", "at": "aman"}], expr="smug", energy="T2")
sc("w16-cta", "tip", "day", "Pencet tombol ikuti buat tambah wawasan bareng Cetakinds.", "pencet tombol ikuti", endcard=True, expr="happy", pose="wave")
sc("w17-loop", "phone", "day", "Dan lain kali kamu buka Google, ingat.", "dan lain kali", ui=[{"type": "search", "at": "google"}], expr="neutral", loop=True)

SOURCES = [
    ("Britannica", "deep Web — Encyclopaedia Britannica", "https://www.britannica.com/technology/deep-Web",
     "Hanya sekitar 4 persen konten online yang bisa diakses bebas (surface web); sisanya deep web", ["w01-hook", "w02-gunung"]),
    ("Kaspersky", "Darknet, dark web, deep web, and surface web — what's the difference? — Kaspersky Daily (Leonid Grustniy, 1 Feb 2021)",
     "https://www.kaspersky.com/blog/deep-web-dark-web-darknet-surface-web-difference/38623",
     "Surface web = bisa diindeks mesin pencari; deep web = halaman yang tidak bisa diindeks, mis. butuh kata sandi atau langganan",
     ["w04-isi", "w07-sandi"]),
    ("Tor Project", "What Tor is, how it works — Tor Project Support; Tor Browser Manual",
     "https://support.torproject.org/about-tor/how-tor-works/overview/",
     "Tor melewatkan lalu lintas lewat tiga relay dengan enkripsi berlapis; onion services (.onion)", ["w10-tor", "w11-onion"]),
    ("Tor Project FAQ", "Tor Project FAQ (arsip) — Tor lahir dari proyek onion routing Naval Research Lab",
     "https://archive.torproject.org/websites/support.torproject.org/about/", "Tor lahir dari proyek onion routing U.S. Naval Research Laboratory",
     ["w13-navy"]),
    ("NPR", "BBC Launches Tor Mirror Site To Thwart Media Censorship — NPR (24 Okt 2019)",
     "https://www.npr.org/2019/10/24/773060596/bbc-launches-tor-mirror-site-to-thwart-media-censorship",
     "BBC meluncurkan situs Tor (.onion) untuk pembaca di negara yang menyensor", ["w14-bbc"]),
]

manifest = {
    "projectTitle": "Lapisan Web: Surface, Deep, Dark",
    "mode": "short", "fps": 30,
    "audioPath": "audio/voiceover_weblayers.mp3",
    "musicPath": "weblayers/music.wav", "musicVolume": 0.1,
    "style": {"preset": "stickfigure-kokbisa", "brand": "Cetakinds", "caption": "poppins", "confirmed": True, "look": "stick"},
    "disclaimer": None,
    "watermark": {"file": "brand/watermark.png", "pos": "bottom", "width": 0.11, "opacity": 0.9},
    "sources": [{"short": s, "year": "", "full": f, "url": u, "claim": c, "scenes": scn} for s, f, u, c, scn in SOURCES],
    "scenes": S,
}
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "manifest.weblayers.json")
json.dump(manifest, open(out, "w"), ensure_ascii=False, indent=1)
print(f"OK {len(S)} shot -> manifest.weblayers.json")
