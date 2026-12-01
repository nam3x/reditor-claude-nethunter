#!/usr/bin/env python3
"""Storyboard Shorts "HP 128GB kok sisa segini?" -> projects/hp128/manifest.json (komposisi StickExplainer)
Preset: Stick-figure Kok Bisa (Cetakinds), 9:16. Dunia: kamar hangat (indoor); tokoh oranye = penonton, tokoh navy bertopi = "Sistem".
shot = konfigurasi kamera/tokoh di src/stick/StickExplainer.tsx (lihat projects/README.md). ui = elemen layar 2D. at = kata saat elemen muncul.
"""
import json, os

S = []


def sc(id, shot, mood, cap, anchor=None, **kw):
    d = {"id": id, "shot": shot, "mood": mood, "visualType": "stick", "captionText": cap}
    if anchor:
        d["anchor"] = anchor
    d.update(kw)
    S.append(d)


sc("h01-hook", "under", "indoor", "HP 128 giga, kok yang bisa dipakai cuma segini?", energy="T3",
   ui=[{"type": "hookText", "text": "128GB, KOK SISA SEGINI?"}, {"type": "storage", "mode": "full", "at": "segini"}],
   expr="worried", expr2={"expr": "shock", "at": "segini"},
   sfx=[{"file": "sfx_hum", "vol": 0.5}, {"file": "sfx_notif", "at": "segini", "frac": 0.6, "vol": 0.5}])
sc("h02-tipu", "face", "indoor", "Ketipu? Bukan. Dan jawaban yang paling sering kamu dengar, ternyata sudah basi.", "ketipu bukan dan",
   ui=[{"type": "stamp", "text": "KETIPU?", "at": "ketipu"}, {"type": "tag", "text": "JAWABAN BASI?", "color": "#DC2626", "at": "basi"}],
   expr="angry", expr2={"expr": "smug", "at": "bukan"}, sfx=[{"file": "motif_q", "at": "basi", "frac": 0.8, "vol": 0.55}])
sc("h03-populer", "board", "indoor", "Penjelasan populernya begini.", "penjelasan populernya begini",
   ui=[{"type": "tag", "text": "PENJELASAN POPULER", "color": "#1D3A5F", "at": "penjelasan"}], expr="neutral", pose="point")
sc("h04-pabrik", "board", "indoor", "Pabrik menghitung 1 giga sama dengan 1 miliar byte.", "pabrik menghitung satu",
   ui=[{"type": "unit", "icon": "🏭", "label": "PABRIK", "eq": "1 GB = 1.000.000.000 byte", "at": "pabrik"}], expr="happy", pose="point")
sc("h05-komputer", "board", "indoor", "Komputer menghitung pakai kelipatan 1024.", "komputer menghitung pakai",
   ui=[{"type": "unit", "icon": "💻", "label": "KOMPUTER", "eq": "1 GiB = 1.073.741.824 byte", "at": "komputer"}], expr="squint", pose="point")
sc("h06-119", "under", "indoor", "Jadi 128 giga terbaca cuma sekitar 119. Masuk akal, kan?", "jadi 128gb terbaca",
   ui=[{"type": "counter", "from": 128, "to": 119, "suffix": " GB", "at": "terbaca"}], expr="neutral", expr2={"expr": "smug", "at": "masuk"})
sc("h07-tunggu", "face", "dark", "Tunggu dulu.", "tunggu dulu", energy="T2", transitionIn="cut",
   ui=[{"type": "mark", "text": "!", "at": "tunggu"}], expr="shock", freeze=True, musicMute=True, sfx=[{"file": "sfx_tapestop", "vol": 0.6}])
sc("h08-windows", "desk", "indoor", "Itu memang terjadi di laptop Windows.", "itu memang terjadi",
   ui=[{"type": "tag", "text": "LAPTOP WINDOWS", "color": "#0EA5E9", "at": "laptop"}], expr="neutral", pose="point")
sc("h09-berhenti", "phone", "indoor", "Tapi HP kamu sudah lama berhenti menghitung begitu.", "tapi hp kamu",
   ui=[{"type": "strike", "text": "÷ 1024", "at": "berhenti"}], expr="confused")
sc("h10-android", "under", "indoor", "Android sejak versi 8, dan iPhone sekarang, sudah pakai hitungan yang sama dengan pabrik.", "android sejak versi",
   ui=[{"type": "chips", "items": [{"t": "🤖 Android 8+", "at": "android"}, {"t": "📱 iPhone sekarang", "at": "iphone"}, {"t": "= hitungan pabrik ✓", "at": "pabrik"}]}],
   expr="happy", pose="cheer")
sc("h11-kemana", "face", "indoor", "Lalu, ke mana sisanya?", "lalu kemana sisanya", energy="T2",
   ui=[{"type": "mark", "text": "?", "at": "sisanya"}], expr="confused",
   sfx=[{"file": "motif_q", "at": "sisanya", "frac": 0.4, "vol": 0.55}, {"file": "sfx_riser", "at": "sisanya", "frac": 0.4, "offset": 6, "vol": 0.4}])
sc("h12-buka", "under", "indoor", "Buka Pengaturan, masuk ke Penyimpanan. Cari bagian bernama Sistem.", "buka pengaturan masuk",
   ui=[{"type": "storage", "mode": "nav", "at": "pengaturan", "at2": "penyimpanan", "at3": "sistem"}], expr="neutral", pose="phone")
sc("h13-nah", "under", "indoor", "Nah, di situlah ruangmu terpakai.", "nah disitulah ruang",
   ui=[{"type": "storage", "mode": "ring", "at": "ruangmu"}], expr="shock", pose="point")
sc("h14-format", "under", "indoor", "Sebagian dipakai untuk format memori, sisanya untuk sistem operasi yang menjalankan HP-mu.", "sebagian dipakai untuk",
   ui=[{"type": "split", "at": "format", "at2": "sistem"}], expr="neutral", pose="point")
sc("h15-apple", "board", "indoor", "Bahkan Apple menulisnya terang-terangan: kapasitas sebenarnya lebih kecil.", "bahkan apple menulisnya",
   transitionIn="flash", energy="T3",
   ui=[{"type": "quote", "en": "“actual formatted capacity less”", "id": "kapasitas sebenarnya lebih kecil", "at": "apple", "at2": "kapasitas"}],
   expr="shock", pose="point", sfx=[{"file": "sfx_impact", "vol": 0.6}])
sc("h16-rumah", "duo", "indoor", "Jadi HP 128 giga kamu nggak ketipu. Kamu cuma berbagi rumah dengan sistemnya.", "jadi hp 128gb",
   ui=[{"type": "stamp2", "text": "NGGAK KETIPU ✓", "at": "ketipu"}, {"type": "tag", "text": "BERBAGI RUMAH", "color": "#F08A24", "at": "rumah"}],
   expr="happy", energy="T2", major=True, sfx=[{"file": "motif_res", "at": "ketipu", "frac": 0.3, "vol": 0.55}])
sc("h17-komen", "tip", "indoor", "Sistem di HP kamu makan berapa giga? Tulis di komentar.", "sistem di hp",
   ui=[{"type": "comment", "at": "sistem"}], expr="smug", pose="wave")
sc("h18-cta", "tip", "indoor", "Pencet tombol ikuti buat tambah wawasan bareng Cetakinds.", "pencet tombol ikuti", endcard=True, expr="happy", pose="wave")

SOURCES = [
    ("Apple Support", "How storage capacity is measured on Apple devices — Apple Support", "https://support.apple.com/102119",
     "1 GB = 1 miliar byte; iOS 10 ke bawah memakai biner; kapasitas terformat lebih kecil karena format & sistem operasi",
     ["h04-pabrik", "h10-android", "h14-format", "h15-apple"]),
    ("Seagate", "Storage Capacity Measurement Standards — Seagate Support", "https://www.seagate.com/in/en/support/kb/storage-capacity-measurement-standards-194563en/",
     "Produsen penyimpanan memakai nilai desimal", ["h04-pabrik"]),
    ("Wikipedia", "Binary prefix — Wikipedia", "https://en.wikipedia.org/wiki/Binary_prefix",
     "1 GiB = 2^30 = 1.073.741.824 byte; Windows masih memakai GB untuk nilai biner", ["h05-komputer", "h06-119", "h08-windows"]),
    ("Android Developers", "android.text.format.Formatter — Android Developers", "https://developer.android.com/reference/android/text/format/Formatter",
     "Sejak Android O (8), kB = 1000 byte; N ke bawah memakai 1024", ["h10-android"]),
]

manifest = {
    "projectTitle": "HP 128GB kok sisa segini",
    "mode": "short", "fps": 30,
    "audioPath": "audio/voiceover_hp128gb.mp3",
    "musicPath": "stick/hp128/music.wav", "musicVolume": 0.14,
    "style": {"preset": "stickfigure-kokbisa", "brand": "Cetakinds", "caption": "poppins", "confirmed": True, "look": "stick"},
    "disclaimer": None,
    "keywords": ["giga", "gb", "pabrik", "komputer", "miliar", "byte", "windows", "android", "iphone", "sistem", "format", "apple", "ketipu", "basi",
                 "tunggu", "pengaturan", "penyimpanan", "seratus", "sembilan", "belas", "delapan", "seribu", "kecil", "rumah", "operasi"],
    "bigWords": ["ketipu", "basi", "tunggu", "sistem", "kecil"],
    "thumbnail": {"text": ["128GB KOK SISA SEGINI?", "BUKAN KETIPU!", "GB vs GiB SUDAH BASI"], "coverFrame": 20},
    "upload": {
        "title": "Kok Bisa HP 128GB Cuma Sisa Segini? Ternyata Bukan Ketipu",
        "description": "Beli HP 128GB, tapi memori yang bisa dipakai jauh lebih sedikit? Penjelasan \"GB vs GiB\" yang sering kamu dengar ternyata sudah basi untuk HP zaman sekarang. Android sejak versi 8 dan iPhone sekarang sudah menghitung penyimpanan dengan cara yang sama seperti pabrik. Lalu ke mana sisanya? Cek bagian \"Sistem\" di menu Penyimpanan HP kamu.\n\nSistem di HP kamu makan berapa giga? Tulis di komentar!\n\nCatatan: tampilan menu HP di video adalah ilustrasi generik; nama menu bisa sedikit berbeda di tiap merek.",
        "hashtags": ["#memorihppenuh", "#tipshp", "#kokbisa", "#android", "#iphone", "#penyimpananhp", "#faktaunik", "#cetakinds", "#shorts"],
    },
    "sources": [{"short": s, "year": "", "full": f, "url": u, "claim": c, "scenes": scn} for s, f, u, c, scn in SOURCES],
    "scenes": S,
}
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "manifest.json")
json.dump(manifest, open(out, "w"), ensure_ascii=False, indent=1)
print(f"OK {len(S)} shot -> projects/hp128/manifest.json")
