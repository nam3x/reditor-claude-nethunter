#!/usr/bin/env python3
"""reditor multi — terminal satu layar untuk channel Cetakinds (Python stdlib, ringan untuk NetHunter arm64).

Mesin utama: Claude Code (semua agen: Kepala Divisi, Ide, Niche, Naskah, Editor, VFX, SFX).
Gemini TIDAK dijalankan dari sini. Untuk riset ide/niche/naskah, reditor bisa membuatkan prompt siap salin
ke aplikasi/web Gemini; jawabannya bisa ditempel balik dengan /tempel.

Perintah di menu:
  <topik>      pra-produksi topik itu (pilih: Claude mengerjakan, atau buat prompt Gemini)
  /baru        sama, tanya topik dulu
  /prompt      buat prompt Gemini saja: Ide, Niche, Naskah+brief dalam SATU file (naskah/prompt-gemini.txt + Download HP)
  /tempel      tempel jawaban Gemini -> naskah/brief-produksi.md + naskah/claude-prompt.txt
  /produksi    buka Claude Code dengan naskah/claude-prompt.txt (Editor -> VFX -> SFX)
  /status      jumlah aset + laporan agen
  /graph       perbarui peta kode graphify
  /webui       nyalakan/cek WebUI Process Monitor (port 5173)
  /keluar      keluar
"""
from __future__ import annotations

import os
import shutil
import socket
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REDITOR = os.path.join(ROOT, "bin", "reditor")
NASKAH_DIR = os.path.join(ROOT, "naskah")
PROMPT_FILE = os.path.join(NASKAH_DIR, "prompt-gemini.txt")
BRIEF = os.path.join(NASKAH_DIR, "brief-produksi.md")
CPROMPT = os.path.join(NASKAH_DIR, "claude-prompt.txt")
OUT_DIR = os.path.join(ROOT, "out")
PORT = int(os.environ.get("REDITOR_WEBUI_PORT", "5173"))
FOLDER_ASET = ["VO", "raw-footage", "Musik", "VFX"]
DOWNLOAD_HP = os.environ.get("REDITOR_DOWNLOAD_DIR") or next((d for d in ("/sdcard/Download", "/storage/emulated/0/Download") if os.path.isdir(d)), None)

TTY = sys.stdout.isatty()
def warna(kode: str, s: str) -> str:
    return f"\033[{kode}m{s}\033[0m" if TTY else s
ok = lambda s: print(warna("32", s))
info = lambda s: print(warna("36", s))
peringatan = lambda s: print(warna("33", s))
galat = lambda s: print(warna("31", s), file=sys.stderr)
emas = lambda s: warna("38;5;179", s)


# ---------------------------------------------------------------- utilitas
def lapor(agen: str, ringkasan: str, *extra: str) -> None:
    subprocess.run([REDITOR, "lapor", agen, ringkasan, *extra], cwd=ROOT,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def arahan_kepala() -> str:
    try:
        r = subprocess.run([sys.executable, os.path.join(ROOT, "editor", "lapor.py"), "--lihat-arahan"],
                           capture_output=True, text=True, timeout=10)
        return r.stdout.strip()
    except Exception:
        return ""


def hitung(folder: str) -> int:
    n = 0
    for _d, _s, files in os.walk(os.path.join(ROOT, folder)):
        n += sum(1 for f in files if not f.startswith(".") and f != "README.md")
    return n


def port_hidup(port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex(("127.0.0.1", port)) == 0


def pastikan_webui(diam: bool = False) -> None:
    if port_hidup(PORT):
        if not diam:
            ok(f"WebUI aktif: http://localhost:{PORT}")
        return
    os.makedirs(OUT_DIR, exist_ok=True)
    log = open(os.path.join(OUT_DIR, "webui.log"), "a", encoding="utf-8")
    subprocess.Popen([sys.executable, os.path.join(ROOT, "kantor", "webui.py")], cwd=ROOT,
                     stdout=log, stderr=log, stdin=subprocess.DEVNULL, start_new_session=True)
    for _ in range(20):
        if port_hidup(PORT):
            break
        time.sleep(0.15)
    if port_hidup(PORT):
        ok(f"WebUI dinyalakan: http://localhost:{PORT}  (log: out/webui.log)")
    else:
        peringatan("WebUI belum menjawab; cek out/webui.log")


def ambil_bagian(teks: str, nama: str) -> str:
    """Ambil isi di antara ===NAMA=== dan penanda berikutnya."""
    tanda = f"==={nama}==="
    i = teks.find(tanda)
    if i < 0:
        return ""
    i += len(tanda)
    j = teks.find("\n===", i)
    return teks[i:j if j >= 0 else len(teks)].strip()


def naskah_bersih(brief: str) -> str:
    """Bagian 'Naskah Voiceover' dari brief (untuk ditampilkan agar siap rekam)."""
    lines = brief.splitlines()
    out, aktif = [], False
    for ln in lines:
        if ln.lstrip().startswith("#"):
            judul = ln.lower()
            if "naskah" in judul and "voiceover" in judul:
                aktif = True
                continue
            if aktif:
                break
        if aktif:
            out.append(ln)
    return "\n".join(out).strip()


# ---------------------------------------------------------------- isi prompt
ATURAN_UMUM = """ATURAN:
- Cari fakta dan tren pakai pencarian web. Jangan mengarang angka, tanggal, nama, views, atau tren.
  Tiap klaim fakta diberi sumber (judul + URL) yang benar-benar kamu buka. Tidak ketemu sumber -> tulis "belum terverifikasi".
- Bahasa Indonesia sehari-hari. Channel: "Cetakinds" (ekonomi & teknologi di balik barang sehari-hari,
  percetakan, penjelasan "kok bisa"). Gaya visual: modern clean, putih + emas #E8C27A, font Inter."""

PROMPT_IDE = """Kamu Agen Ide channel YouTube berbahasa Indonesia "Cetakinds".
TEMA/ARAH: {tema}
FORMAT: {rasio} ({jenis}), durasi ±{durasi} detik
{arahan}
{aturan}

TUGAS: cari 5 ide video dari berita terbaru, pertanyaan "kenapa / kok bisa / apakah benar", momen kalender,
dan topik serupa yang sedang ramai di YouTube Indonesia. Saring: bisa dijelaskan dengan fakta bersumber,
punya momen "ternyata" (paradoks/twist), cocok dengan gaya Cetakinds.

KELUARAN: tabel 5 baris (judul kerja | hook 1 kalimat | sumber | kenapa sekarang), lalu tandai 1-2 ide terkuat
beserta alasannya."""

PROMPT_NICHE = """Kamu Agen Niche channel YouTube berbahasa Indonesia "Cetakinds".
IDE/TOPIK: {tema}
FORMAT: {rasio} ({jenis}), durasi ±{durasi} detik
{arahan}
{aturan}

TUGAS: cari 5-10 video pesaing (YouTube/Shorts/TikTok) tentang topik ini yang benar-benar kamu temukan.
Catat pola judul, sudut yang sudah jenuh, dan celah (sudut lokal Indonesia, perbandingan, pertanyaan yang belum dijawab).

KELUARAN: daftar video pesaing (judul, channel, link), ringkasan celah, target audiens, 1 kata kunci utama +
3-6 turunan, dan 2-3 sudut video yang disarankan (pilih satu yang terkuat)."""

PROMPT_NASKAH = """Kamu Agen Ide, Niche, dan Naskah channel YouTube berbahasa Indonesia "Cetakinds".
TOPIK: {tema}
FORMAT: {rasio} ({jenis})
DURASI TARGET: {durasi} detik
{arahan}
{aturan}
- Naskah voiceover: kalimat pendek, kata kunci utama terucap di 15 detik pertama, anggaran kata ±{kata} kata
  (durasi x 2,9). Akhiri dengan: "Pencet tombol ikuti buat tambah wawasan bareng Cetakinds."
- Bagian "Naskah Voiceover" hanya berisi kalimat yang dibaca (tanpa arahan, tanpa label).

Tulis jawaban PERSIS dengan penanda di bawah (jawaban ini akan saya tempel ke program):
===BRIEF-PRODUKSI===
# <Judul video>
## Format
<rasio, durasi, Shorts/YouTube>
## Validasi Niche & Target Audiens
<penonton, celah dibanding pesaing yang kamu temukan, kata kunci utama + turunan>
## Naskah Voiceover
<naskah bersih siap rekam>
## Shotlist
<tabel: detik mulai-selesai | kalimat VO | visual>
## Arahan Visual/VFX/SFX
<gaya visual, efek, transisi, titik SFX penting, mood musik>
## Sumber
<daftar bernomor: judul — URL>
===LAPORAN===
ide: <1 kalimat ide yang dipilih dan alasannya>
niche: <1 kalimat celah niche dan target audiens>
naskah: <1 kalimat: jumlah kata dan jumlah sumber>
===SELESAI==="""

PROMPT_CLAUDE_HULU = """Jalankan Studio Cetakinds tahap hulu (Kepala Divisi -> Ide -> Niche -> Naskah) mengikuti
.claude/skills/reditor-nethunter/references/tim-agen.md untuk:
TOPIK: {tema}
FORMAT: {rasio} ({jenis}), durasi ±{durasi} detik.
Riset bersumber (jangan mengarang data). Tulis naskah/brief-produksi.md dengan bagian: judul, Format,
Validasi Niche & Target Audiens, Naskah Voiceover (bersih, siap rekam ke VO/vo.mp3), Shotlist, Arahan Visual/VFX/SFX,
Sumber. Tulis juga naskah/claude-prompt.txt berisi prompt produksi Editor -> VFX -> SFX. Laporkan
reditor lapor ide/niche/naskah. Setelah naskah selesai BERHENTI dan tunggu saya merekam voiceover
(jangan storyboard, kode, SFX, atau render)."""

CLAUDE_PROMPT_DEFAULT = ("Produksi video Cetakinds dari naskah/brief-produksi.md ({rasio}, durasi {durasi}). "
    "Pakai skill reditor-nethunter dan tim agen Editor -> VFX -> SFX (references/tim-agen.md, references/sfx-spesialis.md). "
    "Cek peta graphify sebelum mengubah kode, pilih mesin terbaik (Editor FFmpeg, Shorts Beat, atau Remotion studio/), "
    "pakai VO di VO/, periksa ulang fakta di brief terhadap sumbernya, dan laporkan tiap agen dengan reditor lapor editor/vfx/sfx.")


def tanya_format() -> tuple[str, str, int]:
    r = input(emas("Format [1] Shorts 9:16  [2] YouTube 16:9  (Enter=1): ")).strip()
    rasio, jenis = ("16:9", "YouTube") if r == "2" else ("9:16", "Shorts")
    d = input(emas("Durasi detik (Enter=60): ")).strip()
    return rasio, jenis, (int(d) if d.isdigit() else 60)


def blok_arahan() -> str:
    a = arahan_kepala()
    return f"ARAHAN (mengikat):\n{a}" if a and not a.startswith("(belum") else ""


# ---------------------------------------------------------------- prompt Gemini (salin manual)
def buat_prompt_gemini(tema: str | None = None, fmt: tuple[str, str, int] | None = None) -> None:
    if tema is None:
        tema = input(emas("Topik/tema (Enter = ide umum Cetakinds): ")).strip()
    tema = tema or "bebas, sesuai gaya Cetakinds (ekonomi & teknologi di balik barang sehari-hari)"
    rasio, jenis, durasi = fmt or tanya_format()
    v = dict(tema=tema, rasio=rasio, jenis=jenis, durasi=durasi, kata=round(durasi * 2.9),
             arahan=blok_arahan(), aturan=ATURAN_UMUM)
    bagian = [
        ("1", "IDE", "cari 5 ide video, pilih 1-2 terkuat", PROMPT_IDE.format(**v)),
        ("2", "NICHE", "bedah pesaing & pilih sudut (isi ide terpilih dari prompt 1 bila perlu)", PROMPT_NICHE.format(**v)),
        ("3", "NASKAH + BRIEF", "jawabannya ditempel balik ke reditor dengan /tempel", PROMPT_NASKAH.format(**v)),
    ]
    garis = "=" * 56
    teks = [
        "PROMPT GEMINI — Studio Cetakinds",
        f"Topik: {tema} | {rasio} {jenis} | ±{durasi} detik",
        "Cara pakai: salin isi SATU prompt (teks di antara baris ▼ SALIN dan ▲ AKHIR, tanpa garisnya),",
        "tempel ke Gemini, tunggu jawabannya, lalu lanjut prompt berikutnya. Prompt 3 sudah cukup kalau topik sudah jelas.",
        "",
    ]
    for no, nama, ket, isi in bagian:
        teks += [garis, f"▼▼▼ SALIN PROMPT {no} · {nama} ▼▼▼  ({ket})", garis, isi.strip(), garis,
                 f"▲▲▲ AKHIR PROMPT {no} · {nama} ▲▲▲", garis, ""]
    isi_file = "\n".join(teks)

    os.makedirs(NASKAH_DIR, exist_ok=True)
    tujuan = [PROMPT_FILE]
    if DOWNLOAD_HP:
        tujuan.append(os.path.join(DOWNLOAD_HP, "reditor-prompt-gemini.txt"))
    tersimpan = []
    for t in tujuan:
        try:
            with open(t, "w", encoding="utf-8") as f:
                f.write(isi_file)
            tersimpan.append(t)
        except OSError:
            pass
    print()
    print(isi_file)
    ok("Tersimpan: naskah/prompt-gemini.txt (3 prompt dalam satu file, dipisah penanda SALIN/AKHIR)")
    if len(tersimpan) > 1:
        ok("Salinan untuk HP: Download/reditor-prompt-gemini.txt (buka di File Manager -> salin per prompt -> tempel di Gemini)")
    print("Jawaban prompt 3 ditempel balik dengan /tempel.")
    lapor("ide", f"Prompt Gemini dibuat: {tema[:60]}", "--menunggu", "Tempel jawaban Gemini (/tempel)", "--mendesak", "")


def tempel_jawaban() -> None:
    print()
    info("Tempel jawaban Gemini untuk PROMPT 3 · NASKAH + BRIEF. Akhiri dengan baris ===SELESAI=== atau Ctrl+D.")
    baris = []
    while True:
        try:
            ln = input()
        except EOFError:
            break
        if ln.strip() == "===SELESAI===":
            break
        baris.append(ln)
    teks = "\n".join(baris).strip()
    if not teks:
        peringatan("Tidak ada teks yang ditempel.")
        return
    brief = ambil_bagian(teks, "BRIEF-PRODUKSI") or teks
    lap = ambil_bagian(teks, "LAPORAN")
    os.makedirs(NASKAH_DIR, exist_ok=True)
    with open(BRIEF, "w", encoding="utf-8") as f:
        f.write(brief + "\n")
    rasio = "16:9" if "16:9" in brief else "9:16"
    with open(CPROMPT, "w", encoding="utf-8") as f:
        f.write(CLAUDE_PROMPT_DEFAULT.format(rasio=rasio, durasi="sesuai brief") + "\n")
    ok("Tersimpan: naskah/brief-produksi.md, naskah/claude-prompt.txt")
    ringkas = {}
    for ln in lap.splitlines():
        if ":" in ln:
            k, v = ln.split(":", 1)
            ringkas[k.strip().lower()] = v.strip()
    bersih = ("--menunggu", "", "--mendesak", "")
    lapor("ide", ringkas.get("ide") or "Ide dari Gemini ditempel ke brief", *bersih)
    lapor("niche", ringkas.get("niche") or "Validasi niche ada di brief", *bersih)
    lapor("naskah", ringkas.get("naskah") or "Naskah voiceover dari Gemini", "--menunggu", "", "--mendesak", "Rekam voiceover ke VO/vo.mp3")
    tampil_naskah_vo()
    checkpoint()


def tampil_naskah_vo() -> None:
    if not os.path.isfile(BRIEF):
        return
    with open(BRIEF, encoding="utf-8") as f:
        brief = f.read()
    print()
    info("=" * 60)
    info(" NASKAH VOICEOVER (siap rekam -> simpan sebagai VO/vo.mp3)")
    info("=" * 60)
    print(naskah_bersih(brief) or "(bagian 'Naskah Voiceover' tidak ditemukan; tekan b untuk baca brief)")
    info("=" * 60)


# ---------------------------------------------------------------- pra-produksi: pilih Claude atau prompt Gemini
def pra_produksi(topik: str | None = None) -> None:
    if not topik:
        topik = input(emas("Topik video: ")).strip()
        if not topik:
            return
    fmt = tanya_format()
    m = input(emas("Dikerjakan oleh [1] Claude (riset + naskah)  [2] buat prompt Gemini saja  (Enter=1): ")).strip()
    if m == "2":
        buat_prompt_gemini(topik, fmt)
        if input(emas("Sudah dapat jawaban Gemini dan mau tempel sekarang? [y/N] ")).strip().lower() == "y":
            tempel_jawaban()
        return
    if not shutil.which("claude"):
        galat("Claude Code belum terpasang (npm install -g @anthropic-ai/claude-code).")
        return
    rasio, jenis, durasi = fmt
    pastikan_webui(diam=True)
    lapor("ide", f"Claude mulai riset: {topik[:60]}", "--menunggu", "", "--mendesak", "")
    info("Membuka Claude Code untuk Ide -> Niche -> Naskah. Claude berhenti setelah naskah; ketik /exit untuk kembali.")
    try:
        subprocess.run(["claude", PROMPT_CLAUDE_HULU.format(tema=topik, rasio=rasio, jenis=jenis, durasi=durasi)], cwd=ROOT)
    except KeyboardInterrupt:
        pass
    if os.path.isfile(BRIEF):
        if not os.path.isfile(CPROMPT):
            with open(CPROMPT, "w", encoding="utf-8") as f:
                f.write(CLAUDE_PROMPT_DEFAULT.format(rasio=rasio, durasi=f"±{durasi} dtk") + "\n")
        tampil_naskah_vo()
        checkpoint()
    else:
        peringatan("naskah/brief-produksi.md belum ada. Lanjutkan dengan /baru atau minta Claude menulisnya.")


# ---------------------------------------------------------------- checkpoint & produksi (Claude)
def tampil_aset() -> dict:
    n = {f: hitung(f) for f in FOLDER_ASET}
    print("  " + "   ".join(f"{f}/ {warna('32' if n[f] else '90', str(n[f]))}" for f in FOLDER_ASET))
    return n


def checkpoint() -> None:
    print()
    info("Checkpoint aset — rekam VO dulu, taruh footage/musik bila ada.")
    while True:
        n = tampil_aset()
        k = input(emas("[Enter] lanjut ke Claude   r refresh   b baca brief   m menu > ")).strip().lower()
        if k == "r":
            continue
        if k == "b":
            baca_brief()
            continue
        if k == "m":
            return
        if k == "":
            if n["VO"] == 0 and input(emas("VO/ masih kosong. Tetap lanjut ke Claude? [y/N] ")).strip().lower() != "y":
                continue
            produksi()
            return


def baca_brief() -> None:
    if not os.path.isfile(BRIEF):
        peringatan("Belum ada naskah/brief-produksi.md — jalankan /baru")
        return
    pager = shutil.which("less")
    if pager and TTY:
        subprocess.run([pager, "-R", BRIEF])
    else:
        with open(BRIEF, encoding="utf-8") as f:
            print(f.read())


def produksi() -> None:
    if not shutil.which("claude"):
        galat("Claude Code belum terpasang (npm install -g @anthropic-ai/claude-code).")
        return
    if not os.path.isfile(CPROMPT):
        peringatan("Belum ada naskah/claude-prompt.txt — jalankan /baru dulu")
        return
    with open(CPROMPT, encoding="utf-8") as f:
        prompt = f.read().strip()
    pastikan_webui(diam=True)
    info("Membuka Claude Code (interaktif penuh). Ketik /exit di Claude untuk kembali ke reditor multi.")
    try:
        subprocess.run(["claude", prompt], cwd=ROOT)
    except KeyboardInterrupt:
        pass
    print()
    ok("Kembali ke reditor multi.")


# ---------------------------------------------------------------- menu
def status_cmd() -> None:
    (ok if shutil.which("claude") else peringatan)(f"Claude Code: {'ada' if shutil.which('claude') else 'belum terpasang'}")
    (ok if port_hidup(PORT) else peringatan)(f"WebUI      : {'aktif' if port_hidup(PORT) else 'mati'} (port {PORT})")
    print(f"Brief      : {'ada' if os.path.isfile(BRIEF) else 'belum ada'}   Prompt Claude: {'ada' if os.path.isfile(CPROMPT) else 'belum ada'}"
          f"   Prompt Gemini: {'ada' if os.path.isfile(PROMPT_FILE) else 'belum ada'}")
    tampil_aset()
    subprocess.run([sys.executable, os.path.join(ROOT, "editor", "lapor.py"), "--lihat"], cwd=ROOT)


def graph_cmd() -> None:
    if not shutil.which("graphify"):
        peringatan("graphify belum ada: pip install --break-system-packages graphifyy")
        return
    subprocess.run(["graphify", "update", ROOT], cwd=ROOT)


BANTUAN = "Perintah: <topik> | /baru | /prompt | /tempel | /produksi | /status | /graph | /webui | /keluar"


def main() -> int:
    os.chdir(ROOT)
    print(emas("reditor multi") + " — Claude Code (semua agen) + prompt Gemini siap salin")
    pastikan_webui()
    if not shutil.which("claude"):
        peringatan("Claude Code belum terpasang: npm install -g @anthropic-ai/claude-code")
    print(BANTUAN)
    while True:
        try:
            cmd = input(emas("\nreditor> ")).strip()
        except (EOFError, KeyboardInterrupt):
            print()
            return 0
        if not cmd:
            continue
        low = cmd.lower()
        if low in ("/keluar", "/exit", "/quit", "q"):
            return 0
        elif low == "/baru":
            pra_produksi()
        elif low == "/prompt":
            buat_prompt_gemini()
        elif low == "/tempel":
            tempel_jawaban()
        elif low == "/produksi":
            produksi()
        elif low == "/status":
            status_cmd()
        elif low == "/graph":
            graph_cmd()
        elif low == "/webui":
            pastikan_webui()
        elif low in ("/help", "/bantuan", "?"):
            print(BANTUAN)
        elif cmd.startswith("/"):
            peringatan(f"Perintah tidak dikenal. {BANTUAN}")
        else:
            pra_produksi(cmd)


if __name__ == "__main__":
    sys.exit(main())
