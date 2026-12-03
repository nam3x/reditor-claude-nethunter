#!/usr/bin/env python3
"""
operator_groq.py — Groq sebagai OPERATOR TERBATAS reditor (perintah kecil), Claude tetap untuk pekerjaan berpikir.

  reditor op "render ulang stick hp128"        sekali jalan
  reditor op                                   mode interaktif
  /op <permintaan>                             di dalam `reditor duet`

Groq hanya bisa memakai alat di bawah (function calling Groq), tidak ada shell bebas:
  jalankan_reditor   subperintah `reditor` dari DAFTAR PUTIH (argumen divalidasi), tanpa shell
  lihat_file         baca file teks di folder yang diizinkan (maks 20 KB)
  daftar_folder      lihat isi folder yang diizinkan
  ubah_manifest      ganti NILAI kunci yang SUDAH ADA di studio/projects/<slug>/manifest.json (cadangan .bak otomatis)
  log_job            ekor log job latar milik operator

Aksi yang mengubah sesuatu (render, build, ubah manifest, bersih) selalu minta konfirmasi [y/N] dulu.
Render panjang jalan di latar (nohup) dengan log di .reditor-work/op/. Menulis kode/naskah/adegan baru = tugas Claude.
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import groq_cadangan as gc  # noqa: E402
import groq_riset as gr  # noqa: E402
import pemakaian as pm  # noqa: E402

c = gc._c
ROOT = gc.ROOT
REDITOR = os.path.join(ROOT, "bin", "reditor")
OP_DIR = os.path.join(ROOT, ".reditor-work", "op")
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,60}$")
MAKS_LANGKAH = 8

# subperintah -> {sub: (aturan argumen, ubah?, latar?)}; aturan: daftar token "slug" | "vN" | "frame" | "gaya" | flag literal
# None sebagai sub = perintah tanpa sub.
PUTIH = {
    "doctor":   {None: ([], False, False)},
    "help":     {None: ([], False, False)},
    "produksi": {None: (["slug", "--paksa?", "--galeri?", "--sampai=kata|render|mix?"], True, True)},
    "stick":    {"build": (["slug"], True, False), "still": (["slug", "frame*"], True, False),
                 "thumb": (["slug"], True, False), "render": (["slug", "vN?"], True, True)},
    "gaya":     {"list": ([], False, False), "rekomendasi": (["slug"], False, False),
                 "coba": (["gaya", "--draf?"], True, True), "bench": (["gaya*"], True, True)},
    "fx":       {"list": ([], False, False)},
    "lapor":    {"--lihat": ([], False, False), "--lihat-arahan": ([], False, False)},
    "kantor":   {"status": ([], False, False)},
    "riset":    {"daftar": ([], False, False)},
    "channel":  {"laporan": ([], False, False)},
    "export":   {None: ([], True, False)},
    "clean":    {None: ([], True, False)},
}
BACA_BOLEH = ("studio/projects/", "naskah/", "out/", "kantor/laporan.json", "kantor/yt-channel-brief.md",
              "kantor/pelajaran-duet.md", "docs/", "referensi/", ".claude/skills/reditor-nethunter/references/",
              ".reditor-work/op/", "studio/manifest.json", "README.md", "cadangan/README.md")
BACA_TOLAK = (".env", "keys", "token", ".git/", "credentials")

SISTEM = """Kamu OPERATOR reditor (editor video di terminal Kali NetHunter) untuk channel Cetakinds. Kamu menjalankan
perintah KECIL yang jelas lewat alat yang tersedia, bukan menulis kode, naskah, atau adegan baru.
Aturan:
- Hanya pakai alat yang ada. Jangan mengarang perintah, slug, file, atau hasil. Tidak yakin slug-nya? daftar_folder("studio/projects").
- Sebelum render/produksi, cek dulu proyeknya ada (daftar_folder/lihat_file). Render panjang berjalan di latar: laporkan file log-nya.
- Alat yang mengubah sesuatu akan dimintakan konfirmasi ke pengguna; kalau ditolak, berhenti dan laporkan.
- Permintaan yang butuh berpikir/kreatif (menulis naskah, kode Remotion baru, adegan baru, memperbaiki bug, verifikasi fakta)
  BUKAN tugasmu: jawab singkat "Ini tugas Claude: /claude <saran perintah>".
- Aturan keras reditor tetap: jangan timpa VO asli, tanpa watermark, QC harus lulus sebelum dianggap selesai.
- Jawab akhir maksimal 6 baris, Bahasa Indonesia: apa yang dijalankan, hasilnya, langkah berikutnya.
"""

ALAT = [
    {"type": "function", "function": {
        "name": "jalankan_reditor",
        "description": "Jalankan subperintah reditor dari daftar putih. Contoh args: ['stick','still','hp128'], "
                       "['produksi','hp128','--paksa'], ['lapor','--lihat'], ['doctor']. Daftar putih: " +
                       "; ".join(f"{k} {' '.join(s or '' for s in v)}".strip() for k, v in PUTIH.items()),
        "parameters": {"type": "object", "properties": {"args": {"type": "array", "items": {"type": "string"}}},
                       "required": ["args"]}}},
    {"type": "function", "function": {
        "name": "lihat_file", "description": "Baca file teks (maks 20 KB) di folder yang diizinkan: " + ", ".join(BACA_BOLEH),
        "parameters": {"type": "object", "properties": {"path": {"type": "string"}}, "required": ["path"]}}},
    {"type": "function", "function": {
        "name": "daftar_folder", "description": "Daftar isi folder yang diizinkan (mis. studio/projects, out, naskah/riset).",
        "parameters": {"type": "object", "properties": {"path": {"type": "string"}}, "required": ["path"]}}},
    {"type": "function", "function": {
        "name": "ubah_manifest",
        "description": "Ganti nilai kunci yang SUDAH ADA di studio/projects/<slug>/manifest.json. kunci memakai titik/indeks, "
                       "mis. 'musicVolume' atau 'style.caption' atau 'scenes.2.text'. nilai = JSON (angka, string, bool).",
        "parameters": {"type": "object", "properties": {
            "slug": {"type": "string"}, "kunci": {"type": "string"}, "nilai_json": {"type": "string"}},
            "required": ["slug", "kunci", "nilai_json"]}}},
    {"type": "function", "function": {
        "name": "log_job", "description": "Lihat 40 baris terakhir log job latar operator (nama file dari hasil jalankan_reditor).",
        "parameters": {"type": "object", "properties": {"nama": {"type": "string"}}, "required": ["nama"]}}},
]


class Ditolak(Exception):
    pass


def validasi_args(args):
    """Cek args terhadap daftar putih. Kembalikan (args_bersih, ubah, latar) atau lempar Ditolak."""
    if not isinstance(args, list) or not args or not all(isinstance(a, str) for a in args):
        raise Ditolak("args harus daftar string, mis. ['stick','still','hp128']")
    if any(ch in a for a in args for ch in ";|&$`<>\n\\"):
        raise Ditolak("karakter shell tidak diizinkan")
    cmd, sisa = args[0], args[1:]
    if cmd not in PUTIH:
        raise Ditolak(f"'{cmd}' tidak ada di daftar putih operator: {', '.join(PUTIH)}")
    subs = PUTIH[cmd]
    if None in subs and (not sisa or sisa[0] not in subs):
        sub, aturan = None, subs[None]
    elif sisa and sisa[0] in subs:
        sub, aturan, sisa = sisa[0], subs[sisa[0]], sisa[1:]
    else:
        raise Ditolak(f"'{cmd}' butuh salah satu: {', '.join(s for s in subs if s)}")
    pola, ubah, latar = aturan
    posisi = [p for p in pola if not p.startswith("--")]
    flags = {p.split("=")[0].rstrip("?"): p for p in pola if p.startswith("--")}
    bersih, i = [cmd] + ([sub] if sub else []), 0
    for a in sisa:
        if a.startswith("--"):
            nama, _, nilai = a.partition("=")
            if nama not in flags:
                raise Ditolak(f"flag {nama} tidak diizinkan untuk {cmd} {sub or ''}".strip())
            spek = flags[nama].rstrip("?")
            if "=" in spek and nilai not in spek.split("=", 1)[1].split("|"):
                raise Ditolak(f"nilai {nama} harus salah satu: {spek.split('=', 1)[1]}")
            bersih.append(a)
            continue
        if i >= len(posisi):
            raise Ditolak(f"argumen berlebih: {a}")
        jenis = posisi[i].rstrip("?*")
        ok = {"slug": SLUG_RE.match(a), "gaya": SLUG_RE.match(a), "vN": re.fullmatch(r"v\d{1,3}", a),
              "frame": re.fullmatch(r"\d{1,6}", a)}[jenis]
        if not ok:
            raise Ditolak(f"'{a}' bukan {jenis} yang sah")
        bersih.append(a)
        if not posisi[i].endswith("*"):
            i += 1
    wajib = [p for p in posisi if not p.endswith(("?", "*"))]
    if i < len(wajib):
        raise Ditolak(f"kurang argumen: {wajib[i]}")
    return bersih, ubah, latar


def path_aman(rel, folder=False):
    rel = (rel or "").strip().lstrip("/").replace("\\", "/")
    full = os.path.realpath(os.path.join(ROOT, rel))
    if not full.startswith(os.path.realpath(ROOT) + os.sep) and full != os.path.realpath(ROOT):
        raise Ditolak("di luar folder reditor")
    r = os.path.relpath(full, ROOT).replace(os.sep, "/") + ("/" if folder and os.path.isdir(full) else "")
    if any(t in r.lower() for t in BACA_TOLAK):
        raise Ditolak("file rahasia tidak boleh dibaca")
    if not any(r.startswith(b) or (b.endswith("/") and r + "/" == b) or (folder and b.startswith(r)) for b in BACA_BOLEH):
        raise Ditolak(f"folder tidak diizinkan; boleh: {', '.join(BACA_BOLEH)}")
    return full


def set_kunci(data, kunci, nilai):
    bagian = kunci.split(".")
    obj = data
    for b in bagian[:-1]:
        obj = obj[int(b)] if isinstance(obj, list) else obj[b]
    akhir = bagian[-1]
    if isinstance(obj, list):
        idx = int(akhir)
        lama = obj[idx]
        obj[idx] = nilai
    else:
        if akhir not in obj:
            raise KeyError(akhir)
        lama = obj[akhir]
        obj[akhir] = nilai
    return lama


class Operator:
    def __init__(self, kunci, model, tanya=input, keluaran=print):
        self.kunci, self.model, self.tanya, self.out = kunci, model, tanya, keluaran

    def konfirmasi(self, teks):
        jawab = self.tanya(c(93, f"  ⚠ Operator ingin: {teks}  — jalankan? [y/N] ")).strip().lower()
        return jawab in ("y", "ya", "yes")

    # --- alat -------------------------------------------------------------
    def jalankan_reditor(self, args):
        bersih, ubah, latar = validasi_args(args)
        teks = "reditor " + " ".join(bersih)
        if ubah and not self.konfirmasi(teks):
            return "DITOLAK pengguna. Jangan ulangi; laporkan."
        self.out(c(90, f"  $ {teks}"))
        env = dict(os.environ, REDITOR_CONCURRENCY=os.environ.get("REDITOR_CONCURRENCY", "1"))
        if latar:
            os.makedirs(OP_DIR, exist_ok=True)
            nama = f"{time.strftime('%Y%m%d-%H%M%S')}-{'-'.join(bersih[:3])}.log"
            with open(os.path.join(OP_DIR, nama), "w") as log:
                subprocess.Popen(["nohup", REDITOR, *bersih], cwd=ROOT, stdout=log, stderr=subprocess.STDOUT,  # noqa: S603
                                 stdin=subprocess.DEVNULL, start_new_session=True, env=env)
            return f"Berjalan di latar. Log: .reditor-work/op/{nama} (cek dengan log_job('{nama}'))."
        try:
            p = subprocess.run([REDITOR, *bersih], cwd=ROOT, capture_output=True, text=True, timeout=600, env=env)  # noqa: S603
        except subprocess.TimeoutExpired:
            return "Habis waktu 10 menit (jalankan di latar lain kali)."
        hasil = (p.stdout + ("\n" + p.stderr if p.stderr.strip() else "")).strip()
        return f"kode keluar {p.returncode}\n" + (hasil[-3000:] if hasil else "(tanpa keluaran)")

    def lihat_file(self, path):
        full = path_aman(path)
        if not os.path.isfile(full):
            return "file tidak ada"
        with open(full, encoding="utf-8", errors="replace") as f:
            isi = f.read(20001)
        return isi[:20000] + ("\n…(dipotong)" if len(isi) > 20000 else "")

    def daftar_folder(self, path):
        full = path_aman(path, folder=True)
        if not os.path.isdir(full):
            return "folder tidak ada"
        nama = sorted(n for n in os.listdir(full) if not n.startswith((".", "__")))
        return "\n".join(n + ("/" if os.path.isdir(os.path.join(full, n)) else "") for n in nama[:200]) or "(kosong)"

    def ubah_manifest(self, slug, kunci, nilai_json):
        if not SLUG_RE.match(slug or ""):
            raise Ditolak("slug tidak sah")
        path = os.path.join(ROOT, "studio", "projects", slug, "manifest.json")
        if not os.path.isfile(path):
            return f"manifest tidak ada untuk proyek '{slug}'"
        try:
            nilai = json.loads(nilai_json)
        except ValueError:
            nilai = nilai_json  # izinkan string polos
        if isinstance(nilai, (dict, list)):
            raise Ditolak("hanya nilai tunggal (angka/teks/bool); perubahan struktur = tugas Claude")
        with open(path, encoding="utf-8") as f:
            data = json.load(f)
        try:
            lama = set_kunci(data, kunci, nilai)
        except (KeyError, IndexError, ValueError, TypeError):
            return f"kunci '{kunci}' tidak ada; operator hanya boleh mengubah kunci yang sudah ada"
        if isinstance(lama, (dict, list)):
            raise Ditolak("kunci itu berisi objek/daftar; perubahan struktur = tugas Claude")
        if not self.konfirmasi(f"ubah {slug}/manifest.json {kunci}: {json.dumps(lama, ensure_ascii=False)} → "
                               f"{json.dumps(nilai, ensure_ascii=False)}"):
            return "DITOLAK pengguna."
        shutil.copy2(path, path + ".bak")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=1)
            f.write("\n")
        return f"OK. {kunci}: {lama!r} → {nilai!r} (cadangan manifest.json.bak). Jalankan build/render agar berlaku."

    def log_job(self, nama):
        if not re.fullmatch(r"[\w.-]+\.log", nama or ""):
            raise Ditolak("nama log tidak sah")
        p = os.path.join(OP_DIR, nama)
        if not os.path.isfile(p):
            return "log tidak ada"
        with open(p, encoding="utf-8", errors="replace") as f:
            return "".join(f.readlines()[-40:]) or "(log masih kosong)"

    # --- loop -------------------------------------------------------------
    def panggil(self, pesan):
        body = {"model": self.model, "messages": pesan, "tools": ALAT, "tool_choice": "auto",
                "reasoning_effort": "low", "max_completion_tokens": 4096}
        for coba in range(2):
            try:
                mulai = time.time()
                with urllib.request.urlopen(gc._request(self.kunci, "/chat/completions", body), timeout=120) as r:  # noqa: S310
                    data = json.load(r)
                pm.catat(pm.dari_groq("op", data.get("usage"), time.time() - mulai))
                return (data.get("choices") or [{}])[0].get("message") or {}
            except urllib.error.HTTPError as e:
                galat, _ = gr._pesan_galat(e)
                if e.code == 400 and any(k in galat.lower() for k in gr.GALAT_ULANG) and coba == 0:
                    continue
                raise SystemExit(c(31, f"[operator] HTTP {e.code} {galat}")) from None
            except (urllib.error.URLError, TimeoutError) as e:
                raise SystemExit(c(31, f"[operator] {gc._galat(e)}")) from None
        return {}

    def kerjakan(self, permintaan):
        pesan = [{"role": "system", "content": SISTEM}, {"role": "user", "content": permintaan}]
        for _ in range(MAKS_LANGKAH):
            msg = self.panggil(pesan)
            panggilan = msg.get("tool_calls") or []
            if not panggilan:
                jawab = (msg.get("content") or "").strip() or "(operator tidak menjawab)"
                self.out(c(92, "Operator › ") + jawab)
                return jawab
            pesan.append({"role": "assistant", "content": msg.get("content") or "", "tool_calls": panggilan})
            for tc in panggilan:
                fn = tc.get("function") or {}
                nama = fn.get("name", "")
                try:
                    argumen = json.loads(fn.get("arguments") or "{}")
                    if nama not in {a["function"]["name"] for a in ALAT}:
                        raise Ditolak(f"alat '{nama}' tidak ada")
                    hasil = getattr(self, nama)(**argumen)
                except Ditolak as e:
                    hasil = f"DITOLAK: {e}"
                    self.out(c(33, f"  ✗ {nama}: {e}"))
                except (TypeError, ValueError) as e:
                    hasil = f"argumen salah: {e}"
                pesan.append({"role": "tool", "tool_call_id": tc.get("id"), "content": str(hasil)[:6000]})
        self.out(c(33, "Operator berhenti: terlalu banyak langkah. Coba permintaan yang lebih spesifik, atau /claude."))
        return ""


def main(argv=None):
    ap = argparse.ArgumentParser(prog="reditor op", description="Groq sebagai operator terbatas reditor (perintah kecil).")
    ap.add_argument("permintaan", nargs="*", help='mis. "render ulang stick hp128"')
    ap.add_argument("--model", default=gc.MODEL)
    a = ap.parse_args(argv)
    op = Operator(gc.baca_kunci(), a.model)
    if a.permintaan:
        op.kerjakan(" ".join(a.permintaan))
        return
    print(c(90, "[OPERATOR GROQ] perintah kecil reditor · aksi pengubah minta [y/N] · /keluar"))
    while True:
        try:
            masuk = input(c(96, "\nOp > ")).strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if masuk in ("/keluar", "/exit", "keluar"):
            break
        if masuk:
            try:
                op.kerjakan(masuk)
            except SystemExit as e:
                print(e)


if __name__ == "__main__":
    main()
