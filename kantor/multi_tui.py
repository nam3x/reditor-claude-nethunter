#!/usr/bin/env python3
"""reditor multi — terminal satu layar untuk channel Cetakinds (Python stdlib, ringan untuk NetHunter arm64).

Semua agen (Kepala Divisi, Ide, Niche, Naskah, Editor, VFX, SFX) dikerjakan Hermes Agent (lewat 9Router).

Perintah di menu:
  <topik>      pra-produksi topik itu: Hermes riset ide/niche + menulis naskah, lalu berhenti menunggu VO
  /baru        sama, tanya topik dulu
  /produksi    buka Hermes dengan naskah/prompt-produksi.txt (Editor -> VFX -> SFX)
  /status      jumlah aset + laporan agen
  /graph       perbarui peta kode graphify
  /keluar      keluar
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hermes  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REDITOR = os.path.join(ROOT, "bin", "reditor")
NASKAH_DIR = os.path.join(ROOT, "naskah")
BRIEF = os.path.join(NASKAH_DIR, "brief-produksi.md")
CPROMPT = os.path.join(NASKAH_DIR, "prompt-produksi.txt")
FOLDER_ASET = ["VO", "raw-footage", "Musik", "VFX"]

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


def hitung(folder: str) -> int:
    n = 0
    for _d, _s, files in os.walk(os.path.join(ROOT, folder)):
        n += sum(1 for f in files if not f.startswith(".") and f != "README.md")
    return n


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


# ---------------------------------------------------------------- prompt Hermes
PROMPT_HULU = """Jalankan Studio Cetakinds tahap hulu (Kepala Divisi -> Ide -> Niche -> Naskah) mengikuti
.agents/skills/reditor-nethunter/references/tim-agen.md untuk:
TOPIK: {tema}
FORMAT: {rasio} ({jenis}), durasi ±{durasi} detik.
Riset bersumber (jangan mengarang data). Tulis naskah/brief-produksi.md dengan bagian: judul, Format,
Validasi Niche & Target Audiens, Naskah Voiceover (bersih, siap rekam ke VO/vo.mp3), Shotlist, Arahan Visual/VFX/SFX,
Sumber. Tulis juga naskah/prompt-produksi.txt berisi prompt produksi Editor -> VFX -> SFX. Laporkan
reditor lapor ide/niche/naskah. Setelah naskah selesai BERHENTI dan tunggu saya merekam voiceover
(jangan storyboard, kode, SFX, atau render)."""

PROMPT_PRODUKSI_DEFAULT = ("Produksi video Cetakinds dari naskah/brief-produksi.md ({rasio}, durasi {durasi}). "
    "Ikuti docs/alur-produksi.md (manifest studio/projects/<slug>/ -> reditor produksi <slug>). "
    "Pakai skill reditor-nethunter dan tim agen Editor -> VFX -> SFX (references/tim-agen.md, references/sfx-spesialis.md). "
    "Cek peta graphify sebelum mengubah kode, pilih mesin terbaik (Editor FFmpeg, Shorts Beat, atau Remotion studio/), "
    "pakai VO di VO/, periksa ulang fakta di brief terhadap sumbernya, dan laporkan tiap agen dengan reditor lapor editor/vfx/sfx.")


def tanya_format() -> tuple[str, str, int]:
    r = input(emas("Format [1] Shorts 9:16  [2] YouTube 16:9  (Enter=1): ")).strip()
    rasio, jenis = ("16:9", "YouTube") if r == "2" else ("9:16", "Shorts")
    d = input(emas("Durasi detik (Enter=60): ")).strip()
    return rasio, jenis, (int(d) if d.isdigit() else 60)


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


# ---------------------------------------------------------------- pra-produksi (Hermes)
def pra_produksi(topik: str | None = None) -> None:
    if not topik:
        topik = input(emas("Topik video: ")).strip()
        if not topik:
            return
    fmt = tanya_format()
    if not hermes.bin_hermes():
        galat("Hermes Agent belum terpasang (curl -fsSL https://hermes-agent.nousresearch.com/install.sh | bash).")
        return
    rasio, jenis, durasi = fmt
    lapor("ide", f"Hermes mulai riset: {topik[:60]}", "--menunggu", "", "--mendesak", "")
    info("Membuka Hermes untuk Ide -> Niche -> Naskah. Hermes berhenti setelah naskah; ketik /exit untuk kembali.")
    try:
        hermes.interaktif(PROMPT_HULU.format(tema=topik, rasio=rasio, jenis=jenis, durasi=durasi), skill=hermes.SKILL_UTAMA)
    except KeyboardInterrupt:
        pass
    if os.path.isfile(BRIEF):
        if not os.path.isfile(CPROMPT):
            with open(CPROMPT, "w", encoding="utf-8") as f:
                f.write(PROMPT_PRODUKSI_DEFAULT.format(rasio=rasio, durasi=f"±{durasi} dtk") + "\n")
        tampil_naskah_vo()
        checkpoint()
    else:
        peringatan("naskah/brief-produksi.md belum ada. Lanjutkan dengan /baru atau minta Hermes menulisnya.")


# ---------------------------------------------------------------- checkpoint & produksi (Hermes)
def tampil_aset() -> dict:
    n = {f: hitung(f) for f in FOLDER_ASET}
    print("  " + "   ".join(f"{f}/ {warna('32' if n[f] else '90', str(n[f]))}" for f in FOLDER_ASET))
    return n


def checkpoint() -> None:
    print()
    info("Checkpoint aset — rekam VO dulu, taruh footage/musik bila ada.")
    while True:
        n = tampil_aset()
        k = input(emas("[Enter] lanjut ke Hermes   r refresh   b baca brief   m menu > ")).strip().lower()
        if k == "r":
            continue
        if k == "b":
            baca_brief()
            continue
        if k == "m":
            return
        if k == "":
            if n["VO"] == 0 and input(emas("VO/ masih kosong. Tetap lanjut ke Hermes? [y/N] ")).strip().lower() != "y":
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
    if not hermes.bin_hermes():
        galat("Hermes Agent belum terpasang (curl -fsSL https://hermes-agent.nousresearch.com/install.sh | bash).")
        return
    if not os.path.isfile(CPROMPT):
        peringatan("Belum ada naskah/prompt-produksi.txt — jalankan /baru dulu")
        return
    with open(CPROMPT, encoding="utf-8") as f:
        prompt = f.read().strip()
    info("Membuka Hermes (interaktif penuh). Ketik /exit di Hermes untuk kembali ke reditor multi.")
    try:
        hermes.interaktif(prompt, skill=hermes.SKILL_UTAMA)
    except KeyboardInterrupt:
        pass
    print()
    ok("Kembali ke reditor multi.")


# ---------------------------------------------------------------- menu
def status_cmd() -> None:
    (ok if hermes.bin_hermes() else peringatan)(f"Hermes     : {'ada' if hermes.bin_hermes() else 'belum terpasang'}")
    print(f"Brief      : {'ada' if os.path.isfile(BRIEF) else 'belum ada'}   Prompt produksi: {'ada' if os.path.isfile(CPROMPT) else 'belum ada'}")
    tampil_aset()
    subprocess.run([sys.executable, os.path.join(ROOT, "editor", "lapor.py"), "--lihat"], cwd=ROOT)


def graph_cmd() -> None:
    if not shutil.which("graphify"):
        peringatan("graphify belum ada: pip install --break-system-packages graphifyy")
        return
    subprocess.run(["graphify", "update", ROOT], cwd=ROOT)


BANTUAN = "Perintah: <topik> | /baru | /produksi | /status | /graph | /keluar"


def main() -> int:
    os.chdir(ROOT)
    print(emas("reditor multi") + " — Hermes Agent mengerjakan semua agen")
    if not hermes.bin_hermes():
        peringatan("Hermes Agent belum terpasang: curl -fsSL https://hermes-agent.nousresearch.com/install.sh | bash")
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
        elif low == "/produksi":
            produksi()
        elif low == "/status":
            status_cmd()
        elif low == "/graph":
            graph_cmd()
        elif low in ("/help", "/bantuan", "?"):
            print(BANTUAN)
        elif cmd.startswith("/"):
            peringatan(f"Perintah tidak dikenal. {BANTUAN}")
        else:
            pra_produksi(cmd)


if __name__ == "__main__":
    sys.exit(main())
