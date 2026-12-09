#!/usr/bin/env python3
"""reditor gambar — gambar dari teks (text-to-image) lewat HERMES AGENT saja (Hermes -> image_generate -> 9Router).

Alur (sekali siapkan, lalu tiap gambar 5 langkah otomatis):
  0. reditor gambar siapkan [--model provider/model] [--terapkan]
       arahkan image_generate Hermes ke 9Router (image_gen.provider=openai, base_url=9Router/v1, key_env=NINEROUTER_KEY)
     reditor gambar cek        periksa: hermes terpasang, penyedia gambar Hermes, 9Router & model gambarnya
  1. Prompt disusun: subjek (bahasa Inggris) + gaya preset + komposisi sesuai rasio + larangan (teks, watermark, cacat).
  2. Hermes membuat gambar (`hermes chat -Q -q ...` memanggil image_generate), file disalin ke referensi/ai/.
  3. Cek lokal: bisa dibuka, resolusi cukup, tidak kosong/datar, rasio dipotong pas (cover-crop) ke target.
  4. Juri Hermes (membaca gambar, `--image`): skor kecocokan & kualitas 0-10, cacat (teks/watermark/anatomi), saran prompt.
     Skor < ambang -> prompt diperbaiki dengan saran juri dan dibuat ulang (maks --coba kali).
  5. Lembar pilihan (<nama>-lembar.jpg) + .json asal-usul per gambar (prompt, skor, cacat, model).

  reditor gambar buat "<subjek bahasa Inggris>" [--nama tikus-berdasi] [--rasio 9:16|1:1|16:9]
                 [--gaya flat|kartun-3d|arsip|editorial|realistis|malam|bebas] [--jumlah 3] [--coba 3] [--ambang 7]
                 [--potong] [--tanpa-juri] [--ke DIR]
  reditor gambar daftar     gambar AI yang sudah dibuat (dengan skor juri)
  reditor gambar kredit     baris kredit "ilustrasi AI" untuk deskripsi/caption

Contoh: "tikus berdasi" -> reditor gambar buat "a fat rat wearing a business suit and red necktie, sitting in a
luxurious office chair, hugging a sack of money, smug expression" --nama tikus-berdasi --gaya flat --jumlah 3
"""
import argparse
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DIR_AI = os.path.join(ROOT, "referensi", "ai")
HERMES = os.environ.get("REDITOR_HERMES", "hermes")
HERMES_HOME = os.path.expanduser(os.environ.get("HERMES_HOME", "~/.hermes"))
URL_9ROUTER = "http://127.0.0.1:20128"

RASIO = {"9:16": ("portrait", 9 / 16), "1:1": ("square", 1.0), "16:9": ("landscape", 16 / 9)}

GAYA = {
    "flat": "flat vector illustration, clean bold shapes, limited harmonious color palette, soft even lighting",
    "kartun-3d": "3D animated feature film style, appealing stylized character, soft cinematic lighting, subsurface scattering",
    "arsip": "vintage archival photograph, black and white with slight sepia, film grain, halftone newspaper print texture",
    "editorial": "high contrast black and white studio photograph, subject isolated on plain pure white background, editorial poster",
    "realistis": "photorealistic, natural light, sharp focus, realistic proportions",
    "malam": "flat 2D vector illustration at night, deep navy and purple palette, warm glowing lights, simple faceless figures",
    "bebas": "",
}
KOMPOSISI = {
    "9:16": "vertical composition, main subject centered in the middle third, clear empty space at the top for a title",
    "1:1": "centered composition, whole subject visible with margin around it",
    "16:9": "wide composition, main subject on the left or right third, open space on the other side",
}
LARANGAN = "no text, no letters, no captions, no watermark, no logo, no signature, no frame, no extra limbs, no distorted face"

# Orang nyata / tokoh berhak cipta / merek: prompt ditolak agar tidak membuat gambar menyesatkan.
TERLARANG = re.compile(
    r"\b(jokowi|prabowo|gibran|megawati|anies|ganjar|puan|sby|soeharto|soekarno|trump|biden|obama|putin|elon musk|"
    r"mickey|disney|marvel|pixar|pokemon|pikachu|doraemon|naruto|spongebob|hello kitty|logo pdip|logo gerindra|logo golkar)\b",
    re.I,
)
KATA_ID = {"yang", "dan", "di", "dengan", "sedang", "pakai", "memakai", "berdasi", "tikus", "orang", "rumah", "uang", "duduk", "kursi", "sebuah", "warna"}
EXT = (".png", ".jpg", ".jpeg", ".webp")


# ---------------------------------------------------------------- prompt
def slug(s, n=32):
    return re.sub(r"[^a-z0-9]+", "-", (s or "").lower())[:n].strip("-") or "gambar"


def periksa_prompt(prompt):
    """Kembalikan alasan penolakan (str) atau None."""
    m = TERLARANG.search(prompt)
    if m:
        return (f"prompt menyebut '{m.group(0)}' (orang nyata / tokoh berhak cipta / merek). Buat versi generik: "
                "simbol atau tokoh orisinal tanpa nama, wajah, atau logo pihak nyata.")
    return None


def tampak_indonesia(prompt):
    return len(set(re.findall(r"[a-z]+", prompt.lower())) & KATA_ID) >= 2


def susun_prompt(subjek, gaya="flat", rasio="9:16", potong=False, perbaikan=""):
    bagian = [subjek.strip().rstrip(".")]
    if perbaikan:
        bagian.append(perbaikan.strip().rstrip("."))
    if GAYA.get(gaya):
        bagian.append(GAYA[gaya])
    bagian.append(KOMPOSISI[rasio] if not potong else "single subject, isolated on plain pure white background")
    bagian.append("high quality, well composed, coherent details")
    bagian.append(LARANGAN)
    return ", ".join(bagian)


# ---------------------------------------------------------------- hermes
def jalankan_hermes(prompt, gambar=None, timeout=480):
    """Satu kueri Hermes non-interaktif; kembalikan (kode, stdout+stderr)."""
    cmd = [HERMES, "chat", "-Q", "-q", prompt, "--max-turns", "6", "--source", "tool"]
    if gambar:
        cmd += ["--image", gambar]
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, cwd=ROOT)
    except FileNotFoundError as e:
        raise SystemExit(f"[gambar] Hermes tidak ditemukan ('{HERMES}'). Pasang Hermes Agent atau set REDITOR_HERMES.") from e
    except subprocess.TimeoutExpired:
        return 124, "timeout"
    return r.returncode, (r.stdout or "") + "\n" + (r.stderr or "")


def cari_hasil(teks, sejak):
    """Cari gambar hasil image_generate di keluaran Hermes: tag MEDIA:, path lokal, URL gambar, atau file terbaru di cache Hermes."""
    kandidat = re.findall(r"MEDIA:\s*(\S+)", teks)
    kandidat += re.findall(r"(/[^\s'\"`<>()]+\.(?:png|jpe?g|webp))", teks, re.I)
    kandidat += re.findall(r"(https?://[^\s'\"`<>()]+)", teks)
    for k in kandidat:
        k = k.rstrip(".,;)]")
        if k.startswith("file://"):
            k = k[7:]
        if os.path.isfile(k) and k.lower().endswith(EXT):
            return k
        if k.startswith(("http://", "https://")):
            return k
    terbaru = None
    for pola in ("cache/images/**/*", "cache/generated/**/*", "images/**/*"):
        for f in glob.glob(os.path.join(HERMES_HOME, pola), recursive=True):
            if f.lower().endswith(EXT) and os.path.getmtime(f) >= sejak - 1 and (not terbaru or os.path.getmtime(f) > os.path.getmtime(terbaru)):
                terbaru = f
    return terbaru


def simpan_ke(sumber, tujuan):
    if sumber.startswith(("http://", "https://")):
        if urllib.parse.urlsplit(sumber).scheme not in ("http", "https"):
            raise RuntimeError("skema URL tidak didukung")
        req = urllib.request.Request(sumber, headers={"User-Agent": "reditor-gambar/3.0"})  # noqa: S310 — skema dicek di atas
        with urllib.request.urlopen(req, timeout=120) as r, open(tujuan, "wb") as f:  # noqa: S310  # nosec B310
            shutil.copyfileobj(r, f)
    else:
        shutil.copy2(sumber, tujuan)


def minta_gambar(prompt_lengkap, rasio, tujuan, jalankan=jalankan_hermes):
    ar = RASIO[rasio][0]
    perintah = (
        "Call the image_generate tool exactly once with these arguments and nothing else:\n"
        f"aspect_ratio: {ar}\nprompt: {prompt_lengkap}\n\n"
        "Do not rewrite or shorten the prompt. After the tool returns, reply with only the MEDIA:<path-or-url> line of the image."
    )
    sejak = time.time()
    kode, keluar = jalankan(perintah)
    sumber = cari_hasil(keluar, sejak)
    if not sumber:
        raise RuntimeError(f"Hermes tidak menghasilkan gambar (kode {kode}): {keluar.strip()[-400:]}")
    simpan_ke(sumber, tujuan)
    return sumber


# ---------------------------------------------------------------- cek lokal
def rapikan_lokal(path, rasio, potong=False):
    """Buka, tolak gambar rusak/kosong/kecil, potong pas ke rasio target (cover-crop). Kembalikan (ok, catatan)."""
    import numpy as np
    from PIL import Image
    try:
        im = Image.open(path)
        im.load()
    except Exception as e:  # file bukan gambar
        return False, f"bukan gambar valid ({e})"
    im = im.convert("RGB")
    w, h = im.size
    if min(w, h) < 512:
        return False, f"resolusi terlalu kecil ({w}x{h}); minimal sisi pendek 512 px"
    a = np.asarray(im.resize((64, 64))).astype(float)
    if a.std() < 6:
        return False, "gambar hampir polos/kosong"
    target = RASIO[rasio][1]
    asli = w / h
    catatan = []
    if abs(asli - target) / target > 0.04:
        if asli > target:
            nw = int(h * target)
            im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
        else:
            nh = int(w / target)
            im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
        catatan.append(f"dipotong {w}x{h} -> {im.size[0]}x{im.size[1]} agar pas {rasio}")
    if potong:
        im = potong_latar(im)
        catatan.append("latar polos dibuang (PNG transparan)")
    im.save(path)
    return True, "; ".join(catatan)


def potong_latar(img, toleransi=38):
    """Buang latar polos yang menyambung ke tepi gambar (flood fill dari 4 sudut) -> RGBA."""
    import numpy as np
    from PIL import Image, ImageDraw, ImageFilter
    rgb = img.convert("RGB")
    w, h = rgb.size
    tanda = (1, 254, 3)
    kerja = rgb.copy()
    for xy in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if kerja.getpixel(xy) != tanda:
            ImageDraw.floodfill(kerja, xy, tanda, thresh=toleransi)
    a = np.asarray(kerja)
    alfa = np.where((a == np.array(tanda)).all(-1), 0, 255).astype("uint8")
    m = Image.fromarray(alfa, "L").filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    out = rgb.convert("RGBA")
    out.putalpha(m)
    return out


# ---------------------------------------------------------------- juri
def baca_json(teks):
    for m in reversed(list(re.finditer(r"\{.*?\}", teks, re.S))):
        try:
            return json.loads(m.group(0))
        except ValueError:
            continue
    return None


def nilai_juri(path, subjek, gaya, jalankan=jalankan_hermes):
    """Hermes melihat gambar dan menilai. Kembalikan dict atau None bila model tidak bisa membaca gambar."""
    perintah = (
        "You are a strict art director reviewing an illustration for a short video. Look at the attached image.\n"
        f"Intended subject: {subjek}\nIntended style: {gaya}\n"
        "Reply with ONLY one JSON object, no prose:\n"
        '{"cocok": <0-10 how well it shows every element of the subject>, "kualitas": <0-10 visual quality: anatomy, '
        'composition, clean details, no artifacts>, "teks_atau_watermark": <true|false>, "cacat": ["short list"], '
        '"perbaikan": "<one short English phrase to add to the prompt to fix the biggest problem, or empty>"}'
    )
    kode, keluar = jalankan(perintah, gambar=path)
    j = baca_json(keluar)
    if not j or "cocok" not in j or "kualitas" not in j:
        return None
    try:
        j["cocok"], j["kualitas"] = float(j["cocok"]), float(j["kualitas"])
    except (TypeError, ValueError):
        return None
    return j


# ---------------------------------------------------------------- buat
def lembar(paths, tujuan):
    from PIL import Image
    ims = [Image.open(p).convert("RGB") for p in paths]
    t = 480
    ims = [im.resize((int(im.width * t / im.height), t)) for im in ims]
    W = sum(im.width for im in ims) + 8 * (len(ims) + 1)
    canvas = Image.new("RGB", (W, t + 16), "white")
    x = 8
    for im in ims:
        canvas.paste(im, (x, 8))
        x += im.width + 8
    canvas.save(tujuan, quality=88)


def buat(subjek, nama=None, rasio="9:16", gaya="flat", jumlah=1, coba=3, ambang=7.0, potong=False, juri=True, ke=None,
         jalankan=jalankan_hermes):
    alasan = periksa_prompt(subjek)
    if alasan:
        raise SystemExit(f"[gambar] ditolak: {alasan}")
    if rasio not in RASIO:
        raise SystemExit(f"rasio {rasio} tidak dikenal ({', '.join(RASIO)})")
    if gaya not in GAYA:
        raise SystemExit(f"gaya {gaya} tidak dikenal ({', '.join(GAYA)})")
    if tampak_indonesia(subjek):
        print("[gambar] peringatan: subjek tampak berbahasa Indonesia; tulis dalam bahasa Inggris agar gambar sesuai.", flush=True)
    ke = ke or DIR_AI
    os.makedirs(ke, exist_ok=True)
    nama = slug(nama or subjek)
    hasil = []
    for n in range(jumlah):
        tujuan = os.path.join(ke, f"{nama}-{n + 1}.png")
        perbaikan, riwayat, terbaik = "", [], None
        for k in range(max(1, coba)):
            p_lengkap = susun_prompt(subjek, gaya, rasio, potong, perbaikan)
            if n:
                p_lengkap += f", alternative take {n + 1}"
            sementara = tujuan[:-4] + f".coba{k + 1}.png"
            try:
                minta_gambar(p_lengkap, rasio, sementara, jalankan)
            except RuntimeError as e:
                riwayat.append({"coba": k + 1, "galat": str(e)[:300]})
                print(f"[gambar] #{n + 1} coba {k + 1}: {str(e)[:160]}", flush=True)
                continue
            ok, catatan = rapikan_lokal(sementara, rasio, potong)
            if not ok:
                riwayat.append({"coba": k + 1, "cek_lokal": catatan})
                print(f"[gambar] #{n + 1} coba {k + 1}: ditolak cek lokal — {catatan}", flush=True)
                os.remove(sementara)
                continue
            skor = nilai_juri(sementara, subjek, gaya, jalankan) if juri else None
            total = (skor["cocok"] + skor["kualitas"]) / 2 if skor else None
            riwayat.append({"coba": k + 1, "prompt_lengkap": p_lengkap, "cek_lokal": catatan, "juri": skor})
            if terbaik is None or (total or 0) > (terbaik[1] or 0):
                if terbaik:
                    os.remove(terbaik[0])
                terbaik = (sementara, total, skor, p_lengkap)
            else:
                os.remove(sementara)
            lulus = skor is None or (skor["cocok"] >= ambang and skor["kualitas"] >= ambang and not skor.get("teks_atau_watermark"))
            print(f"[gambar] #{n + 1} coba {k + 1}: " + (f"juri cocok {skor['cocok']:.0f}/10, kualitas {skor['kualitas']:.0f}/10"
                  + (", ada teks/watermark" if skor.get("teks_atau_watermark") else "") if skor else "tanpa juri"), flush=True)
            if lulus:
                break
            perbaikan = (skor or {}).get("perbaikan", "") or perbaikan
        if not terbaik:
            raise SystemExit(f"[gambar] gagal membuat gambar #{n + 1} setelah {coba} kali: {riwayat[-1] if riwayat else ''}\n"
                             "Cek: reditor gambar cek")
        os.replace(terbaik[0], tujuan)
        skor = terbaik[2]
        meta = {"subjek": subjek, "prompt_lengkap": terbaik[3], "gaya": gaya, "rasio": rasio, "potong": potong, "penyedia": "hermes",
                "model": model_hermes(), "juri": skor, "lulus_juri": bool(skor) and skor["cocok"] >= ambang and skor["kualitas"] >= ambang,
                "watermark": bool(skor and skor.get("teks_atau_watermark")), "riwayat": riwayat,
                "dibuat": time.strftime("%Y-%m-%d %H:%M"), "ai": True}
        with open(tujuan[:-4] + ".json", "w", encoding="utf-8") as f:
            json.dump(meta, f, indent=2, ensure_ascii=False)
        hasil.append(tujuan)
        status = (f"cocok {skor['cocok']:.0f} kualitas {skor['kualitas']:.0f}" if skor else "belum dinilai juri — lihat sendiri")
        print(f"OK {os.path.relpath(tujuan, ROOT)}  ({status})", flush=True)
        if skor and not meta["lulus_juri"]:
            print(f"[gambar] PERINGATAN: #{n + 1} belum lolos ambang juri ({ambang}); perjelas subjek atau ganti gaya.", flush=True)
    if len(hasil) > 1:
        lb = os.path.join(ke, f"{nama}-lembar.jpg")
        lembar(hasil, lb)
        print(f"OK lembar pilihan: {os.path.relpath(lb, ROOT)}")
    return hasil


# ---------------------------------------------------------------- siapkan & cek
def _baca_env(path):
    out = {}
    if os.path.exists(path):
        for ln in open(path, encoding="utf-8"):
            ln = ln.strip()
            if "=" in ln and not ln.startswith("#"):
                a, b = ln.split("=", 1)
                out[a.strip()] = b.strip().strip('"').strip("'")
    return out


def host_lokal(url):
    host = urllib.parse.urlsplit(url).hostname or ""
    return host in ("localhost", "127.0.0.1", "::1") or host.startswith(("10.", "192.168.")) or re.match(r"^172\.(1[6-9]|2\d|3[01])\.", host) is not None


def url_9router():
    """Alamat & kunci 9Router. ANTHROPIC_BASE_URL hanya dipakai bila menunjuk host lokal (9Router), bukan api.anthropic.com."""
    cfg = _baca_env(os.path.expanduser("~/.config/reditor/studio.env"))
    cfg.update({k: v for k, v in os.environ.items() if k.startswith(("NINEROUTER_", "ANTHROPIC_"))})
    if cfg.get("NINEROUTER_URL"):
        url, kunci = cfg["NINEROUTER_URL"], cfg.get("NINEROUTER_KEY", "")
    elif cfg.get("ANTHROPIC_BASE_URL") and host_lokal(cfg["ANTHROPIC_BASE_URL"]):
        url, kunci = cfg["ANTHROPIC_BASE_URL"], cfg.get("NINEROUTER_KEY") or cfg.get("ANTHROPIC_AUTH_TOKEN", "")
    else:
        url, kunci = URL_9ROUTER, cfg.get("NINEROUTER_KEY", "")
    return re.sub(r"/v1/?$", "", url.rstrip("/")), kunci


def model_9router():
    """Daftar model gambar di 9Router (hanya untuk diagnosis & memilih model saat siapkan). Hanya host lokal."""
    url, kunci = url_9router()
    if not host_lokal(url):
        return None, f"alamat 9Router {url} bukan host lokal/jaringan pribadi — kunci tidak dikirim"
    h = {"User-Agent": "reditor-gambar/3.0", **({"Authorization": f"Bearer {kunci}"} if kunci else {})}
    try:
        req = urllib.request.Request(f"{url}/v1/models/image", headers=h)  # noqa: S310 — host lokal dicek di atas
        with urllib.request.urlopen(req, timeout=15) as r:  # noqa: S310  # nosec B310
            j = json.loads(r.read() or b"{}")
        return [m.get("id") for m in j.get("data", []) if m.get("id")], url
    except Exception as e:  # 9Router mati / belum dipasang
        return None, f"{url} tidak bisa dihubungi ({e})"


def config_hermes(kunci):
    try:
        r = subprocess.run([HERMES, "config", "get", kunci], capture_output=True, text=True, timeout=20)
        return (r.stdout or "").strip() if r.returncode == 0 else ""
    except (FileNotFoundError, subprocess.TimeoutExpired):
        return ""


def model_hermes():
    return config_hermes("image_gen.openai.model") or config_hermes("image_gen.model") or "?"


def perintah_siapkan(url, model):
    return [
        [HERMES, "config", "set", "image_gen.provider", "openai"],
        [HERMES, "config", "set", "image_gen.openai.base_url", f"{url}/v1"],
        [HERMES, "config", "set", "image_gen.openai.key_env", "NINEROUTER_KEY"],
        [HERMES, "config", "set", "image_gen.openai.model", model],
    ]


def cmd_siapkan(a):
    ada, info = model_9router()
    if ada is None:
        sys.exit(f"[gambar] {info}. Jalankan 9Router dulu.")
    url = info
    model = a.model or (ada[0] if ada else None)
    if not model:
        sys.exit("[gambar] 9Router belum punya model gambar. Sambungkan provider gambar di dasbor 9Router, lalu ulangi.")
    print(f"9Router {url}  model gambar tersedia: {', '.join(ada) or '-'}\nDipakai: {model}\n")
    cmds = perintah_siapkan(url, model)
    for c in cmds:
        print("  " + " ".join(c))
    print("\nKunci 9Router harus ada di lingkungan Hermes:  echo 'NINEROUTER_KEY=<kunci-9router>' >> ~/.hermes/.env")
    if a.terapkan:
        for c in cmds:
            subprocess.run(c, check=True)
        print("OK konfigurasi Hermes diperbarui. Uji: reditor gambar cek && reditor gambar buat \"a red apple on a table\"")
    else:
        print("\n(belum diterapkan; tambahkan --terapkan untuk menjalankan perintah di atas)")


def cmd_cek(_a):
    masalah = []
    jalur = shutil.which(HERMES)
    print(f"Hermes            {'ok ' + jalur if jalur else 'TIDAK ADA'}")
    if not jalur:
        masalah.append("pasang Hermes Agent")
    prov = config_hermes("image_gen.provider") if jalur else ""
    base = config_hermes("image_gen.openai.base_url") if jalur else ""
    model = config_hermes("image_gen.openai.model") if jalur else ""
    print(f"image_gen         provider={prov or '-'} base_url={base or '-'} model={model or '-'}")
    if jalur and (prov != "openai" or "/v1" not in base):
        masalah.append("image_generate Hermes belum diarahkan ke 9Router: reditor gambar siapkan --terapkan")
    ada, info = model_9router()
    print(f"9Router           {info if ada is None else info + ' — model gambar: ' + (', '.join(ada) or '-')}")
    if ada is None:
        masalah.append("9Router tidak bisa dihubungi")
    elif not ada:
        masalah.append("9Router belum punya model gambar")
    elif model and model not in ada:
        masalah.append(f"model '{model}' tidak ada di 9Router")
    kunci_env = _baca_env(os.path.join(HERMES_HOME, ".env")).get("NINEROUTER_KEY") or os.environ.get("NINEROUTER_KEY")
    print(f"NINEROUTER_KEY    {'ada' if kunci_env else 'belum ada di ~/.hermes/.env (wajib bila auth 9Router aktif)'}")
    for m in masalah:
        print("  ! " + m)
    print("LULUS" if not masalah else "BELUM SIAP")
    sys.exit(1 if masalah else 0)


# ---------------------------------------------------------------- daftar & kredit
def daftar_ai(ke=None):
    out = []
    for j in sorted(glob.glob(os.path.join(ke or DIR_AI, "**", "*.json"), recursive=True)):
        try:
            m = json.load(open(j, encoding="utf-8"))
        except ValueError:
            continue
        if m.get("ai"):
            out.append((j[:-5] + ".png", m))
    return out


def teks_kredit(ke=None):
    model = sorted({m.get("model") or "?" for _, m in daftar_ai(ke)})
    if not model:
        return ""
    return "Sebagian ilustrasi dalam video ini dibuat dengan AI (" + ", ".join(model) + ", lewat Hermes Agent)."


def main(argv=None):
    ap = argparse.ArgumentParser(prog="reditor gambar", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("siapkan"); p.add_argument("--model"); p.add_argument("--terapkan", action="store_true"); p.set_defaults(fn=cmd_siapkan)
    p = sp.add_parser("cek"); p.set_defaults(fn=cmd_cek)
    p = sp.add_parser("buat")
    p.add_argument("subjek")
    p.add_argument("--nama")
    p.add_argument("--rasio", default="9:16", choices=list(RASIO))
    p.add_argument("--gaya", default="flat", choices=list(GAYA))
    p.add_argument("--jumlah", type=int, default=1)
    p.add_argument("--coba", type=int, default=3)
    p.add_argument("--ambang", type=float, default=7.0)
    p.add_argument("--potong", action="store_true")
    p.add_argument("--tanpa-juri", action="store_true")
    p.add_argument("--ke")
    p.set_defaults(fn=lambda a: buat(a.subjek, a.nama, a.rasio, a.gaya, a.jumlah, a.coba, a.ambang, a.potong, not a.tanpa_juri, a.ke)
                   if 1 <= a.jumlah <= 6 else sys.exit("--jumlah 1..6"))
    p = sp.add_parser("daftar")
    p.set_defaults(fn=lambda a: [print(f"{os.path.relpath(x, ROOT)}  [juri {((m.get('juri') or {}).get('cocok', '-'))}/"
                                       f"{((m.get('juri') or {}).get('kualitas', '-'))}, {m.get('gaya')}]  {m.get('subjek')}") for x, m in daftar_ai()])
    p = sp.add_parser("kredit")
    p.set_defaults(fn=lambda a: print(teks_kredit() or "(belum ada gambar AI)"))
    a = ap.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()
