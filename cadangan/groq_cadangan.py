#!/usr/bin/env python3
"""
groq_cadangan.py — jalur CADANGAN reditor lewat Groq (GPT-OSS 120B) saat kuota Claude habis.

Terpisah total dari jalur Claude: tidak menyentuh WebUI/Studio (`claude -p`), `reditor multi`,
atau laporan kantor. Hanya Python standar (tanpa pip), cocok untuk terminal NetHunter.

  reditor cadangan                         chat interaktif (asisten umum Studio Cetakinds)
  reditor cadangan --agen naskah           chat sebagai agen tim (kepala|ide|niche|naskah|editor|vfx|sfx)
  reditor cadangan -p "tulis 5 ide video"  sekali jalan, jawaban ke stdout (bisa di-pipe)
  reditor cadangan cek                     uji API key + model
  reditor cadangan --simpan ...            simpan percakapan ke naskah/cadangan/<waktu>-<agen>.md

Kunci API: env GROQ_API_KEY, atau baris GROQ_KEY=gsk_... di ~/.config/reditor/keys
(file yang sama dengan kunci Pixabay/Pexels). Kunci tidak pernah dicetak.
Model: --model, atau env REDITOR_GROQ_MODEL (bawaan openai/gpt-oss-120b).

Perintah di dalam chat: /reset  /simpan  /model <id>  /effort low|medium|high  /exit
"""
import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TIM_AGEN = os.path.join(ROOT, ".claude", "skills", "reditor-nethunter", "references", "tim-agen.md")
SIMPAN_DIR = os.path.join(ROOT, "naskah", "cadangan")  # naskah/* sudah di-.gitignore
KEYS_FILE = os.path.expanduser("~/.config/reditor/keys")

API = "https://api.groq.com/openai/v1"
MODEL = os.environ.get("REDITOR_GROQ_MODEL", "openai/gpt-oss-120b")
UA = "reditor-cadangan/1.0"
AGEN = {"kepala": "Kepala Divisi", "ide": "Ide", "niche": "Niche", "naskah": "Naskah",
        "editor": "Editor", "vfx": "VFX", "sfx": "SFX"}

TTY = sys.stdout.isatty()
def _c(kode, s):
    return f"\033[{kode}m{s}\033[0m" if TTY else s

DASAR = """Kamu asisten CADANGAN Studio Cetakinds (channel YouTube Cetakinds), dipakai saat Claude tidak tersedia.
Jawab dalam Bahasa Indonesia, ringkas dan langsung bisa dipakai.
Batasan penting:
- Kamu TIDAK bisa membuka web, menjalankan perintah, atau membaca file proyek. Jangan mengaku melakukannya.
- Jangan mengarang data (views, tren, angka, nama, kutipan). Klaim faktual yang belum pasti tandai [perlu cek sumber],
  supaya diverifikasi nanti sebelum tampil di video. Tandai juga [saran] untuk pendapatmu sendiri.
- Gaya channel: ekonomi & teknologi di balik barang sehari-hari, percetakan, pertanyaan "kok bisa".
- Setelah naskah voiceover selesai: berhenti, jangan lanjut ke storyboard/kode/SFX/render. Tunggu VO pengguna.
- CTA tetap: "Pencet tombol ikuti buat tambah wawasan bareng Cetakinds."
"""


def baca_kunci():
    k = os.environ.get("GROQ_API_KEY", "").strip()
    if k:
        return k
    if os.path.exists(KEYS_FILE):
        with open(KEYS_FILE, encoding="utf-8") as f:
            for ln in f:
                ln = ln.strip()
                if ln.startswith("#") or "=" not in ln:
                    continue
                nama, nilai = ln.split("=", 1)
                if nama.strip() in ("GROQ_KEY", "GROQ_API_KEY"):
                    return nilai.strip().strip('"').strip("'")
    raise SystemExit(_c(31, "Kunci Groq belum ada.") + f"\nTambahkan baris  GROQ_KEY=gsk_...  ke {KEYS_FILE}"
                     "\natau: export GROQ_API_KEY=gsk_...   (buat kunci di https://console.groq.com/keys)")


def bagian_agen(teks, agen):
    """Ambil 'Aturan bersama' + bagian agen dari tim-agen.md untuk system prompt."""
    def potong(judul_re):
        m = re.search(rf"^## {judul_re}.*?$(.*?)(?=^## |\Z)", teks, re.M | re.S)
        return m.group(1).strip() if m else ""
    nama = AGEN[agen]
    isi = potong(r"Kepala Divisi") if agen == "kepala" else potong(rf"Agen \d+ · {re.escape(nama)}\b")
    bersama = potong(r"Aturan bersama")
    return f"## Aturan bersama tim\n{bersama}\n\n## Peranmu: agen {nama}\n{isi}".strip()


def system_prompt(agen):
    if not agen:
        return DASAR
    try:
        with open(TIM_AGEN, encoding="utf-8") as f:
            peran = bagian_agen(f.read(), agen)
    except OSError:
        peran = f"## Peranmu: agen {AGEN[agen]}"
    return (DASAR + "\nPerintah `reditor ...` di bawah tidak bisa kamu jalankan sendiri; sebutkan saja perintah yang perlu "
            "dijalankan pengguna.\n\n" + peran)


def _request(kunci, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    # API konstan https:// — tidak ada skema lain yang bisa masuk
    return urllib.request.Request(f"{API}{path}",  # noqa: S310
                                   data=data, method="POST" if data else "GET", headers={
        "Authorization": f"Bearer {kunci}", "Content-Type": "application/json", "User-Agent": UA})


def _galat(e):
    if isinstance(e, urllib.error.HTTPError):
        try:
            pesan = json.loads(e.read().decode()).get("error", {}).get("message", "")
        except Exception:
            pesan = ""
        saran = {401: "kunci salah/kedaluwarsa", 429: "batas pemakaian Groq tercapai, tunggu sebentar",
                 413: "percakapan terlalu panjang, /reset dulu"}.get(e.code, "")
        return f"HTTP {e.code} {pesan} {('— ' + saran) if saran else ''}".strip()
    return f"koneksi gagal: {getattr(e, 'reason', e)}"


def parse_sse(baris_iter, usage=None):
    """Hasilkan potongan teks dari stream SSE chat completions. usage (dict) diisi bila server melaporkannya."""
    for raw in baris_iter:
        ln = raw.decode("utf-8", "ignore").strip() if isinstance(raw, bytes) else raw.strip()
        if not ln.startswith("data:"):
            continue
        data = ln[5:].strip()
        if data == "[DONE]":
            return
        try:
            obj = json.loads(data)
        except json.JSONDecodeError:
            continue
        u = obj.get("usage") or (obj.get("x_groq") or {}).get("usage")
        if usage is not None and u:
            usage.update(u)
        choices = obj.get("choices") or [{}]
        teks = (choices[0].get("delta") or {}).get("content")
        if teks:
            yield teks


def tanya(kunci, pesan, model, effort, tampil=True, jenis="chat"):
    body = {"model": model, "messages": pesan, "stream": True, "max_completion_tokens": 8192}
    if "gpt-oss" in model:
        body["reasoning_effort"] = effort
    jawab, usage, mulai = [], {}, time.time()
    try:
        with urllib.request.urlopen(_request(kunci, "/chat/completions", body), timeout=180) as r:  # noqa: S310
            for t in parse_sse(r, usage):
                jawab.append(t)
                if tampil:
                    print(t, end="", flush=True)
    except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as e:
        print(_c(31, f"\n[cadangan] {_galat(e)}"), file=sys.stderr)
        return None
    if tampil:
        print()
    try:
        import pemakaian as pm
        pm.catat(pm.dari_groq(jenis, usage, time.time() - mulai))
    except ImportError:
        pass
    return "".join(jawab)


def cek(kunci, model):
    try:
        with urllib.request.urlopen(_request(kunci, "/models"), timeout=30) as r:  # noqa: S310
            ids = {m["id"] for m in json.load(r).get("data", [])}
    except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as e:
        raise SystemExit(_c(31, f"Gagal: {_galat(e)}")) from None
    print(_c(32, "Kunci Groq OK."))
    print(f"Model {model}: " + (_c(32, "tersedia") if model in ids else _c(31, "TIDAK tersedia")))
    oss = sorted(i for i in ids if "gpt-oss" in i)
    if oss:
        print("Model GPT-OSS di akun ini: " + ", ".join(oss))


def simpan(pesan, agen, model):
    os.makedirs(SIMPAN_DIR, exist_ok=True)
    path = os.path.join(SIMPAN_DIR, f"{time.strftime('%Y%m%d-%H%M%S')}-{agen or 'umum'}.md")
    with open(path, "w", encoding="utf-8") as f:
        f.write(f"# Percakapan cadangan Groq ({model}) — agen {AGEN.get(agen, 'umum')}\n\n"
                "> Dibuat model cadangan, bukan Claude. Fakta bertanda [perlu cek sumber] wajib diverifikasi.\n\n")
        for m in pesan[1:]:
            f.write(f"## {'Kamu' if m['role'] == 'user' else 'Groq'}\n\n{m['content']}\n\n")
    return path


def chat(kunci, agen, model, effort, simpan_otomatis):
    pesan = [{"role": "system", "content": system_prompt(agen)}]
    label = AGEN.get(agen, "umum")
    print(_c(90, f"[CADANGAN GROQ] model {model} · agen {label} · effort {effort} · /exit untuk keluar"))
    while True:
        try:
            masuk = input(_c(96, "\nKamu > ")).strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if not masuk:
            continue
        if masuk in ("/exit", "/keluar"):
            break
        if masuk == "/reset":
            pesan = pesan[:1]
            print(_c(90, "Riwayat dihapus."))
            continue
        if masuk == "/simpan":
            print(_c(90, f"Disimpan: {os.path.relpath(simpan(pesan, agen, model), ROOT)}"))
            continue
        if masuk.startswith(("/model", "/effort")):
            cmd, _, arg = masuk.partition(" ")
            if not arg.strip():
                print(_c(90, f"Pakai: {cmd} <nilai>"))
                continue
            if cmd == "/model":
                model = arg.strip()
            else:
                effort = arg.strip()
            print(_c(90, f"model {model} · effort {effort}"))
            continue
        pesan.append({"role": "user", "content": masuk})
        print(_c(92, "Groq > "), end="", flush=True)
        jawab = tanya(kunci, pesan, model, effort)
        if jawab is None:
            pesan.pop()
        else:
            pesan.append({"role": "assistant", "content": jawab})
    if simpan_otomatis and len(pesan) > 1:
        print(_c(90, f"Disimpan: {os.path.relpath(simpan(pesan, agen, model), ROOT)}"))


def main(argv=None):
    ap = argparse.ArgumentParser(prog="reditor cadangan", description="Jalur cadangan reditor via Groq (GPT-OSS).")
    ap.add_argument("aksi", nargs="?", choices=["chat", "cek"], default="chat")
    ap.add_argument("--agen", choices=sorted(AGEN), help="peran dari tim agen Studio Cetakinds")
    ap.add_argument("-p", "--prompt", help="sekali jalan; '-' = baca dari stdin")
    ap.add_argument("--model", default=MODEL)
    ap.add_argument("--effort", choices=["low", "medium", "high"], default="medium")
    ap.add_argument("--simpan", action="store_true", help="simpan percakapan ke naskah/cadangan/")
    a = ap.parse_args(argv)

    kunci = baca_kunci()
    if a.aksi == "cek":
        return cek(kunci, a.model)
    if a.prompt is not None:
        isi = sys.stdin.read() if a.prompt == "-" else a.prompt
        pesan = [{"role": "system", "content": system_prompt(a.agen)}, {"role": "user", "content": isi}]
        jawab = tanya(kunci, pesan, a.model, a.effort)
        if jawab is None:
            sys.exit(1)
        if a.simpan:
            pesan.append({"role": "assistant", "content": jawab})
            print(_c(90, f"Disimpan: {os.path.relpath(simpan(pesan, a.agen, a.model), ROOT)}"), file=sys.stderr)
        return
    chat(kunci, a.agen, a.model, a.effort, a.simpan)


if __name__ == "__main__":
    main()
