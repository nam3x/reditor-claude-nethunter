#!/usr/bin/env python3
"""reditor multi — terminal multi-agent satu layar (Python stdlib, ringan untuk NetHunter arm64).

Hulu  (Ide -> Niche -> Naskah + generator prompt): Gemini CLI, login akun Google (OAuth), TANPA API key.
Hilir (Editor -> VFX -> SFX): Claude Code interaktif penuh di terminal yang sama.

Perintah di menu:
  <topik>      langsung tulis topik untuk pra-produksi Gemini
  /baru        pra-produksi baru (tanya topik, format, durasi)
  /login       login akun Google untuk Gemini CLI (Login with Google)
  /produksi    lempar naskah/claude-prompt.txt ke Claude Code
  /status      jumlah aset + laporan agen
  /graph       perbarui peta kode graphify
  /webui       nyalakan/cek WebUI Process Monitor (port 5173)
  /keluar      keluar

Gemini SELALU dijalankan dengan GEMINI_API_KEY dan GOOGLE_API_KEY dihapus dari environment, sehingga
memakai sesi Login with Google yang tersimpan di ~/.gemini/.
"""
from __future__ import annotations

import json
import os
import shutil
import socket
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REDITOR = os.path.join(ROOT, "bin", "reditor")
NASKAH_DIR = os.path.join(ROOT, "naskah")
BRIEF = os.path.join(NASKAH_DIR, "brief-produksi.md")
CPROMPT = os.path.join(NASKAH_DIR, "claude-prompt.txt")
OUT_DIR = os.path.join(ROOT, "out")
PORT = int(os.environ.get("REDITOR_WEBUI_PORT", "5173"))
GEMINI_DIR = os.path.expanduser("~/.gemini")
GEMINI_TIMEOUT = int(os.environ.get("REDITOR_GEMINI_TIMEOUT", "900"))
FOLDER_ASET = ["VO", "raw-footage", "Musik", "VFX"]

TTY = sys.stdout.isatty()
def warna(kode: str, s: str) -> str:
    return f"\033[{kode}m{s}\033[0m" if TTY else s
ok = lambda s: print(warna("32", s))
info = lambda s: print(warna("36", s))
peringatan = lambda s: print(warna("33", s))
galat = lambda s: print(warna("31", s), file=sys.stderr)
emas = lambda s: warna("38;5;179", s)


# ---------------------------------------------------------------- Gemini (OAuth, tanpa API key)
def env_gemini() -> dict:
    env = dict(os.environ)
    env.pop("GEMINI_API_KEY", None)
    env.pop("GOOGLE_API_KEY", None)
    return env


def status_gemini() -> tuple[bool, str]:
    """(siap, keterangan). Siap = binary gemini ada + kredensial OAuth tersimpan."""
    if not shutil.which("gemini"):
        return False, "binary 'gemini' belum ada (npm install -g @google/gemini-cli, atau: reditor setup)"
    creds = os.path.join(GEMINI_DIR, "oauth_creds.json")
    try:
        with open(creds, encoding="utf-8") as f:
            data = json.load(f)
    except FileNotFoundError:
        return False, "belum login Google (tidak ada ~/.gemini/oauth_creds.json) -> /login"
    except (OSError, ValueError):
        return False, "~/.gemini/oauth_creds.json rusak -> /login ulang"
    if not (data.get("refresh_token") or data.get("access_token")):
        return False, "kredensial OAuth kosong -> /login ulang"
    akun = ""
    try:
        with open(os.path.join(GEMINI_DIR, "google_accounts.json"), encoding="utf-8") as f:
            akun = json.load(f).get("active") or ""
    except (OSError, ValueError):
        pass
    return True, f"login Google aktif{(' (' + akun + ')') if akun else ''}"


def pastikan_setelan_oauth() -> None:
    """Mode headless (`gemini -p`) hanya memakai OAuth bila tipe auth tersimpan = oauth-personal,
    dan bisa macet menunggu konfirmasi 'trust folder'. Setel keduanya tanpa menyentuh setelan lain."""
    os.makedirs(GEMINI_DIR, exist_ok=True)
    sp = os.path.join(GEMINI_DIR, "settings.json")
    try:
        with open(sp, encoding="utf-8") as f:
            s = json.load(f)
    except (OSError, ValueError):
        s = {}
    berubah = False
    sec = s.setdefault("security", {})
    auth = sec.setdefault("auth", {})
    if auth.get("selectedType") != "oauth-personal":
        auth["selectedType"] = "oauth-personal"
        berubah = True
    if s.get("selectedAuthType") not in (None, "oauth-personal"):  # format setelan lama
        s["selectedAuthType"] = "oauth-personal"
        berubah = True
    if berubah:
        with open(sp, "w", encoding="utf-8") as f:
            json.dump(s, f, indent=2)
    tp = os.path.join(GEMINI_DIR, "trustedFolders.json")
    try:
        with open(tp, encoding="utf-8") as f:
            t = json.load(f)
    except (OSError, ValueError):
        t = {}
    if t.get(ROOT) != "TRUST_FOLDER":
        t[ROOT] = "TRUST_FOLDER"
        with open(tp, "w", encoding="utf-8") as f:
            json.dump(t, f, indent=2)


def login_gemini() -> bool:
    if not shutil.which("gemini"):
        galat("binary 'gemini' belum ada. Pasang: npm install -g @google/gemini-cli  (atau jalankan: reditor setup)")
        return False
    print()
    info("== Login with Google untuk Gemini CLI (tanpa API key) ==")
    print("Di layar Gemini pilih  'Login with Google'.")
    print("  1) Mode browser  : Chrome HP terbuka / buka link yang muncul. Callback ke http://localhost:<port>")
    print("                     tetap sampai ke Kali karena chroot NetHunter berbagi jaringan dengan Android.")
    print("  2) Mode kode     : bila callback gagal, Gemini menampilkan link; buka di Chrome HP, izinkan,")
    print("                     lalu tempel kode otorisasi ke terminal ini (NO_BROWSER=true).")
    print("Setelah login berhasil, ketik /quit di Gemini untuk kembali ke reditor multi.")
    pilih = input(emas("Pakai mode kode (NO_BROWSER)? [y/N] ")).strip().lower()
    env = env_gemini()
    if pilih == "y":
        env["NO_BROWSER"] = "true"
    pastikan_setelan_oauth()
    try:
        subprocess.run(["gemini"], cwd=ROOT, env=env)
    except KeyboardInterrupt:
        pass
    siap, ket = status_gemini()
    (ok if siap else peringatan)(f"Gemini: {ket}")
    if siap:
        pastikan_setelan_oauth()
    return siap


def jalankan_gemini(prompt: str, log_path: str) -> str | None:
    pastikan_setelan_oauth()
    env = env_gemini()
    info(f"Gemini bekerja (Ide -> Niche -> Naskah). Maks {GEMINI_TIMEOUT // 60} menit. Log: {os.path.relpath(log_path, ROOT)}")
    t0 = time.time()
    try:
        r = subprocess.run(
            ["gemini", "-p", prompt], cwd=ROOT, env=env,
            capture_output=True, text=True, timeout=GEMINI_TIMEOUT, stdin=subprocess.DEVNULL,
        )
    except subprocess.TimeoutExpired:
        galat("Gemini melewati batas waktu. Coba lagi, atau naikkan REDITOR_GEMINI_TIMEOUT.")
        return None
    except KeyboardInterrupt:
        peringatan("Dibatalkan.")
        return None
    with open(log_path, "w", encoding="utf-8") as f:
        f.write(f"# gemini -p  ({time.time() - t0:.0f} dtk, exit {r.returncode})\n## STDERR\n{r.stderr}\n## STDOUT\n{r.stdout}\n")
    if r.returncode != 0:
        galat(f"Gemini gagal (exit {r.returncode}). Cuplikan:")
        print((r.stderr or r.stdout).strip()[-1200:])
        low = (r.stderr + r.stdout).lower()
        if any(k in low for k in ("auth", "login", "credential", "unauthenticated", "401", "403")):
            peringatan("Sepertinya sesi login Google habis/tidak valid -> jalankan /login")
        return None
    return r.stdout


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


# ---------------------------------------------------------------- pra-produksi (Gemini)
PROMPT_GEMINI = """Kamu adalah Agen Ide, Agen Niche, dan Agen Naskah di Studio Cetakinds, tim yang mengurus
channel YouTube berbahasa Indonesia "Cetakinds" (gaya: ekonomi & teknologi di balik barang sehari-hari,
percetakan, penjelasan "kok bisa"). Tugasmu pra-produksi untuk topik berikut.

TOPIK: {topik}
FORMAT: {rasio} ({jenis})
DURASI TARGET: {durasi} detik
ARAHAN KEPALA DIVISI (mengikat):
{arahan}

ATURAN:
- Cari fakta dan tren pakai pencarian web. Jangan mengarang angka, tanggal, nama, atau tren. Tiap klaim fakta
  diberi sumber (judul + URL) yang benar-benar kamu buka. Kalau tidak menemukan sumber, tulis "belum terverifikasi".
- Naskah voiceover: kalimat pendek, bahasa sehari-hari, kata kunci utama terucap di 15 detik pertama,
  anggaran kata = durasi x 2,9. Akhiri dengan: "Pencet tombol ikuti buat tambah wawasan bareng Cetakinds."
- Naskah voiceover bersih hanya berisi kalimat yang dibaca (tanpa arahan, tanpa label).
- JANGAN membuat atau mengubah file apa pun. Cukup keluarkan teks dengan format persis di bawah.

FORMAT KELUARAN (wajib, pakai penanda persis):
===BRIEF-PRODUKSI===
# <Judul video>
## Format
<rasio, durasi, jenis (Shorts/YouTube)>
## Validasi Niche & Target Audiens
<siapa penonton, celah dibanding video pesaing yang kamu temukan, 1 kata kunci utama + 3-6 turunan>
## Naskah Voiceover
<naskah bersih siap rekam ke VO/vo.mp3>
## Shotlist
<tabel: detik mulai-selesai | kalimat VO | visual>
## Arahan Visual/VFX/SFX
<gaya visual (modern clean, putih + emas #E8C27A, font Inter), efek, transisi, titik SFX penting, mood musik>
## Sumber
<daftar bernomor: judul — URL>
===CLAUDE-PROMPT===
<prompt produksi lengkap untuk Claude Code berbahasa Indonesia: minta Claude membaca naskah/brief-produksi.md,
memakai skill reditor-nethunter, tim agen (Editor -> VFX -> SFX, references/tim-agen.md dan
references/sfx-spesialis.md), memakai graphify (reditor graph / graphify explain) sebelum mengubah kode,
memilih mesin terbaik (Editor FFmpeg, Shorts Beat, atau Remotion studio/), memakai VO di VO/, dan melapor dengan
reditor lapor editor/vfx/sfx. Sertakan ringkasan judul, format, durasi, shotlist singkat, dan arahan visual.>
===LAPORAN===
ide: <1 kalimat: ide yang dipilih dan kenapa>
niche: <1 kalimat: celah niche dan target audiens>
naskah: <1 kalimat: naskah selesai, jumlah kata, jumlah sumber>
===SELESAI===
"""


def pra_produksi(topik: str | None = None) -> None:
    siap, ket = status_gemini()
    if not siap:
        peringatan(f"Gemini belum siap: {ket}")
        if shutil.which("gemini") and input(emas("Login Google sekarang? [Y/n] ")).strip().lower() != "n":
            if not login_gemini():
                return
        else:
            return
    if not topik:
        topik = input(emas("Topik video: ")).strip()
        if not topik:
            return
    r = input(emas("Format [1] Shorts 9:16  [2] YouTube 16:9  (Enter=1): ")).strip()
    rasio, jenis = ("16:9", "YouTube") if r == "2" else ("9:16", "Shorts")
    d = input(emas("Durasi detik (Enter=60): ")).strip()
    durasi = int(d) if d.isdigit() else 60
    arahan = arahan_kepala() or "(belum ada arahan; ikuti aturan di atas)"

    os.makedirs(NASKAH_DIR, exist_ok=True)
    os.makedirs(OUT_DIR, exist_ok=True)
    lapor("ide", f"Gemini sedang riset ide: {topik}", "--menunggu", "", "--mendesak", "")
    hasil = jalankan_gemini(
        PROMPT_GEMINI.format(topik=topik, rasio=rasio, jenis=jenis, durasi=durasi, arahan=arahan),
        os.path.join(OUT_DIR, "gemini.log"),
    )
    if not hasil:
        lapor("ide", f"Pra-produksi gagal untuk: {topik}", "--mendesak", "Cek out/gemini.log lalu ulangi /baru")
        return
    brief = ambil_bagian(hasil, "BRIEF-PRODUKSI")
    cprompt = ambil_bagian(hasil, "CLAUDE-PROMPT")
    lap = ambil_bagian(hasil, "LAPORAN")
    if not brief:
        galat("Keluaran Gemini tidak memuat penanda ===BRIEF-PRODUKSI===. Teks mentah disimpan di out/gemini.log.")
        return
    if not cprompt:
        cprompt = (f"Produksi video Cetakinds dari naskah/brief-produksi.md (format {rasio}, ±{durasi} dtk). "
                   "Pakai skill reditor-nethunter dan tim agen Editor -> VFX -> SFX (references/tim-agen.md, "
                   "references/sfx-spesialis.md). Jalankan graphify sebelum mengubah kode, pilih mesin terbaik, "
                   "pakai VO di VO/, dan laporkan tiap agen dengan reditor lapor editor/vfx/sfx.")
    with open(BRIEF, "w", encoding="utf-8") as f:
        f.write(brief + "\n")
    with open(CPROMPT, "w", encoding="utf-8") as f:
        f.write(cprompt + "\n")
    ok(f"Tersimpan: naskah/brief-produksi.md, naskah/claude-prompt.txt")

    ringkas = {}
    for ln in lap.splitlines():
        if ":" in ln:
            k, v = ln.split(":", 1)
            ringkas[k.strip().lower()] = v.strip()
    bersih = ("--menunggu", "", "--mendesak", "")  # hapus butir lama
    lapor("ide", ringkas.get("ide") or f"Ide dipilih: {topik}", *bersih)
    lapor("niche", ringkas.get("niche") or "Validasi niche ada di brief", *bersih)
    lapor("naskah", ringkas.get("naskah") or "Naskah voiceover selesai", "--menunggu", "", "--mendesak", "Rekam voiceover ke VO/vo.mp3")
    for agen in ("editor", "vfx", "sfx"):
        lapor(agen, "Menunggu VO lalu produksi Claude Code", "--menunggu", "", "--mendesak", "")

    print()
    info("=" * 60)
    info(" NASKAH VOICEOVER (siap rekam -> simpan sebagai VO/vo.mp3)")
    info("=" * 60)
    print(naskah_bersih(brief) or "(bagian 'Naskah Voiceover' tidak ditemukan; tekan b untuk baca brief)")
    info("=" * 60)
    checkpoint()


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
    with open(BRIEF, encoding="utf-8") as f:
        isi = f.read()
    pager = shutil.which("less")
    if pager and TTY:
        subprocess.run([pager, "-R", BRIEF])
    else:
        print(isi)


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
    siap, ket = status_gemini()
    (ok if siap else peringatan)(f"Gemini     : {ket}")
    (ok if shutil.which("claude") else peringatan)(f"Claude Code: {'ada' if shutil.which('claude') else 'belum terpasang'}")
    (ok if port_hidup(PORT) else peringatan)(f"WebUI      : {'aktif' if port_hidup(PORT) else 'mati'} (port {PORT})")
    print(f"Brief      : {'ada' if os.path.isfile(BRIEF) else 'belum ada'}   Prompt Claude: {'ada' if os.path.isfile(CPROMPT) else 'belum ada'}")
    tampil_aset()
    subprocess.run([sys.executable, os.path.join(ROOT, "editor", "lapor.py"), "--lihat"], cwd=ROOT)


def graph_cmd() -> None:
    if not shutil.which("graphify"):
        peringatan("graphify belum ada: pip install --break-system-packages graphifyy")
        return
    subprocess.run(["graphify", "update", ROOT], cwd=ROOT)


BANTUAN = """Perintah: <topik> | /baru | /login | /produksi | /status | /graph | /webui | /keluar"""


def main() -> int:
    os.chdir(ROOT)
    print(emas("reditor multi") + " — Gemini (Ide→Niche→Naskah) + Claude Code (Editor→VFX→SFX)")
    pastikan_webui()
    siap, ket = status_gemini()
    (ok if siap else peringatan)(f"Gemini: {ket}")
    if not siap and shutil.which("gemini") and TTY:
        if input(emas("Login Google untuk Gemini sekarang? [Y/n] ")).strip().lower() != "n":
            login_gemini()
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
        elif low == "/login":
            login_gemini()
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
