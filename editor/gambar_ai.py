#!/usr/bin/env python3
"""reditor gambar — gambar dari teks (text-to-image) untuk bahan video: ilustrasi, metafora, karakter, latar.

  reditor gambar buat "tikus berdasi duduk di kursi kantor" [--nama tikus-berdasi] [--rasio 9:16|1:1|16:9|4:5]
                 [--gaya flat|kartun-3d|arsip|editorial|realistis|malam|bebas] [--jumlah 4] [--seed 7]
                 [--potong] [--penyedia pollinations|huggingface|cloudflare] [--ke DIR]
        -> referensi/ai/<nama>-<n>.png (+ .json asal-usul) dan <nama>-lembar.jpg bila --jumlah > 1
  reditor gambar daftar            gambar AI yang sudah dibuat
  reditor gambar kredit            baris kredit "ilustrasi AI" untuk deskripsi/caption

Penyedia (otomatis: huggingface -> cloudflare -> pollinations, sesuai kunci yang tersedia):
  huggingface   HF_TOKEN di ~/.config/reditor/keys atau env (gratis); FLUX.1-schnell, kualitas penuh, tanpa watermark.
  cloudflare    CF_ACCOUNT_ID + CF_API_TOKEN (kuota gratis harian); Workers AI flux-1-schnell, tanpa watermark.
  pollinations  tanpa kunci; https://image.pollinations.ai. TANPA token hasilnya resolusi rendah dan BER-WATERMARK
                (ditandai "watermark": true, ditolak QC Nalarka karena video harus tanpa watermark). Isi POLLINATIONS_TOKEN
                untuk akun terdaftar.
Endpoint layanan gratis bisa berubah atau dibatasi; bila gagal, penyedia berikutnya dicoba.

Tulis prompt dalam BAHASA INGGRIS (model memahami Inggris jauh lebih baik): "tikus berdasi" ->
"a fat rat wearing a business suit and red necktie, sitting in a luxurious office chair".

--potong: buang latar polos (warna sudut gambar) jadi PNG transparan, cocok untuk potongan di preset editorial/arsip.
Prompt otomatis diberi akhiran gaya (`--gaya`) agar seragam dengan preset Nalarka; `--gaya bebas` tanpa akhiran.
"""
import argparse
import base64
import glob
import hashlib
import io
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DIR_AI = os.path.join(ROOT, "referensi", "ai")
UA = "reditor-gambar/1.0"

UKURAN = {"9:16": (768, 1344), "1:1": (1024, 1024), "16:9": (1344, 768), "4:5": (896, 1120)}

GAYA = {
    "flat": "flat vector illustration, clean shapes, bold simple colors, minimal shading, no text",
    "kartun-3d": "3D animated movie style character, soft cinematic lighting, expressive, high detail, no text",
    "arsip": "vintage archival photograph, black and white with sepia tint, film grain, halftone newspaper print, no text",
    "editorial": "high contrast black and white studio photo cutout, isolated on plain white background, editorial poster style, no text",
    "realistis": "photorealistic, natural light, detailed, no text",
    "malam": "flat 2D vector illustration at night, deep navy and purple palette, warm glowing lights, simple faceless figures, no text",
    "bebas": "",
}

# Kata yang menandakan orang nyata / tokoh berhak cipta / merek: prompt ditolak agar tidak membuat gambar menyesatkan.
TERLARANG = re.compile(
    r"\b(jokowi|prabowo|gibran|megawati|anies|ganjar|puan|sby|soeharto|soekarno|trump|biden|obama|putin|elon musk|"
    r"mickey|disney|marvel|pixar|pokemon|pikachu|doraemon|naruto|spongebob|hello kitty|logo pdip|logo gerindra|logo golkar)\b",
    re.I,
)


def keys():
    k = {}
    p = os.path.expanduser("~/.config/reditor/keys")
    if os.path.exists(p):
        for ln in open(p, encoding="utf-8"):
            if "=" in ln and not ln.lstrip().startswith("#"):
                a, b = ln.strip().split("=", 1)
                k[a.strip()] = b.strip()
    for n in ("HF_TOKEN", "CF_ACCOUNT_ID", "CF_API_TOKEN", "POLLINATIONS_TOKEN"):
        if os.environ.get(n):
            k[n] = os.environ[n]
    return k


def slug(s, n=32):
    return re.sub(r"[^a-z0-9]+", "-", (s or "").lower())[:n].strip("-") or "gambar"


def susun_prompt(prompt, gaya):
    akhiran = GAYA.get(gaya, "")
    return f"{prompt.strip()}, {akhiran}" if akhiran else prompt.strip()


KATA_ID = {"yang", "dan", "di", "dengan", "sedang", "pakai", "memakai", "berdasi", "tikus", "orang", "rumah", "uang", "duduk", "kursi", "sebuah", "warna"}


def urutan_penyedia(pilih, k):
    """Penyedia diminta dulu; bila 'auto', yang punya kunci dulu, pollinations terakhir."""
    if pilih and pilih != "auto":
        return [pilih] + [x for x in PENYEDIA if x != pilih]
    ada = [x for x, syarat in (("huggingface", ["HF_TOKEN"]), ("cloudflare", ["CF_ACCOUNT_ID", "CF_API_TOKEN"])) if all(k.get(s_) for s_ in syarat)]
    sisa = [x for x in PENYEDIA if x not in ada and x != "pollinations"]
    return ada + ["pollinations"] + sisa


def ber_watermark(penyedia, k):
    return penyedia == "pollinations" and not k.get("POLLINATIONS_TOKEN")


def periksa_prompt(prompt):
    """Kembalikan alasan penolakan (str) atau None."""
    m = TERLARANG.search(prompt)
    if m:
        return (f"prompt menyebut '{m.group(0)}' (orang nyata / tokoh berhak cipta / merek). Buat versi generik: "
                "simbol atau tokoh orisinal tanpa nama, wajah, atau logo pihak nyata.")
    return None


def _https(url):
    if urllib.parse.urlsplit(url).scheme != "https":
        raise SystemExit(f"URL ditolak (hanya https): {url}")
    return url


def _minta(url, data=None, headers=None, timeout=180):
    req = urllib.request.Request(_https(url), data=data, headers={"User-Agent": UA, **(headers or {})})  # noqa: S310
    with urllib.request.urlopen(req, timeout=timeout) as r:  # noqa: S310  # nosec B310
        return r.read(), r.headers.get("Content-Type", "")


def ambil_pollinations(prompt, w, h, seed, k):
    par = {"width": w, "height": h, "seed": seed, "model": "flux", "nologo": "true", "enhance": "false"}
    if k.get("POLLINATIONS_TOKEN"):
        par["token"] = k["POLLINATIONS_TOKEN"]
    q = urllib.parse.urlencode(par)
    data, ct = _minta(f"https://image.pollinations.ai/prompt/{urllib.parse.quote(prompt)}?{q}")
    if "image" not in ct:
        raise RuntimeError(f"pollinations membalas {ct}: {data[:200]!r}")
    return data


def ambil_huggingface(prompt, w, h, seed, k):
    if not k.get("HF_TOKEN"):
        raise RuntimeError("HF_TOKEN belum diisi di ~/.config/reditor/keys")
    body = json.dumps({"inputs": prompt, "parameters": {"width": w, "height": h, "seed": seed}}).encode()
    data, ct = _minta("https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell", body,
                      {"Authorization": f"Bearer {k['HF_TOKEN']}", "Content-Type": "application/json", "Accept": "image/png"})
    if "image" not in ct:
        raise RuntimeError(f"huggingface membalas {ct}: {data[:200]!r}")
    return data


def ambil_cloudflare(prompt, w, h, seed, k):
    if not (k.get("CF_ACCOUNT_ID") and k.get("CF_API_TOKEN")):
        raise RuntimeError("CF_ACCOUNT_ID / CF_API_TOKEN belum diisi di ~/.config/reditor/keys")
    url = f"https://api.cloudflare.com/client/v4/accounts/{k['CF_ACCOUNT_ID']}/ai/run/@cf/black-forest-labs/flux-1-schnell"
    data, _ = _minta(url, json.dumps({"prompt": prompt, "seed": seed, "steps": 6}).encode(),
                     {"Authorization": f"Bearer {k['CF_API_TOKEN']}", "Content-Type": "application/json"})
    j = json.loads(data)
    if not j.get("success", True) or not (j.get("result") or {}).get("image"):
        raise RuntimeError(f"cloudflare gagal: {str(j)[:200]}")
    return base64.b64decode(j["result"]["image"])


PENYEDIA = {"pollinations": ambil_pollinations, "huggingface": ambil_huggingface, "cloudflare": ambil_cloudflare}


def potong_latar(img, toleransi=38):
    """Buang latar polos yang menyambung ke tepi gambar (flood fill dari 4 sudut) -> RGBA."""
    from PIL import Image, ImageDraw, ImageFilter
    rgb = img.convert("RGB")
    w, h = rgb.size
    tanda = (1, 254, 3)
    kerja = rgb.copy()
    for xy in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)):
        if kerja.getpixel(xy) != tanda:
            ImageDraw.floodfill(kerja, xy, tanda, thresh=toleransi)
    import numpy as np
    a = np.asarray(kerja)
    alfa = np.where((a == np.array(tanda)).all(-1), 0, 255).astype("uint8")
    m = Image.fromarray(alfa, "L").filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    out = rgb.convert("RGBA")
    out.putalpha(m)
    return out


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


def buat(prompt, nama=None, rasio="9:16", gaya="flat", jumlah=1, seed=None, potong=False, penyedia="auto", ke=None):
    from PIL import Image
    alasan = periksa_prompt(prompt)
    if alasan:
        raise SystemExit(f"[gambar] ditolak: {alasan}")
    if rasio not in UKURAN:
        raise SystemExit(f"rasio {rasio} tidak dikenal ({', '.join(UKURAN)})")
    if gaya not in GAYA:
        raise SystemExit(f"gaya {gaya} tidak dikenal ({', '.join(GAYA)})")
    w, h = UKURAN[rasio]
    if len(set(re.findall(r"[a-z]+", prompt.lower())) & KATA_ID) >= 2:
        print("[gambar] peringatan: prompt tampak berbahasa Indonesia; hasil jauh lebih sesuai bila ditulis dalam bahasa Inggris.", flush=True)
    p_lengkap = susun_prompt(prompt, gaya)
    if potong and "background" not in p_lengkap:
        p_lengkap += ", isolated on plain white background"
    ke = ke or DIR_AI
    os.makedirs(ke, exist_ok=True)
    nama = slug(nama or prompt)
    s0 = seed if seed is not None else int(hashlib.sha1(p_lengkap.encode(), usedforsecurity=False).hexdigest()[:6], 16) % 100000
    k = keys()
    urutan = urutan_penyedia(penyedia, k)
    hasil = []
    for n in range(jumlah):
        sd = s0 + n
        tujuan = os.path.join(ke, f"{nama}-{n + 1}.png")
        data, dipakai, galat = None, None, []
        for pv in urutan:
            for coba in range(2):
                try:
                    data = PENYEDIA[pv](p_lengkap, w, h, sd, k)
                    dipakai = pv
                    break
                except (urllib.error.URLError, RuntimeError, TimeoutError, OSError, ValueError) as e:
                    galat.append(f"{pv}: {e}")
                    if isinstance(e, RuntimeError) and "belum diisi" in str(e):
                        break
                    time.sleep(2 * (coba + 1))
            if data:
                break
        if not data:
            raise SystemExit("[gambar] semua penyedia gagal:\n  " + "\n  ".join(galat[-6:]))
        im = Image.open(io.BytesIO(data))
        im = potong_latar(im) if potong else im.convert("RGB")
        im.save(tujuan)
        meta = {"prompt": prompt, "prompt_lengkap": p_lengkap, "gaya": gaya, "rasio": rasio, "ukuran": [w, h], "seed": sd,
                "penyedia": dipakai, "potong": potong, "dibuat": time.strftime("%Y-%m-%d %H:%M"), "ai": True,
                "ukuran_asli": list(im.size), "watermark": ber_watermark(dipakai, k)}
        with open(tujuan[:-4] + ".json", "w", encoding="utf-8") as f:
            json.dump(meta, f, indent=2, ensure_ascii=False)
        hasil.append(tujuan)
        print(f"OK {os.path.relpath(tujuan, ROOT)}  ({dipakai}, seed {sd}, {im.size[0]}x{im.size[1]})", flush=True)
        if meta["watermark"]:
            print("[gambar] PERINGATAN: hasil pollinations tanpa token ber-watermark & resolusi rendah — hanya untuk draf/pratinjau. "
                  "Untuk video final isi HF_TOKEN (gratis) atau CF_ACCOUNT_ID+CF_API_TOKEN di ~/.config/reditor/keys.", flush=True)
    if len(hasil) > 1:
        lb = os.path.join(ke, f"{nama}-lembar.jpg")
        lembar(hasil, lb)
        print(f"OK lembar pilihan: {os.path.relpath(lb, ROOT)}")
    return hasil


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
    pv = sorted({m.get("penyedia") or "?" for _, m in daftar_ai(ke)})
    if not pv:
        return ""
    nama = {"pollinations": "Pollinations (FLUX)", "huggingface": "FLUX.1-schnell via Hugging Face", "cloudflare": "FLUX.1-schnell via Cloudflare Workers AI"}
    return "Sebagian ilustrasi dalam video ini dibuat dengan AI (" + ", ".join(nama.get(p, p) for p in pv) + ")."


def main(argv=None):
    ap = argparse.ArgumentParser(prog="reditor gambar", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("buat")
    p.add_argument("prompt")
    p.add_argument("--nama")
    p.add_argument("--rasio", default="9:16", choices=list(UKURAN))
    p.add_argument("--gaya", default="flat", choices=list(GAYA))
    p.add_argument("--jumlah", type=int, default=1)
    p.add_argument("--seed", type=int)
    p.add_argument("--potong", action="store_true")
    p.add_argument("--penyedia", default="auto", choices=["auto", *PENYEDIA])
    p.add_argument("--ke")
    sp.add_parser("daftar")
    sp.add_parser("kredit")
    a = ap.parse_args(argv)
    if a.cmd == "buat":
        if not 1 <= a.jumlah <= 8:
            sys.exit("--jumlah 1..8")
        buat(a.prompt, a.nama, a.rasio, a.gaya, a.jumlah, a.seed, a.potong, a.penyedia, a.ke)
    elif a.cmd == "daftar":
        for p_, m in daftar_ai():
            print(f"{os.path.relpath(p_, ROOT)}  [{m.get('penyedia')}, {m.get('gaya')}]  {m.get('prompt')}")
    else:
        print(teks_kredit() or "(belum ada gambar AI)")


if __name__ == "__main__":
    main()
