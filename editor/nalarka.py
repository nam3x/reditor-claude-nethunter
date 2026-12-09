#!/usr/bin/env python3
"""reditor nalarka — motion graphic explainer <=60 detik yang durasinya mengikuti voiceover
(skill .claude/skills/motion-graphics-by-nalarka), gaya & karakter meniru referensi.

  reditor nalarka baru <slug> [--topik "..."] [--orientasi 16:9|9:16]   buat studio/projects/<slug>/nalarka.json
  reditor nalarka referensi <slug> <video|gambar ...> [--terapkan]     baca gaya referensi -> gaya-referensi.json + lembar kontak
  reditor nalarka karakter <slug> <gambar> [--id ID] [--nama N] [--kotak x,y,w,h]
                                                                     karakter dari gambar referensi -> spec di nalarka.json
  reditor nalarka karakter-cek <slug>                                lembar pose/ekspresi karakter vs referensi -> out/<slug>-karakter.jpg
  reditor nalarka durasi <slug> [--vo VO/x.mp3]                      ukur VO -> durasi total & frame (berhenti bila > 60 dtk)
  reditor nalarka bangun <slug>                                      sinkron adegan ke VO -> studio/src/nalarka/aktif.json + aset public/
  reditor nalarka still <slug> [frame ...]                           frame inspeksi -> out/<slug>-sheet.jpg
  reditor nalarka render <slug>                                      video bisu Remotion + mix audio -> out/<slug>.mp4 -> cek
  reditor nalarka cek <slug> [file.mp4]                              verifikasi metadata & cacat -> out/<slug>-qc.json
  reditor nalarka musik <slug>                                       musik latar sintetis sederhana (bila tidak ada musik)
  reditor nalarka gambar <slug> [--jumlah N] [--ulang] [--coba 3]    gambar AI (lewat Hermes) dari kolom adegan "gambarAi" -> ai/

Aturan durasi: total = durasi VO + ~1 dtk pembuka + ~1,5 dtk penutup, dibulatkan ke atas ke detik penuh; maks 60 dtk; 30 fps CFR.
"""
import argparse
import difflib
import glob
import json
import math
import os
import re
import shutil
import subprocess
import sys

import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
STUDIO = os.path.join(ROOT, "studio")
AKTIF = os.path.join(STUDIO, "src", "nalarka", "aktif.json")
OUT = os.path.join(ROOT, "out")
WORK = os.path.join(ROOT, ".reditor-work", "nalarka")
FPS = 30
MAKS = 60
PEMBUKA = 1.0
PENUTUP = 1.5
BROWSER = os.environ.get("REDITOR_BROWSER") or ("/usr/bin/chromium" if os.path.exists("/usr/bin/chromium") else "")

GAYA_BAWAAN = {
    "latar": "#F4F1EA", "latar2": "#FFFFFF", "tinta": "#141414", "aksen": "#FFD23F", "aksen2": "#3A86FF",
    "font": "Poppins", "fontIsi": "Inter", "bobot": 800, "sudut": 24, "garis": 0, "bayangan": 0.4, "bayanganKeras": False,
    "tekstur": "grain", "tempo": "sedang", "kapital": False, "ornamen": "bentuk", "latarAlt": "", "preset": "umum", "takarir": "none",
}
# Preset gaya dari referensi pengguna (semua 9:16). Palet/font bawaan; referensi --terapkan & kolom gaya tetap bisa menimpa.
GAYA_PRESET = {
    "umum": {},
    "malam": {"latar": "#161c46", "latar2": "#262c66", "tinta": "#ffffff", "aksen": "#ffc93c", "aksen2": "#5aa9ff", "font": "Poppins",
              "fontIsi": "Poppins", "bobot": 800, "garis": 0, "bayangan": 0.3, "tekstur": "grain", "ornamen": "none", "takarir": "kapital-kuning",
              "tempo": "sedang", "sudut": 22},
    "arsip": {"latar": "#d6c49d", "latar2": "#efe6cf", "tinta": "#1d1a16", "aksen": "#1f6fe0", "aksen2": "#b3261e", "font": "Inter Tight",
              "fontIsi": "JetBrains Mono", "bobot": 800, "garis": 0, "bayangan": 0.5, "tekstur": "kertas", "ornamen": "none",
              "takarir": "sorot-biru", "tempo": "sedang", "kapital": True, "sudut": 4},
    "editorial": {"latar": "#e6e3e1", "latar2": "#ffffff", "tinta": "#111111", "aksen": "#d40f1d", "aksen2": "#111111", "font": "Inter Tight",
                  "fontIsi": "Inter", "bobot": 700, "garis": 0, "bayangan": 0.2, "tekstur": "grain", "ornamen": "none", "takarir": "none",
                  "tempo": "sedang", "sudut": 0},
    "ui": {"latar": "#0b0d10", "latar2": "#f5f5f7", "tinta": "#ffffff", "aksen": "#1d6b33", "aksen2": "#ff3b30", "font": "Inter Tight",
           "fontIsi": "Inter", "bobot": 800, "garis": 0, "bayangan": 0.3, "tekstur": "grain", "ornamen": "none", "takarir": "putih-tegas",
           "tempo": "cepat", "sudut": 28},
    "klip": {"latar": "#000000", "latar2": "#1b1b1b", "tinta": "#ffffff", "aksen": "#ffd23f", "aksen2": "#3a86ff", "font": "Poppins",
             "fontIsi": "Inter", "bobot": 800, "garis": 0, "bayangan": 0.3, "tekstur": "none", "ornamen": "none", "takarir": "kapital-kuning",
             "tempo": "sedang"},
}
KARAKTER_BAWAAN = {
    "nama": "Nara", "kepalaRasio": 0.27, "lebarBadan": 1.0, "bentukKepala": "bulat", "kulit": "#f2c29b", "rambutWarna": "#2b2230",
    "rambut": "pendek", "mata": "oval", "mataWarna": "#3b2a20", "alis": True, "pipi": True, "baju": "kaos", "bajuWarna": "#ffd23f",
    "bajuAksen": "", "celanaWarna": "#2f3e63", "rok": False, "sepatuWarna": "#222222", "garisTepi": 6, "warnaGaris": "#1b1b1f",
    "arsir": "cel", "aksesori": [],
}
FONT_FILE = {  # famili -> (folder sumber relatif ROOT, file)
    "Poppins": [("editor/gaya/fonts", "poppins-latin-400-normal.woff2"), ("editor/gaya/fonts", "poppins-latin-500-normal.woff2"),
                ("editor/gaya/fonts", "poppins-latin-600-normal.woff2"), ("editor/gaya/engine/kartun-cerah/fonts", "Poppins-Bold.ttf")],
    "Inter": [("editor/gaya/fonts", "inter-500-normal.woff2"), ("editor/gaya/fonts", "inter-600-normal.woff2"), ("editor/gaya/fonts", "inter-700-normal.woff2")],
    "Inter Tight": [("editor/gaya/fonts", "inter-tight-latin-700-normal.woff2"), ("editor/gaya/fonts", "inter-tight-latin-800-normal.woff2")],
    "Pixelify Sans": [("editor/gaya/fonts", "PixelifySans-700-normal.woff2")],
    "JetBrains Mono": [("editor/gaya/fonts", "jetbrains-mono-latin-500-normal.woff2")],
    "Lora": [("editor/gaya/engine/kartun-cerah/fonts", "Lora-Variable.ttf")],
}
JENIS = {"judul", "kata", "angka", "daftar", "banding", "karakter", "gambar", "diagram", "kutipan", "penutup",
         "gali", "arsip", "editorial", "dinding", "hp", "pil", "klip", "kota"}
KOLOM_UMUM = {"id", "jenis", "teks", "layar", "transisi", "gambar", "karakter", "daftar", "simpul", "banding", "takarirTekan",
              "gambarAi", "gambarAiGaya", "gambarAiPotong",
              "label", "judul", "sub", "angka", "satuan", "latar", "sumber"}
TRANSISI = {"potong", "wipe", "whip", "skala", "bentuk", "mask", "geser"}
EXT_GAMBAR = (".png", ".jpg", ".jpeg", ".webp")
EXT_VIDEO = (".mp4", ".mov", ".mkv", ".webm", ".gif")


# ================================================================== util
def sh(cmd, **kw):
    print("$", " ".join(str(c) for c in cmd), flush=True)
    return subprocess.run(cmd, check=True, **kw)


def keluar(msg):
    print(f"[nalarka] {msg}", file=sys.stderr)
    sys.exit(2)


def proj_dir(slug):
    return os.path.join(STUDIO, "projects", slug)


def muat(slug):
    p = os.path.join(proj_dir(slug), "nalarka.json")
    if not os.path.exists(p):
        keluar(f"belum ada {p} — jalankan: reditor nalarka baru {slug}")
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def simpan(slug, d):
    p = os.path.join(proj_dir(slug), "nalarka.json")
    with open(p, "w", encoding="utf-8") as f:
        json.dump(d, f, indent=2, ensure_ascii=False)
    return p


def cari_file(nama, slug=None):
    """Cari file pengguna di proyek, folder input, atau path apa adanya."""
    if not nama:
        return None
    if os.path.isabs(nama) and os.path.exists(nama):
        return nama
    calon = [os.path.join(ROOT, nama)]
    if slug:
        calon.append(os.path.join(proj_dir(slug), nama))
    for d in ("referensi", "raw-footage", "VO", "Musik", "VFX"):
        calon.append(os.path.join(ROOT, d, nama))
    for c in calon:
        if os.path.exists(c):
            return c
    # tanpa ekstensi ("gambar1")
    for c in calon:
        hit = sorted(glob.glob(glob.escape(c) + ".*"))
        if hit:
            return hit[0]
    return None


def ffprobe_dur(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True)
    try:
        return float(r.stdout.strip())
    except ValueError:
        keluar(f"tidak bisa membaca durasi {path} (file rusak?)")


def hitung_durasi(vo_dur, target=None):
    """(total_detik, frame). Rumus skill: VO + 1 + 1,5 dibulatkan ke atas; target pengguna dipakai bila muat."""
    butuh = vo_dur + PEMBUKA + PENUTUP
    total = int(math.ceil(butuh - 1e-6))
    if target:
        if target + 1e-6 < butuh:
            return None, f"target {target} dtk tidak muat: VO {vo_dur:.2f} dtk + pembuka/penutup = {butuh:.2f} dtk"
        total = int(math.ceil(target - 1e-6))
    if total > MAKS:
        return None, (f"VO {vo_dur:.2f} dtk -> video {total} dtk melebihi batas {MAKS} dtk. "
                      "Pilih: persingkat naskah, rekam ulang VO, atau solusi lain. VO tidak boleh dipotong/dipercepat.")
    return total, None


def norm(w):
    return re.sub(r"[^\w%]", "", w.lower())


def suku_kata(w):
    return max(1, len(re.findall(r"[aiueoAIUEO]+", w)))


def hex_(c):
    return "#%02x%02x%02x" % tuple(int(max(0, min(255, v))) for v in c[:3])


def luma(c):
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def satur(c):
    mx, mn = max(c[:3]), min(c[:3])
    return 0 if mx == 0 else (mx - mn) / mx


def kmeans(px, k, iters=18, seed=7):
    """k-means deterministik sederhana (numpy). px: (N,3) float."""
    rng = np.random.default_rng(seed)
    if len(px) <= k:
        return px, np.ones(len(px))
    c = px[rng.choice(len(px), k, replace=False)]
    for _ in range(iters):
        d = ((px[:, None, :] - c[None, :, :]) ** 2).sum(-1)
        lab = d.argmin(1)
        for j in range(k):
            m = px[lab == j]
            if len(m):
                c[j] = m.mean(0)
    d = ((px[:, None, :] - c[None, :, :]) ** 2).sum(-1)
    lab = d.argmin(1)
    cnt = np.bincount(lab, minlength=k).astype(float)
    return c, cnt / cnt.sum()


# ================================================================== baru
def cmd_baru(a):
    d = proj_dir(a.slug)
    p = os.path.join(d, "nalarka.json")
    if os.path.exists(p):
        keluar(f"sudah ada: {p}")
    os.makedirs(d, exist_ok=True)
    data = {
        "slug": a.slug,
        "topik": a.topik or "",
        "orientasi": a.orientasi,
        "naskah": f"naskah/{a.slug}.txt",
        "vo": None,
        "musik": None,
        "target_durasi": None,
        "sfx_transisi": True,
        "gaya": {"preset": a.preset},
        "karakter": {},
        "adegan": [
            {"jenis": "judul", "teks": "", "layar": "Judul *pembuka*", "label": "Tahukah kamu?", "transisi": "potong"},
            {"jenis": "kata", "teks": "kalimat naskah yang diucapkan di adegan ini", "layar": "teks *kunci* di layar", "transisi": "mask"},
            {"jenis": "penutup", "teks": "", "layar": "kalimat *penutup*", "transisi": "bentuk"},
        ],
    }
    simpan(a.slug, data)
    os.makedirs(os.path.join(ROOT, "naskah"), exist_ok=True)
    print(f"OK {p}\nLangkah: tulis naskah -> naskah/{a.slug}.txt, lalu BERHENTI menunggu voiceover pengguna (VO/).")


# ================================================================== referensi
def ekstrak_frame(path, fps=2, lebar=320):
    """Kembalikan list array RGB (uint8) dari video/gambar."""
    if path.lower().endswith(EXT_GAMBAR):
        from PIL import Image
        im = Image.open(path).convert("RGB")
        im.thumbnail((lebar, lebar * 4))
        return [np.asarray(im)], im.size
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", path],
                       capture_output=True, text=True)
    try:
        w, h = [int(x) for x in r.stdout.strip().split(",")[:2]]
    except ValueError:
        keluar(f"tidak bisa membaca video referensi {path}")
    tinggi = int(round(lebar * h / w / 2)) * 2
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"fps={fps},scale={lebar}:{tinggi}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                         capture_output=True).stdout
    n = len(raw) // (lebar * tinggi * 3)
    arr = np.frombuffer(raw[: n * lebar * tinggi * 3], np.uint8).reshape(n, tinggi, lebar, 3)
    return list(arr), (w, h)


def potongan_adegan(path):
    """Waktu potongan (scene change) via ffmpeg."""
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-vf", "scale=320:-2,select='gt(scene,0.32)',showinfo", "-an", "-f", "null", "-"],
                       capture_output=True, text=True)
    return [float(m) for m in re.findall(r"pts_time:([\d.]+)", r.stderr)]


def analisis_palet(frames):
    px = np.concatenate([f.reshape(-1, 3)[:: max(1, f.size // 3 // 6000)] for f in frames]).astype(float)
    c, w = kmeans(px, 7)
    pal = sorted([(tuple(c[i]), float(w[i])) for i in range(len(c))], key=lambda x: -x[1])
    return pal


def peran_warna(pal):
    latar = pal[0][0]
    sisa = pal[1:]

    def jarak(x, y):
        return math.dist(x, y)

    tinta = max(sisa, key=lambda x: abs(luma(x[0]) - luma(latar)) + 0.2 * x[1] * 255)[0]
    if abs(luma(tinta) - luma(latar)) < 90:  # palet rendah kontras -> tinta hitam/putih
        tinta = (20, 20, 20) if luma(latar) > 128 else (250, 250, 250)
    berwarna = [x for x in sisa if satur(x[0]) > 0.28 and jarak(x[0], latar) > 50 and x[1] > 0.015]
    berwarna.sort(key=lambda x: -(satur(x[0]) * 0.6 + min(x[1], 0.2) * 2))
    aksen = berwarna[0][0] if berwarna else ((255, 210, 63) if luma(latar) > 128 else (255, 200, 40))
    aksen2 = None
    for x in berwarna[1:]:
        if jarak(x[0], aksen) > 90:
            aksen2 = x[0]
            break
    if aksen2 is None:
        aksen2 = (58, 134, 255)
    panel = [x for x in sisa if jarak(x[0], latar) > 18 and abs(luma(x[0]) - luma(latar)) < 70 and satur(x[0]) < 0.3
             and 30 < luma(x[0]) < 245 and jarak(x[0], tinta) > 60]
    latar2 = panel[0][0] if panel else tuple(min(255, v + 30) if luma(latar) < 128 else max(0, v - 16) for v in latar)
    return {"latar": hex_(latar), "latar2": hex_(latar2), "tinta": hex_(tinta), "aksen": hex_(aksen), "aksen2": hex_(aksen2)}


def analisis_garis(frames):
    """Perkiraan gaya garis tepi & tekstur.
    garis = porsi tepi warna yang diapit garis gelap tipis (khas ilustrasi ber-outline); derau = median laplacian (grain)."""
    rasio, derau = [], []
    for f in frames[:: max(1, len(frames) // 12)]:
        g = f.astype(float).mean(-1)
        gx = np.abs(np.diff(g, axis=1))[:-1, :]
        gy = np.abs(np.diff(g, axis=0))[:, :-1]
        tepi = (gx + gy) > 40
        k = 3
        c = g[k:-k, k:-k]
        fc = f.astype(float)
        garis = np.zeros(c.shape, bool)
        # garis gelap yang memisahkan dua warna BERBEDA = outline; garis di antara warna sama (huruf) diabaikan
        for a1, a2 in (((slice(None, -2 * k), slice(k, -k)), (slice(2 * k, None), slice(k, -k))),
                       ((slice(k, -k), slice(None, -2 * k)), (slice(k, -k), slice(2 * k, None)))):
            n1, n2 = g[a1], g[a2]
            resp = np.minimum(n1, n2) - c
            beda = np.sqrt(((fc[a1] - fc[a2]) ** 2).sum(-1)) > 45
            garis |= (resp > 35) & (c < 90) & beda
        n_tepi = tepi[k:-k, k:-k].sum()
        if n_tepi > 50:
            rasio.append(float(garis.sum() / n_tepi))
        lap = np.abs(g[1:-1, 1:-1] * 4 - g[:-2, 1:-1] - g[2:, 1:-1] - g[1:-1, :-2] - g[1:-1, 2:])
        derau.append(float(np.median(lap)))
    # ambil persentil atas: latar gelap menyembunyikan garis gelap di sebagian frame
    return (float(np.percentile(rasio, 75)) if rasio else 0.0), (float(np.mean(derau)) if derau else 0.0)


def latar_bergantian(frames, pal, peran):
    """Bila sebagian besar shot memakai latar lain yang kontras (mis. navy <-> krem), kembalikan warnanya."""
    cs = np.array([c for c, _ in pal])
    dom = []
    for f in frames:
        px = f.reshape(-1, 3)[::37].astype(float)
        lab = ((px[:, None, :] - cs[None]) ** 2).sum(-1).argmin(1)
        dom.append(int(np.bincount(lab, minlength=len(cs)).argmax()))
    dom = np.array(dom)
    if len(dom) < 4:
        return None
    lain = [i for i in range(1, len(cs)) if (dom == i).mean() >= 0.2]
    if not lain:
        return None
    c = cs[lain[0]]
    if abs(luma(c) - luma(cs[0])) < 60:
        return None
    return hex_(c)


def cmd_referensi(a):
    data = muat(a.slug)
    d = proj_dir(a.slug)
    hasil = {"file": [], "catatan": []}
    semua, ukuran, cut_all, gerak = [], None, [], []
    durasi_total = 0.0
    lembar = os.path.join(d, "referensi-frame")
    shutil.rmtree(lembar, ignore_errors=True)
    os.makedirs(lembar)
    for i, nama in enumerate(a.file):
        path = cari_file(nama, a.slug)
        if not path:
            keluar(f"file referensi tidak ditemukan: {nama}")
        fr, size = ekstrak_frame(path)
        if not fr:
            keluar(f"file referensi tidak bisa dibuka / kosong: {path}")
        ukuran = ukuran or size
        semua += fr
        info = {"path": os.path.relpath(path, ROOT), "ukuran": list(size), "frame": len(fr)}
        if path.lower().endswith(EXT_VIDEO):
            dur = ffprobe_dur(path)
            durasi_total += dur
            cuts = potongan_adegan(path)
            cut_all.append((dur, cuts))
            info.update({"durasi": round(dur, 2), "potongan": len(cuts)})
            g6, _ = ekstrak_frame(path, fps=6, lebar=160)
            if len(g6) > 1:
                st = np.stack(g6).astype(float)
                gerak.append(float(np.abs(np.diff(st, axis=0)).mean()))
        hasil["file"].append(info)
        from PIL import Image
        for j, f in enumerate(fr[:: max(1, len(fr) // 16)][:16]):
            Image.fromarray(f).save(os.path.join(lembar, f"{i:02d}_{j:02d}.jpg"), quality=85)
    pal = analisis_palet(semua)
    peran = peran_warna(pal)
    tepi, derau = analisis_garis(semua)
    alt = latar_bergantian(semua, pal, peran)
    # tempo dari panjang shot rata-rata
    shots = []
    for dur, cuts in cut_all:
        tt = [0.0] + cuts + [dur]
        shots += [b - a_ for a_, b in zip(tt, tt[1:]) if b - a_ > 0.05]
    rata_shot = float(np.mean(shots)) if shots else None
    g_rata = float(np.mean(gerak)) if gerak else None
    if rata_shot is None:
        tempo = "sedang"
    elif rata_shot < 1.3 or (g_rata or 0) > 14:
        tempo = "cepat"
    elif rata_shot < 2.8:
        tempo = "sedang"
    else:
        tempo = "tenang"
    w, h = ukuran
    terang_latar = luma(tuple(int(peran["latar"][k:k + 2], 16) for k in (1, 3, 5)))
    saran = dict(peran)
    saran.update({
        "tempo": tempo,
        "garis": 6 if tepi > 0.28 else (3 if tepi > 0.2 else 0),
        "bayanganKeras": tepi > 0.28,
        "bayangan": 0.6 if tepi > 0.28 else 0.35,
        "tekstur": "grain" if derau > 5.5 else "none",
        "ornamen": "bentuk",
    })
    if alt:
        saran["latarAlt"] = alt
        saran["latar2"] = alt  # panel memakai latar kedua referensi (mis. panel krem di atas navy)
    hasil.update({
        "orientasi": "9:16" if h > w else "16:9",
        "palet": [{"warna": hex_(c), "porsi": round(p, 3)} for c, p in pal],
        "rata_panjang_shot": round(rata_shot, 2) if rata_shot else None,
        "jumlah_potongan_per_10dtk": round(sum(len(c) for _, c in cut_all) / durasi_total * 10, 2) if durasi_total else None,
        "energi_gerak": round(g_rata, 2) if g_rata is not None else None,
        "kepadatan_garis_tepi": round(tepi, 4),
        "derau_tekstur": round(derau, 2),
        "latar_terang": terang_latar > 128,
        "saran_gaya": saran,
        "catatan": [
            "Angka di atas hasil ukur otomatis. Claude WAJIB melihat lembar kontak (referensi-sheet.jpg) lalu melengkapi/mengoreksi "
            "'pengamatan' (tipografi, komposisi, jenis transisi, gaya karakter) sebelum membangun adegan.",
            "Tiru prinsip & teknik referensi, bukan adegan/urutan/penempatan teksnya.",
        ],
        "pengamatan": {"tipografi": "", "komposisi": "", "transisi": "", "karakter": "", "ciri_khas": ""},
    })
    pg = os.path.join(d, "gaya-referensi.json")
    lama = {}
    if os.path.exists(pg):
        lama = json.load(open(pg, encoding="utf-8")).get("pengamatan", {})
    if any(lama.values()):
        hasil["pengamatan"] = lama
    with open(pg, "w", encoding="utf-8") as f:
        json.dump(hasil, f, indent=2, ensure_ascii=False)
    sheet = os.path.join(d, "referensi-sheet.jpg")
    jml = len(glob.glob(os.path.join(lembar, "*.jpg")))
    cols = min(6, jml)
    rows = -(-jml // cols)
    sh(["ffmpeg", "-v", "error", "-y", "-pattern_type", "glob", "-i", os.path.join(lembar, "*.jpg"),
        "-vf", f"scale=300:-2,pad=ceil(iw/2)*2:ceil(ih/2)*2,tile={cols}x{rows}:padding=6:color=white", "-frames:v", "1", sheet])
    data["gaya_referensi"] = os.path.relpath(pg, ROOT)
    # orientasi output tidak mengikuti referensi: bawaan 9:16, 16:9 hanya bila diminta pengguna
    if a.terapkan:
        data["gaya"] = {**saran, **{k: v for k, v in data.get("gaya", {}).items() if k not in saran}}
    simpan(a.slug, data)
    print(json.dumps({k: hasil[k] for k in ("orientasi", "rata_panjang_shot", "energi_gerak", "saran_gaya")}, indent=2, ensure_ascii=False))
    print(f"OK {pg}\nOK lembar kontak: {sheet}  (lihat, lalu isi 'pengamatan')")


# ================================================================== karakter
def cmd_karakter(a):
    from PIL import Image
    data = muat(a.slug)
    path = cari_file(a.gambar, a.slug)
    if not path:
        keluar(f"gambar karakter tidak ditemukan: {a.gambar}")
    if path.lower().endswith(EXT_VIDEO):
        tmp = os.path.join(WORK, f"{a.slug}_frame_karakter.png")
        os.makedirs(WORK, exist_ok=True)
        t = a.detik if a.detik is not None else ffprobe_dur(path) / 2
        sh(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.2f}", "-i", path, "-frames:v", "1", tmp])
        path = tmp
    im = Image.open(path).convert("RGB")
    if a.kotak:
        x, y, w, h = [int(v) for v in a.kotak.split(",")]
        im = im.crop((x, y, x + w, y + h))
    spec, info = spec_dari_gambar(np.asarray(im))
    spec["nama"] = a.nama or a.id.capitalize()
    pub = os.path.join(proj_dir(a.slug), "karakter")
    os.makedirs(pub, exist_ok=True)
    crop = os.path.join(pub, f"{a.id}.png")
    im.save(crop)
    spec["sumber"] = os.path.relpath(crop, proj_dir(a.slug))
    lama = data.get("karakter", {}).get(a.id, {})
    # field yang sudah dikoreksi manual (dikunci) tidak ditimpa
    kunci = set(lama.get("_kunci", []))
    for k in kunci:
        if k in lama:
            spec[k] = lama[k]
    spec["_kunci"] = sorted(kunci)
    spec["_ukur"] = info
    data.setdefault("karakter", {})[a.id] = spec
    simpan(a.slug, data)
    print(json.dumps({k: v for k, v in spec.items() if not k.startswith("_")}, indent=2, ensure_ascii=False))
    print(f"OK karakter '{a.id}' dari {os.path.relpath(path, ROOT)} -> nalarka.json\n"
          "Warna & proporsi diukur otomatis. Jenis rambut/mata/baju/aksesori adalah tebakan: LIHAT gambarnya, koreksi di nalarka.json "
          "(tambahkan nama field ke \"_kunci\" agar tidak tertimpa), lalu cek: reditor nalarka karakter-cek " + a.slug)


def spec_dari_gambar(arr):
    """Ukur siluet, proporsi kepala, dan warna per bagian tubuh dari potongan gambar karakter."""
    a = arr.astype(float)
    h, w, _ = a.shape
    tepi = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    bg = np.median(tepi, axis=0)
    dist = np.sqrt(((a - bg) ** 2).sum(-1))
    mask = dist > 38
    info = {"latar_ditebak": hex_(bg)}
    if mask.mean() < 0.03:
        mask = np.ones_like(mask)
        info["peringatan"] = "siluet tidak terpisah dari latar; ukuran tubuh pakai seluruh gambar (pakai --kotak)"
    ys, xs = np.where(mask)
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    H = max(1, y1 - y0)
    sub = mask[y0:y1 + 1, x0:x1 + 1]
    lebar = sub.sum(1).astype(float)
    k = max(1, H // 60)
    lebar_h = np.convolve(lebar, np.ones(k) / k, mode="same")
    # leher = lebar minimum lokal di 10-48% atas setelah puncak kepala
    a0, a1 = int(H * 0.08), int(H * 0.5)
    seg = lebar_h[a0:a1]
    if len(seg) > 3:
        puncak = int(np.argmax(seg[: max(2, len(seg) // 2)]))
        leher = a0 + puncak + int(np.argmin(seg[puncak:]))
        rasio = float(np.clip(leher / H, 0.13, 0.44))
    else:
        rasio = 0.27
    info["leher_y_rel"] = round(rasio, 3)
    bahu_w = float(np.percentile(lebar_h[int(H * rasio): int(H * min(0.95, rasio + 0.25))], 80)) if H > 10 else w
    kepala_w = float(np.percentile(lebar_h[: max(2, int(H * rasio))], 85))
    lebar_badan = float(np.clip((bahu_w / max(1, kepala_w)) / (1.0 + (0.42 - rasio) / 0.28 * 0.9), 0.7, 1.5))

    def dominan(y_a, y_b, x_a=0.0, x_b=1.0, k=3, buang=None):
        ya, yb = y0 + int(H * y_a), y0 + max(int(H * y_a) + 1, int(H * y_b))
        xa, xb = x0 + int((x1 - x0) * x_a), x0 + max(int((x1 - x0) * x_a) + 1, int((x1 - x0) * x_b))
        m = mask[ya:yb, xa:xb]
        px = a[ya:yb, xa:xb][m]
        if len(px) < 10:
            return None
        px = px[:: max(1, len(px) // 4000)]
        c, wgt = kmeans(px, min(k, len(px)))
        urut = sorted(zip(c, wgt), key=lambda x: -x[1])
        for col, _ in urut:
            if luma(col) < 35 and len(urut) > 1:  # buang garis tepi hitam
                continue
            if buang is not None and math.dist(col, buang) < 40 and len(urut) > 1:
                continue
            return col
        return urut[0][0]

    rambut = dominan(0.0, rasio * 0.28, 0.2, 0.8)
    kulit = dominan(rasio * 0.45, rasio * 0.85, 0.3, 0.7, buang=rambut)
    baju = dominan(rasio + (1 - rasio) * 0.08, rasio + (1 - rasio) * 0.38, 0.25, 0.75, buang=kulit)
    celana = dominan(rasio + (1 - rasio) * 0.62, rasio + (1 - rasio) * 0.88, 0.2, 0.8, buang=None)
    sepatu = dominan(0.93, 1.0, 0.0, 1.0, k=4)
    # garis tepi: piksel gelap di batas siluet
    from_edge = mask & ~np.roll(mask, 3, 0) | mask & ~np.roll(mask, 3, 1)
    gelap_tepi = float((a[from_edge].mean(-1) < 70).mean()) if from_edge.any() else 0
    garis = 0 if gelap_tepi < 0.25 else (4 if gelap_tepi < 0.5 else 7)
    info["garis_tepi_gelap"] = round(gelap_tepi, 2)
    rambut_c = rambut if rambut is not None else (40, 34, 48)
    kulit_c = kulit if kulit is not None else (242, 194, 155)
    # tebak jenis rambut: sisi kepala (di samping wajah) berwarna rambut -> panjang
    hits, total_s = 0, 0
    for yy in range(y0 + int(H * rasio * 0.5), y0 + int(H * rasio * 0.95), max(1, H // 120)):
        xs_r = np.where(mask[yy])[0]
        if len(xs_r) < 6:
            continue
        step = max(2, int((xs_r.max() - xs_r.min()) * 0.06))
        for xx in (xs_r.min() + step, xs_r.max() - step):
            total_s += 1
            if math.dist(a[yy, xx], rambut_c) < 50 and math.dist(a[yy, xx], kulit_c) > 45:
                hits += 1
    panjang = total_s > 0 and hits / total_s > 0.5
    info["rambut_sisi"] = round(hits / total_s, 2) if total_s else None
    # tebak mata dari wajah: ada sklera putih -> besar; noda gelap kecil -> titik
    fy0, fy1 = y0 + int(H * rasio * 0.4), y0 + int(H * rasio * 0.8)
    fx0, fx1 = x0 + int((x1 - x0) * 0.3), x0 + int((x1 - x0) * 0.7)
    wajah = a[fy0:fy1, fx0:fx1]
    if wajah.size:
        putih = float((wajah.min(-1) > 225).mean())
        gelap = float((wajah.mean(-1) < 70).mean())
    else:
        putih = gelap = 0.0
    info["wajah_putih"], info["wajah_gelap"] = round(putih, 3), round(gelap, 3)
    mata = "besar" if putih > 0.01 else ("titik" if gelap < 0.05 else "oval")
    spec = dict(KARAKTER_BAWAAN)
    spec.update({
        "kepalaRasio": round(rasio, 3),
        "lebarBadan": round(lebar_badan, 2),
        "kulit": hex_(kulit_c),
        "rambutWarna": hex_(rambut_c),
        "rambut": "panjang" if panjang else ("botak" if math.dist(rambut_c, kulit_c) < 30 else "pendek"),
        "bajuWarna": hex_(baju) if baju is not None else KARAKTER_BAWAAN["bajuWarna"],
        "celanaWarna": hex_(celana) if celana is not None else KARAKTER_BAWAAN["celanaWarna"],
        "sepatuWarna": hex_(sepatu) if sepatu is not None else "#222222",
        "garisTepi": garis,
        "arsir": "flat" if garis >= 4 else "cel",
        "mata": mata,
        "pipi": rasio > 0.3,
    })
    return spec, info


# ================================================================== waktu kata
def kata_naskah(data):
    """Daftar (indeks_adegan, kata) dari teks yang diucapkan di tiap adegan."""
    out = []
    for i, ad in enumerate(data["adegan"]):
        for w in (ad.get("teks") or "").split():
            if norm(w):
                out.append((i, w))
    return out


def segmen_bicara(vo):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", vo, "-af", "silencedetect=noise=-35dB:d=0.22", "-f", "null", "-"], capture_output=True, text=True)
    dur = ffprobe_dur(vo)
    st = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", r.stderr)]
    en = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", r.stderr)]
    seg, t = [], 0.0
    for s, e in zip(st, en + [dur] * (len(st) - len(en))):
        if s - t > 0.08:
            seg.append((t, s))
        t = e
    if dur - t > 0.08:
        seg.append((t, dur))
    return seg or [(0.0, dur)]


def waktu_perkiraan(kata, vo):
    """Sebar kata ke segmen bicara secara proporsional menurut suku kata (perkiraan, tanpa ASR)."""
    seg = segmen_bicara(vo)
    total_bicara = sum(b - a for a, b in seg)
    bobot = [suku_kata(w) for _, w in kata]
    jml = sum(bobot) or 1

    def peta(x):  # posisi di garis bicara -> waktu nyata
        acc = 0.0
        for a, b in seg:
            if x <= acc + (b - a) + 1e-9:
                return a + (x - acc)
            acc += b - a
        return seg[-1][1]

    out, c = [], 0.0
    for bb in bobot:
        t0 = peta(c / jml * total_bicara)
        c += bb
        t1 = peta(c / jml * total_bicara - 1e-4)
        out.append((t0, max(t0 + 0.05, t1)))
    return out, "perkiraan (silencedetect + suku kata)"


def waktu_transkrip(kata, transkrip):
    d = json.load(open(transkrip, encoding="utf-8"))
    tw = [w for s in d.get("segments", []) for w in s.get("words", [])]
    if not tw:
        return None, None
    a_ = [norm(w) for _, w in kata]
    b_ = [norm(w["word"]) for w in tw]
    sm = difflib.SequenceMatcher(a=a_, b=b_, autojunk=False)
    hasil = [None] * len(kata)
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            w = tw[blk.b + k]
            hasil[blk.a + k] = (float(w["start"]), float(w["end"]))
    # isi celah dengan interpolasi
    idx = [i for i, v in enumerate(hasil) if v]
    if not idx:
        return None, None
    for i in range(len(hasil)):
        if hasil[i]:
            continue
        kiri = max([j for j in idx if j < i], default=None)
        kanan = min([j for j in idx if j > i], default=None)
        if kiri is None:
            t = hasil[kanan][0] - 0.3 * (kanan - i)
        elif kanan is None:
            t = hasil[kiri][1] + 0.3 * (i - kiri)
        else:
            fr = (i - kiri) / (kanan - kiri)
            t = hasil[kiri][1] + (hasil[kanan][0] - hasil[kiri][1]) * fr
        hasil[i] = (max(0, t), max(0, t) + 0.25)
    cocok = len(idx) / len(kata)
    return hasil, f"transkrip per kata ({cocok:.0%} kata naskah cocok)"


def amplop_mulut(vo, total_f, mulai_f):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", vo, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True).stdout
    x = np.frombuffer(raw, np.int16).astype(float) / 32768
    hop = 16000 // FPS
    n = len(x) // hop
    if n == 0:
        return [0.0] * total_f
    rms = np.sqrt((x[: n * hop].reshape(n, hop) ** 2).mean(1) + 1e-10)
    db = 20 * np.log10(rms)
    hi = np.percentile(db, 97)
    lo = max(np.percentile(db, 5), hi - 40)  # lantai derau (jeda), maks 40 dB di bawah puncak
    v = np.clip((db - lo - 6) / max(6, hi - lo - 10), 0, 1)
    v = np.convolve(v, [0.25, 0.5, 0.25], mode="same")
    # variasi buka-tutup agar tidak "menganga" terus saat suara panjang
    v = v * (0.75 + 0.25 * np.abs(np.sin(np.arange(n) * 1.7)))
    out = np.zeros(total_f)
    m = min(n, total_f - mulai_f)
    if m > 0:
        out[mulai_f:mulai_f + m] = v[:m]
    return [round(float(t), 2) for t in out]


# ================================================================== durasi & bangun
def vo_proyek(data, slug, vo_arg=None):
    vo = cari_file(vo_arg or data.get("vo"), slug) if (vo_arg or data.get("vo")) else None
    if not vo:
        cand = sorted(f for f in glob.glob(os.path.join(ROOT, "VO", "*")) if f.lower().endswith((".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac")))
        vo = cand[0] if len(cand) == 1 else None
        if len(cand) > 1:
            keluar("VO/ berisi lebih dari satu file — isi \"vo\" di nalarka.json")
    return vo


def cmd_durasi(a):
    data = muat(a.slug)
    vo = vo_proyek(data, a.slug, a.vo)
    if not vo:
        n = len(" ".join(ad.get("teks") or "" for ad in data["adegan"]).split())
        est = n / 2.5
        print(f"Belum ada voiceover. Perkiraan dari naskah: {n} kata ≈ {est:.1f} dtk suara ≈ {math.ceil(est + 2.5)} dtk video (DRAF).")
        return
    vd = ffprobe_dur(vo)
    total, err = hitung_durasi(vd, data.get("target_durasi"))
    if err:
        keluar(err)
    data["vo"] = os.path.relpath(vo, ROOT)
    simpan(a.slug, data)
    print(f"voiceover={vd:.3f} dtk  total={total} dtk  frame={total * FPS}  (VO mulai detik ke-{PEMBUKA:g})")


def gabung_gaya(data):
    g = dict(GAYA_BAWAAN)
    preset = (data.get("gaya") or {}).get("preset") or data.get("preset") or "umum"
    if preset not in GAYA_PRESET:
        keluar(f"preset '{preset}' tidak dikenal ({', '.join(GAYA_PRESET)})")
    g.update(GAYA_PRESET[preset])
    g["preset"] = preset
    pg = data.get("gaya_referensi")
    if pg and os.path.exists(os.path.join(ROOT, pg)):
        g.update(json.load(open(os.path.join(ROOT, pg), encoding="utf-8")).get("saran_gaya", {}))
    g.update({k: v for k, v in data.get("gaya", {}).items() if k in GAYA_BAWAAN})
    g["preset"] = preset
    return g


def parse_layar(s):
    """'teks *kunci*' -> [(kata, tekan)]"""
    out = []
    for tok in (s or "").split():
        tekan = "*" in tok
        w = tok.replace("*", "")
        if w:
            out.append((w, tekan))
    return out


def bangun(slug, perlu_vo=True):
    data = muat(slug)
    d = proj_dir(slug)
    vo = vo_proyek(data, slug)
    draf = False
    kata = kata_naskah(data)
    if vo:
        vd = ffprobe_dur(vo)
        total, err = hitung_durasi(vd, data.get("target_durasi"))
        if err:
            keluar(err)
        tr = os.path.join(d, "transcript.json")
        waktu, metode = (None, None)
        if os.path.exists(tr) and kata:
            waktu, metode = waktu_transkrip(kata, tr)
        if waktu is None and kata:
            waktu, metode = waktu_perkiraan(kata, vo)
    else:
        if perlu_vo:
            keluar("Gerbang Aset: voiceover belum ada (VO/ kosong). Render final menunggu VO pengguna; "
                   "untuk draf tanpa suara jalankan: reditor nalarka render <slug> --draf")
        draf = True
        n = len(kata)
        vd = n / 2.5
        total, err = hitung_durasi(vd, data.get("target_durasi"))
        if err:
            keluar(err)
        waktu, metode = [], "DRAF tanpa suara (2,5 kata/dtk)"
        t = 0.0
        for _, w in kata:
            dt = 0.4 * suku_kata(w) / 2 + 0.05
            waktu.append((t, t + dt))
            t += dt
        sk = vd / max(t, 0.01)
        waktu = [(x * sk, y * sk) for x, y in waktu]
    TF = total * FPS
    voF = int(PEMBUKA * FPS)

    def fr(t):
        return int(round(t * FPS)) + voF

    # kata per adegan
    per = {}
    for (i, w), (t0, t1) in zip(kata, waktu or []):
        per.setdefault(i, []).append((w, fr(t0), fr(t1)))
    ad = data["adegan"]
    n = len(ad)
    mulai = [None] * n
    for i in range(n):
        if per.get(i):
            mulai[i] = max(0, per[i][0][1] - 5)
    mulai[0] = 0
    # adegan tanpa ucapan: bagi rata celah
    i = 0
    while i < n:
        if mulai[i] is None:
            j = i
            while j < n and mulai[j] is None:
                j += 1
            kiri = mulai[i - 1] if i > 0 else 0
            if i > 0 and per.get(i - 1):
                kiri = max(kiri, per[i - 1][-1][2] + 6)
            kanan = mulai[j] if j < n else TF - 10
            langkah = (kanan - kiri) / (j - i + (0 if j == n else 1))
            for k in range(i, j):
                mulai[k] = int(kiri + langkah * (k - i + (0 if j == n else 1))) if j < n else int(kiri + langkah * (k - i))
            i = j
        i += 1
    for i in range(1, n):
        mulai[i] = max(mulai[i], mulai[i - 1] + 12)
    selesai = mulai[1:] + [TF]
    if mulai[-1] >= TF - 8:
        keluar("adegan terakhir tidak muat di durasi; kurangi jumlah adegan atau gabungkan")

    pub_rel = f"nalarka/{slug}"
    pub = os.path.join(STUDIO, "public", pub_rel)
    os.makedirs(os.path.join(pub, "img"), exist_ok=True)
    adegan = []
    peringatan = []
    gambar_ai_dipakai = []
    for i, x in enumerate(ad):
        jenis = x.get("jenis", "kata")
        if jenis not in JENIS:
            keluar(f"adegan {i}: jenis '{jenis}' tidak dikenal ({', '.join(sorted(JENIS))})")
        trans = x.get("transisi", "potong" if i == 0 else "mask")
        if trans not in TRANSISI:
            keluar(f"adegan {i}: transisi '{trans}' tidak dikenal ({', '.join(sorted(TRANSISI))})")
        a0, a1 = mulai[i], selesai[i]
        if a1 - a0 < 20:
            peringatan.append(f"adegan {i} hanya {a1 - a0} frame — terlalu cepat dibaca")
        ucap = per.get(i, [])
        lay = parse_layar(x["layar"] if "layar" in x else (x.get("teks") or ""))  # layar "" = tanpa teks layar
        # sinkron kata layar ke kata ucapan (berurutan); tak cocok -> sebar rata
        ptr, kw = 0, []
        cadang_mulai = (ucap[0][1] if ucap else a0 + 6)
        cadang_akhir = (ucap[-1][2] if ucap else min(a1 - 6, a0 + 6 + 8 * max(1, len(lay))))
        for j, (w, tk) in enumerate(lay):
            hit = None
            for q in range(ptr, len(ucap)):
                if norm(ucap[q][0]) == norm(w) or (len(norm(w)) > 3 and norm(ucap[q][0]).startswith(norm(w)[:4])):
                    hit = q
                    break
            if hit is not None:
                f0, f1 = ucap[hit][1], ucap[hit][2]
                ptr = hit + 1
            else:
                f0 = int(cadang_mulai + (cadang_akhir - cadang_mulai) * j / max(1, len(lay)))
                f1 = f0 + 8
            kw.append({"w": w, "f0": max(a0, f0), "f1": f1, **({"tekan": True} if tk else {})})
        if kw and kw[0]["f0"] - a0 > 30 and not (i == 0 and jenis == "judul"):
            peringatan.append(f"adegan {i}: kata layar pertama '{kw[0]['w']}' baru tampil {(kw[0]['f0'] - a0) / FPS:.1f} dtk setelah adegan mulai "
                              "— awali 'layar' dengan kata yang diucapkan di awal adegan")
        if i == 0 and jenis == "judul":  # pembuka langsung bermakna: judul tampil di detik pertama, tidak menunggu VO
            for j, k_ in enumerate(kw):
                k_["f0"] = min(k_["f0"], 4 + j * 4)
        for j in range(1, len(kw)):  # jaga urutan muncul
            kw[j]["f0"] = max(kw[j]["f0"], kw[j - 1]["f0"] + 2)
        # teks harus utuh terbaca sebelum adegan berganti: kata terakhir muncul paling lambat 30% durasi sebelum akhir
        batas = a1 - max(12, min(36, int((a1 - a0) * 0.3)))
        if kw and kw[-1]["f0"] > batas:
            awal = kw[0]["f0"]
            sk = (batas - awal) / max(1, kw[-1]["f0"] - awal)
            for k_ in kw:
                k_["f0"] = int(awal + (k_["f0"] - awal) * max(0.0, sk))

        def frame_teks(teks, j, jml, ucap=ucap, kw=kw, a0=a0, a1=a1):
            kunci = norm((teks or "").split()[0]) if teks else ""
            for w, f0, _ in ucap:
                if kunci and norm(w) == kunci:
                    return f0
            base = kw[-1]["f0"] + 8 if kw else a0 + 8
            return int(base + (a1 - 12 - base) * j / max(1, jml))

        def rapikan(items, a0=a0, a1=a1):  # item daftar/simpul berurutan & semua tampil sebelum 25% akhir adegan
            batas_i = a1 - max(12, int((a1 - a0) * 0.25))
            prev = a0 + 4
            for j, it in enumerate(items):
                it["f"] = max(prev + 4, min(it["f"], batas_i - (len(items) - 1 - j) * 6))
                prev = it["f"]
            return items

        o = {"id": x.get("id") or f"a{i:02d}", "mulai": a0, "selesai": a1, "jenis": jenis, "layar": kw, "transisi": trans}
        for k in ("label", "judul", "sub", "angka", "satuan", "latar", "sumber"):
            if x.get(k):
                o[k] = x[k]
        if x.get("daftar"):
            o["daftar"] = rapikan([{"teks": t, "f": frame_teks(t, j, len(x["daftar"]))} for j, t in enumerate(x["daftar"])])
        if x.get("simpul"):
            o["simpul"] = rapikan([{"teks": t, "f": frame_teks(t, j, len(x["simpul"]))} for j, t in enumerate(x["simpul"])])
        if x.get("banding"):
            b = dict(x["banding"])
            b["f"] = frame_teks(b.get("kiri"), 0, 1)
            o["banding"] = b
        if x.get("gambarAi") and not x.get("gambar"):
            keluar(f"adegan {i}: ada gambarAi tapi gambarnya belum dibuat — jalankan: reditor nalarka gambar {slug}")
        if x.get("gambar"):
            gs = []
            for gname in x["gambar"]:
                src = cari_file(gname, slug)
                if not src:
                    keluar(f"adegan {i}: gambar '{gname}' tidak ditemukan (taruh di referensi/ atau folder proyek)")
                meta_ai = os.path.splitext(src)[0] + ".json"
                if os.path.exists(meta_ai):
                    try:
                        m_ai = json.load(open(meta_ai, encoding="utf-8"))
                    except ValueError:
                        m_ai = {}
                    if m_ai.get("ai"):
                        gambar_ai_dipakai.append({"file": os.path.relpath(src, ROOT), "penyedia": m_ai.get("penyedia"),
                                                  "watermark": bool(m_ai.get("watermark"))})
                        if m_ai.get("watermark"):
                            peringatan.append(f"adegan {i}: {os.path.basename(src)} mengandung teks/watermark menurut juri — QC final akan GAGAL")
                        elif m_ai.get("juri") and not m_ai.get("lulus_juri"):
                            peringatan.append(f"adegan {i}: {os.path.basename(src)} belum lolos juri gambar "
                                              f"(cocok {m_ai['juri'].get('cocok')}, kualitas {m_ai['juri'].get('kualitas')}) — pertimbangkan buat ulang")
                        elif not m_ai.get("juri"):
                            peringatan.append(f"adegan {i}: {os.path.basename(src)} belum dinilai juri — lihat gambarnya sendiri sebelum render")
                dst = os.path.join(pub, "img", os.path.basename(src))
                shutil.copy2(src, dst)
                gs.append(f"{pub_rel}/img/{os.path.basename(src)}")
            o["gambar"] = gs
        if x.get("karakter"):
            ks = []
            for k in x["karakter"]:
                k = dict(k)
                if k.get("id") not in data.get("karakter", {}) and k.get("id") != "_bawaan":
                    peringatan.append(f"adegan {i}: karakter '{k.get('id')}' belum dibuat -> pakai karakter bawaan")
                if k.get("gantiKata"):
                    for w, f0, _ in ucap:
                        if norm(w) == norm(k["gantiKata"]):
                            k["gantiDi"] = f0
                            break
                    k.pop("gantiKata")
                ks.append(k)
            o["karakter"] = ks
        # kolom khusus jenis "dunia": salin apa adanya; kunci berakhiran "Kata" -> frame kata itu diucapkan ("...F")
        def frame_kata(w, ucap=ucap, a0=a0, i=i):
            for kk, f0, _ in ucap:
                if norm(kk) == norm(w) or (len(norm(w)) > 3 and norm(kk).startswith(norm(w)[:4])):
                    return f0
            peringatan.append(f"adegan {i}: kata '{w}' tidak ditemukan di teks ucapan adegan; dipakai awal adegan")
            return a0 + 10

        def urai(v):
            if isinstance(v, dict):
                out = {}
                for kk, vv in v.items():
                    if kk.endswith("Kata") and isinstance(vv, str):
                        out[kk[:-4] + "F"] = frame_kata(vv)
                    else:
                        out[kk] = urai(vv)
                return out
            if isinstance(v, list):
                return [urai(z) for z in v]
            return v

        for kk, vv in x.items():
            if kk in KOLOM_UMUM:
                continue
            if kk.endswith("Kata") and isinstance(vv, str):
                o[kk[:-4] + "F"] = frame_kata(vv)
            elif kk == "pil":
                o["pil"] = rapikan([{"teks": t, "f": frame_teks(t, j, len(vv))} if isinstance(t, str) else
                                    {**urai(t), "f": urai(t).get("f", frame_teks(t.get("teks"), j, len(vv)))} for j, t in enumerate(vv)])
            elif kk == "hp" and isinstance(vv, dict):
                hp = urai(vv)
                if hp.get("pesan"):
                    ps = hp["pesan"]
                    hp["pesan"] = rapikan([{"teks": m, "f": frame_teks(m, j, len(ps))} if isinstance(m, str) else
                                           {**m, "f": m.get("f", frame_teks(m.get("teks"), j, len(ps)))} for j, m in enumerate(ps)])
                o["hp"] = hp
            elif kk == "klip":
                src = cari_file(vv, slug)
                if not src:
                    keluar(f"adegan {i}: klip '{vv}' tidak ditemukan (taruh di referensi/ atau raw-footage/)")
                os.makedirs(os.path.join(pub, "klip"), exist_ok=True)
                dst = os.path.join(pub, "klip", os.path.basename(src))
                if not os.path.exists(dst) or os.path.getmtime(dst) < os.path.getmtime(src):
                    shutil.copy2(src, dst)
                o["klip"] = f"{pub_rel}/klip/{os.path.basename(src)}"
                sisa = ffprobe_dur(src) - float(x.get("klipMulai", 0))
                if sisa * FPS < a1 - a0:
                    peringatan.append(f"adegan {i}: klip {sisa:.1f} dtk lebih pendek dari adegan {(a1 - a0) / FPS:.1f} dtk (frame terakhir akan diam)")
            else:
                o[kk] = urai(vv)
        adegan.append(o)

    # karakter & sumbernya
    kar = {}
    for kid, spec in data.get("karakter", {}).items():
        s = {k: v for k, v in spec.items() if not k.startswith("_")}
        s = {**KARAKTER_BAWAAN, **s}
        if spec.get("sumber"):
            src = os.path.join(d, spec["sumber"])
            if os.path.exists(src):
                os.makedirs(os.path.join(pub, "karakter"), exist_ok=True)
                shutil.copy2(src, os.path.join(pub, "karakter", os.path.basename(src)))
                s["sumber"] = f"{pub_rel}/karakter/{os.path.basename(src)}"
            else:
                s.pop("sumber", None)
        kar[kid] = s

    g = gabung_gaya(data)
    fonts = []
    os.makedirs(os.path.join(pub, "fonts"), exist_ok=True)
    for fam in {g["font"], g["fontIsi"]}:
        for folder, fn in FONT_FILE.get(fam, []):
            src = os.path.join(ROOT, folder, fn)
            if os.path.exists(src):
                shutil.copy2(src, os.path.join(pub, "fonts", fn))
                fonts.append(fn)
    takarir = susun_takarir(per, ad, TF)
    lebar, tinggi = (1920, 1080) if data.get("orientasi") == "16:9" else (1080, 1920)
    aktif = {
        "slug": slug, "fps": FPS, "width": lebar, "height": tinggi, "totalFrames": TF, "voMulai": voF, "gaya": g, "karakter": kar,
        "mulut": amplop_mulut(vo, TF, voF) if vo else [0.0] * TF, "adegan": adegan, "takarir": takarir, "gambarAi": gambar_ai_dipakai, "dir": pub_rel, "fonts": sorted(set(fonts)),
    }
    with open(AKTIF, "w", encoding="utf-8") as f:
        json.dump(aktif, f, ensure_ascii=False, separators=(",", ":"))
    ringkas = {
        "total_detik": total, "frame": TF, "vo": os.path.relpath(vo, ROOT) if vo else None, "vo_detik": round(vd, 3), "timing": metode,
        "draf": draf, "adegan": [(o["id"], o["jenis"], round(o["mulai"] / FPS, 2), round(o["selesai"] / FPS, 2)) for o in adegan],
        "peringatan": peringatan,
    }
    with open(os.path.join(d, "timeline.json"), "w", encoding="utf-8") as f:
        json.dump(ringkas, f, indent=2, ensure_ascii=False)
    print(f"OK aktif.json: {total} dtk = {TF} frame, {len(adegan)} adegan, {lebar}x{tinggi}, timing {metode}")
    for p in peringatan:
        print("  ! " + p)
    return aktif, vo, total, draf


def susun_takarir(per, ad, TF):
    """Takarir karaoke: frasa 1-3 kata (putus di tanda baca / jeda). Hanya adegan tanpa teks layar ("layar": "").
    Kata kunci yang disorot permanen: kolom adegan "takarirTekan" (mis. "harta batu")."""
    blok, kini = [], []
    for i in sorted(per):
        if parse_layar(ad[i]["layar"] if "layar" in ad[i] else (ad[i].get("teks") or "")):
            if kini:
                blok.append(kini)
                kini = []
            continue  # adegan yang sudah menampilkan teks layar tidak diberi takarir (hindari teks dobel)
        tekan = {norm(w) for w, tk in parse_layar(ad[i].get("takarirTekan") or "") if tk} | {norm(w) for w in (ad[i].get("takarirTekan") or "").replace("*", "").split()}
        for w, f0, f1 in per[i]:
            if kini and (len(kini) >= 3 or f0 - kini[-1]["_f1"] > 12):
                blok.append(kini)
                kini = []
            kini.append({"w": re.sub(r"[.,;:]+$", "", w), "f0": f0, "_f1": f1, **({"tekan": True} if norm(w) in tekan else {})})
            if re.search(r"[.,?!;:]$", w):
                blok.append(kini)
                kini = []
    if kini:
        blok.append(kini)
    out = []
    for j, b in enumerate(blok):
        akhir = b[-1]["_f1"] + 10
        if j + 1 < len(blok):
            akhir = min(max(akhir, blok[j + 1][0]["f0"] if blok[j + 1][0]["f0"] - b[-1]["_f1"] < 20 else akhir), blok[j + 1][0]["f0"])
        out.append({"f0": b[0]["f0"], "f1": min(TF, max(akhir, b[0]["f0"] + 6)), "kata": [{k: v for k, v in z.items() if k != "_f1"} for z in b]})
    return out


def cmd_bangun(a):
    bangun(a.slug, perlu_vo=not a.draf)


# ================================================================== render
def remotion_flags():
    f = ["--gl=swangle"]
    if BROWSER:
        f.append(f"--browser-executable={BROWSER}")
    return f


def bundle():
    b = os.path.join(STUDIO, "out", ".bundle-nalarka")
    sh(["npx", "remotion", "bundle", "src/index.ts", "--out-dir", b], cwd=STUDIO, stdout=subprocess.DEVNULL)
    return b


def cmd_still(a):
    aktif, *_ = bangun(a.slug, perlu_vo=False)
    frames = [int(x) for x in a.frame] or [o["mulai"] + int((o["selesai"] - o["mulai"]) * 0.75) for o in aktif["adegan"]]
    b = bundle()
    d = os.path.join(OUT, f"{a.slug}-stills")
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)
    for f in frames:
        sh(["npx", "remotion", "still", b, "NalarkaExplainer", os.path.join(d, f"f{f:05d}.jpg"), f"--frame={f}", "--scale=0.5",
            "--image-format=jpeg", *remotion_flags()], cwd=STUDIO, stdout=subprocess.DEVNULL)
    cols = min(4, len(frames))
    rows = -(-len(frames) // cols)
    sheet = os.path.join(OUT, f"{a.slug}-sheet.jpg")
    sh(["ffmpeg", "-v", "error", "-y", "-pattern_type", "glob", "-i", os.path.join(d, "*.jpg"),
        "-vf", f"scale=480:-2,tile={cols}x{rows}:padding=6:color=white", "-frames:v", "1", sheet])
    print("OK", sheet)


def cmd_karakter_cek(a):
    bangun(a.slug, perlu_vo=False)
    os.makedirs(OUT, exist_ok=True)
    o = os.path.join(OUT, f"{a.slug}-karakter.jpg")
    sh(["npx", "remotion", "still", "src/index.ts", "NalarkaKarakter", o, "--frame=12", "--image-format=jpeg", "--scale=0.6", *remotion_flags()], cwd=STUDIO)
    print("OK", o, " — bandingkan dengan gambar referensi; koreksi spec di nalarka.json bila meleset.")


def musik_sintetis(path, dur, bpm=100):
    """Pad ambient + denyut ringan (sintetis sederhana)."""
    sr = 48000
    n = int(sr * (dur + 1))
    t = np.arange(n) / sr
    beat = 60 / bpm
    bar = beat * 4
    akor = [[261.63, 329.63, 392.0], [196.0, 246.94, 293.66], [220.0, 261.63, 329.63], [174.61, 220.0, 261.63]]  # C G Am F
    y = np.zeros(n)
    for k in range(int(dur / bar) + 2):
        a0 = int(k * bar * sr)
        a1 = min(n, int((k + 1) * bar * sr) + int(0.3 * sr))
        if a0 >= n:
            break
        tt = t[a0:a1] - t[a0]
        env = np.minimum(1, tt / 0.6) * np.exp(-np.maximum(0, tt - bar) * 6)
        for f in akor[k % 4]:
            y[a0:a1] += env * (np.sin(2 * np.pi * f * tt) * 0.5 + np.sin(2 * np.pi * f * 2.003 * tt) * 0.12) / 3
        bass = akor[k % 4][0] / 2
        y[a0:a1] += env * np.sin(2 * np.pi * bass * tt) * 0.35
    # denyut: kick lembut tiap ketukan, hat di sela
    for b in range(int(dur / beat) + 1):
        a0 = int(b * beat * sr)
        if a0 >= n:
            break
        L = min(n - a0, int(0.25 * sr))
        tt = np.arange(L) / sr
        y[a0:a0 + L] += np.sin(2 * np.pi * (55 + 60 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 14) * 0.35
        h0 = a0 + int(beat / 2 * sr)
        if h0 + 2000 < n:
            rng = np.random.default_rng(b)
            y[h0:h0 + 2000] += rng.standard_normal(2000) * np.exp(-np.arange(2000) / 300) * 0.04
    # lowpass satu kutub
    out = np.convolve(y, np.hanning(15) / np.hanning(15).sum(), mode="same")
    out = out / (np.abs(out).max() + 1e-9) * 0.7
    st = np.stack([out, np.roll(out, 240)], 1)
    import wave
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((st * 32767).astype(np.int16).tobytes())
    return path


GAYA_AI_PRESET = {"malam": "malam", "arsip": "arsip", "editorial": "editorial", "klip": "kartun-3d", "ui": "realistis", "umum": "flat"}


def cmd_gambar(a):
    """Buat gambar AI (text-to-image) untuk tiap adegan berkolom gambarAi, isi kolom gambar dengan hasilnya."""
    import gambar_ai
    data = muat(a.slug)
    preset = gabung_gaya(data)["preset"]
    ke = os.path.join(proj_dir(a.slug), "ai")
    rasio = "16:9" if data.get("orientasi") == "16:9" else "9:16"
    ada = 0
    for i, x in enumerate(data["adegan"]):
        prompts = x.get("gambarAi")
        if not prompts:
            continue
        prompts = [prompts] if isinstance(prompts, str) else prompts
        gaya = x.get("gambarAiGaya") or GAYA_AI_PRESET.get(preset, "flat")
        potong = bool(x.get("gambarAiPotong", preset == "editorial" and x.get("jenis") == "editorial"))
        hasil = []
        for j, pr in enumerate(prompts):
            nama = f"{x.get('id') or f'a{i:02d}'}-{j + 1}-{gambar_ai.slug(pr, 20)}"
            pertama = os.path.join(ke, f"{nama}-1.png")
            meta = pertama[:-4] + ".json"
            sama = os.path.exists(meta) and json.load(open(meta, encoding="utf-8")).get("subjek") == pr
            if a.ulang or not (os.path.exists(pertama) and sama):
                gambar_ai.buat(pr, nama=nama, rasio="1:1" if potong else rasio, gaya=gaya, jumlah=a.jumlah, potong=potong, ke=ke,
                               coba=a.coba, juri=not a.tanpa_juri)
            hasil.append(os.path.relpath(pertama, proj_dir(a.slug)))
        x["gambar"] = hasil
        ada += len(hasil)
    simpan(a.slug, data)
    print(f"OK {ada} gambar AI di {os.path.relpath(ke, ROOT)} -> kolom gambar terisi. LIHAT tiap gambar (dan lembar pilihan bila "
          "--jumlah > 1) sebelum render; ganti nomor file di kolom gambar bila memilih variasi lain.")


def cmd_musik(a):
    data = muat(a.slug)
    vo = vo_proyek(data, a.slug)
    dur = (hitung_durasi(ffprobe_dur(vo))[0] if vo else 30) or 30
    os.makedirs(WORK, exist_ok=True)
    p = musik_sintetis(os.path.join(WORK, f"{a.slug}_musik_sintetis.wav"), dur)
    print("OK musik sintetis sederhana:", p)


def cmd_render(a):
    aktif, vo, total, draf = bangun(a.slug, perlu_vo=not a.draf)
    data = muat(a.slug)
    TF = aktif["totalFrames"]
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(WORK, exist_ok=True)
    bisu = os.path.join(STUDIO, "out", f"nalarka_{a.slug}_bisu.mp4")
    os.makedirs(os.path.dirname(bisu), exist_ok=True)
    print(f"[nalarka] render {TF} frame ({total} dtk). Di HP: jalankan di latar (nohup) dan pantau log.")
    sh(["npx", "remotion", "render", "src/index.ts", "NalarkaExplainer", bisu, "--muted", "--codec=h264", "--crf=18",
        f"--concurrency={os.environ.get('REDITOR_CONCURRENCY', '2')}", *remotion_flags()], cwd=STUDIO)
    # ---- audio
    mix = os.path.join(WORK, f"{a.slug}_mix.wav")
    musik = data.get("musik")
    m_path = None
    if musik == "sintetis":
        m_path = musik_sintetis(os.path.join(WORK, f"{a.slug}_musik_sintetis.wav"), total)
    elif musik:
        m_path = cari_file(musik, a.slug)
        if not m_path:
            keluar(f"musik '{musik}' tidak ditemukan")
    cues = []
    whoosh = os.path.join(ROOT, "VFX", "sfx", "whoosh_soft.wav")
    pop = os.path.join(ROOT, "VFX", "sfx", "pop.wav")
    if data.get("sfx_transisi", True):
        for o in aktif["adegan"][1:]:
            if o["transisi"] != "potong" and os.path.exists(whoosh):
                cues.append({"t": round(max(0, o["mulai"] / FPS - 0.25), 3), "file": whoosh, "gain": -20})
            for it in o.get("daftar", []) + o.get("simpul", []):
                if os.path.exists(pop):
                    cues.append({"t": round(it["f"] / FPS, 3), "file": pop, "gain": -24})
    cj = os.path.join(WORK, f"{a.slug}_cues.json")
    json.dump(cues, open(cj, "w"))
    if vo:
        geser = os.path.join(WORK, f"{a.slug}_vo_geser.wav")
        ms = int(PEMBUKA * 1000)
        sh(["ffmpeg", "-v", "error", "-y", "-i", vo, "-af", f"adelay={ms}:all=1,apad=whole_dur={total}", "-t", str(total), "-ar", "48000", "-ac", "2", geser])
        cmd = [sys.executable, os.path.join(ROOT, "editor", "mix_audio.py"), "--vo", geser, "--dur", str(total), "--out", mix, "--cues", cj,
               "--report", os.path.join(OUT, f"{a.slug}-mix.json")]
        if m_path:
            cmd += ["--music", m_path]
        sh(cmd)
    else:  # draf: hanya musik (atau hening)
        src = m_path or musik_sintetis(os.path.join(WORK, f"{a.slug}_musik_sintetis.wav"), total)
        sh(["ffmpeg", "-v", "error", "-y", "-stream_loop", "-1", "-i", src, "-af",
            f"atrim=0:{total},volume=0.5,afade=t=out:st={max(0, total - 1.5)}:d=1.5", "-t", str(total), "-ar", "48000", "-ac", "2", mix])
    hasil = os.path.join(OUT, f"{a.slug}{'-DRAF' if draf else ''}.mp4")
    sh(["ffmpeg", "-v", "error", "-y", "-i", bisu, "-i", mix, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", str(total), "-movflags", "+faststart", hasil])
    gelap = rentang_gelap(aktif)
    lapor = verifikasi(hasil, total, gelap, aktif.get("gambarAi", []))
    if not lapor["lulus"] and any("frame" in m and "hitam" not in m or "durasi" in m or "fps" in m for m in lapor["masalah"]):  # salin video tidak tepat -> encode ulang dengan frame dipaksa
        print("[nalarka] metadata meleset, encode ulang CFR 30 fps …")
        sh(["ffmpeg", "-v", "error", "-y", "-i", bisu, "-i", mix, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "libx264", "-preset", "medium", "-crf", "18",
            "-pix_fmt", "yuv420p", "-r", "30", "-frames:v", str(TF), "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-t", str(total),
            "-movflags", "+faststart", hasil])
        lapor = verifikasi(hasil, total, gelap, aktif.get("gambarAi", []))
    tulis_qc(a.slug, hasil, lapor)


# ================================================================== verifikasi
def verifikasi(path, total, gelap=(), gambar_ai=()):
    """gelap: rentang (dtk) adegan yang sengaja berlatar hitam; frame hitam di dalamnya hanya dicatat."""
    pr = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                                    "format=duration:stream=codec_type,codec_name,width,height,r_frame_rate,avg_frame_rate,duration,nb_frames,pix_fmt",
                                    "-of", "json", path], capture_output=True, text=True).stdout or "{}")
    v = next((s for s in pr.get("streams", []) if s.get("codec_type") == "video"), {})
    au = next((s for s in pr.get("streams", []) if s.get("codec_type") == "audio"), {})
    cnt = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=nb_read_frames",
                          "-of", "csv=p=0", path], capture_output=True, text=True).stdout.strip()
    dur = float(pr.get("format", {}).get("duration", 0) or 0)
    nframes = int(cnt) if cnt.isdigit() else -1
    TF = total * FPS
    err = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-vf", "blackdetect=d=0.1:pix_th=0.05,freezedetect=n=-60dB:d=1.5",
                          "-af", "silencedetect=noise=-50dB:d=0.7,volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
    hitam = re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", err)
    beku = re.findall(r"freeze_start: ([\d.]+)", err)
    hening = re.findall(r"silence_start: ([\d.]+)", err)
    maxv = re.search(r"max_volume: ([-\d.]+) dB", err)
    meanv = re.search(r"mean_volume: ([-\d.]+) dB", err)
    cek = {
        "durasi_container": round(dur, 3),
        "durasi_target": total,
        "frame_terbaca": nframes,
        "frame_target": TF,
        "fps": v.get("r_frame_rate"),
        "fps_rata": v.get("avg_frame_rate"),
        "video": v.get("codec_name"),
        "audio": au.get("codec_name"),
        "resolusi": f"{v.get('width')}x{v.get('height')}",
        "pix_fmt": v.get("pix_fmt"),
        "frame_hitam": [[float(x), float(y)] for x, y in hitam],
        "frame_beku_mulai": [float(x) for x in beku],
        "hening_mulai": [float(x) for x in hening],
        "max_volume_db": float(maxv.group(1)) if maxv else None,
        "mean_volume_db": float(meanv.group(1)) if meanv else None,
    }
    masalah = []
    if abs(dur - total) > 0.034:
        masalah.append(f"durasi {dur:.3f} ≠ {total}")
    if nframes != TF:
        masalah.append(f"frame {nframes} ≠ {TF}")
    if v.get("r_frame_rate") != "30/1" or v.get("avg_frame_rate") != "30/1":
        masalah.append("bukan 30 fps CFR")
    if v.get("codec_name") != "h264" or au.get("codec_name") != "aac":
        masalah.append("codec bukan H.264 + AAC")
    if total > MAKS:
        masalah.append("melebihi 60 detik")
    masalah += masalah_watermark(gambar_ai)
    hitam_f = [(float(x), float(y)) for x, y in hitam]
    sengaja = [h for h in hitam_f if any(g0 - 0.6 <= h[0] and h[1] <= g1 + 0.6 for g0, g1 in gelap)]
    liar = [h for h in hitam_f if h not in sengaja]
    if liar:
        masalah.append(f"frame hitam di {liar}")
    if cek["max_volume_db"] is not None and cek["max_volume_db"] >= -0.1:
        masalah.append("audio menyentuh 0 dB (clipping)")
    catatan = []
    if hitam_f and len(liar) < len(hitam_f):
        catatan.append(f"frame gelap di adegan berlatar hitam (disengaja): {[h for h in hitam_f if h not in liar]}")
    if beku:
        catatan.append(f"frame beku >1,5 dtk mulai {beku} — cek apakah disengaja")
    if gambar_ai:
        catatan.append("ada gambar AI: cantumkan `reditor gambar kredit` di deskripsi/caption")
    cek["masalah"] = masalah
    cek["catatan"] = catatan
    cek["lulus"] = not masalah
    return cek


def masalah_watermark(gambar_ai):
    """Aturan repo: video tanpa watermark. Gambar AI yang menurut juri mengandung teks/watermark menggagalkan QC."""
    wm = [g["file"] for g in gambar_ai or () if g.get("watermark")]
    return [f"gambar AI ber-watermark dipakai (aturan: video tanpa watermark): {wm} — buat ulang: reditor nalarka gambar <slug> --ulang"] if wm else []


def rentang_gelap(aktif):
    """Rentang waktu adegan yang sengaja gelap (latar hitam): jenis pil/klip, editorial gelap, preset ui/klip."""
    out = []
    pre = aktif.get("gaya", {}).get("preset")
    for o in aktif.get("adegan", []):
        if o["jenis"] in ("pil", "klip") or o.get("gelap") or (pre in ("ui", "klip") and o["jenis"] not in ("dinding", "hp", "kota")):
            out.append((o["mulai"] / FPS, o["selesai"] / FPS))
    return out


def tulis_qc(slug, path, lapor):
    q = os.path.join(OUT, f"{slug}-qc.json")
    with open(q, "w", encoding="utf-8") as f:
        json.dump({"file": os.path.relpath(path, ROOT), **lapor}, f, indent=2, ensure_ascii=False)
    print(json.dumps(lapor, indent=2, ensure_ascii=False))
    print(("LULUS" if lapor["lulus"] else "GAGAL") + f" QC -> {q}")
    if not lapor["lulus"]:
        sys.exit(1)


def cmd_cek(a):
    path = a.file or os.path.join(OUT, f"{a.slug}.mp4")
    if not os.path.exists(path):
        keluar(f"tidak ada {path}")
    akt = json.load(open(AKTIF)) if os.path.exists(AKTIF) else {}
    total = akt.get("totalFrames", 0) // FPS if akt else round(ffprobe_dur(path))
    tulis_qc(a.slug, path, verifikasi(path, total, rentang_gelap(akt) if akt else (), akt.get("gambarAi", []) if akt else ()))


# ================================================================== main
def main(argv=None):
    ap = argparse.ArgumentParser(prog="reditor nalarka", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("baru"); p.add_argument("slug"); p.add_argument("--topik"); p.add_argument("--orientasi", default="9:16", choices=["9:16", "16:9"])
    p.add_argument("--preset", default="umum", choices=list(GAYA_PRESET)); p.set_defaults(fn=cmd_baru)
    p = sp.add_parser("referensi"); p.add_argument("slug"); p.add_argument("file", nargs="+"); p.add_argument("--terapkan", action="store_true"); p.set_defaults(fn=cmd_referensi)
    p = sp.add_parser("karakter"); p.add_argument("slug"); p.add_argument("gambar"); p.add_argument("--id", default="tokoh"); p.add_argument("--nama")
    p.add_argument("--kotak", help="x,y,w,h potongan di gambar"); p.add_argument("--detik", type=float, help="ambil frame dari video referensi"); p.set_defaults(fn=cmd_karakter)
    p = sp.add_parser("karakter-cek"); p.add_argument("slug"); p.set_defaults(fn=cmd_karakter_cek)
    p = sp.add_parser("durasi"); p.add_argument("slug"); p.add_argument("--vo"); p.set_defaults(fn=cmd_durasi)
    p = sp.add_parser("bangun"); p.add_argument("slug"); p.add_argument("--draf", action="store_true"); p.set_defaults(fn=cmd_bangun)
    p = sp.add_parser("still"); p.add_argument("slug"); p.add_argument("frame", nargs="*"); p.set_defaults(fn=cmd_still)
    p = sp.add_parser("render"); p.add_argument("slug"); p.add_argument("--draf", action="store_true", help="tanpa VO: draf berlabel"); p.set_defaults(fn=cmd_render)
    p = sp.add_parser("cek"); p.add_argument("slug"); p.add_argument("file", nargs="?"); p.set_defaults(fn=cmd_cek)
    p = sp.add_parser("musik"); p.add_argument("slug"); p.set_defaults(fn=cmd_musik)
    p = sp.add_parser("gambar"); p.add_argument("slug"); p.add_argument("--jumlah", type=int, default=1); p.add_argument("--ulang", action="store_true")
    p.add_argument("--coba", type=int, default=3); p.add_argument("--tanpa-juri", action="store_true")
    p.set_defaults(fn=cmd_gambar)
    a = ap.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()
