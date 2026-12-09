#!/usr/bin/env python3
"""studio_film.py - orkestrator Studio Film Cetakinds untuk reditor (stdlib saja, jalan di Kali NetHunter).
Dipanggil lewat bin/reditor-studio.

Satu video = satu proyek reditor di studio/projects/<slug>/ (+ status-studio.json). Hasil akhir: out/<slug>.mp4.
Tahap, kru, alat, dan gerbang ada di kantor/studio_film.json.

  reditor-studio cek                          cek alat & versi (node, ffmpeg, rea-video, hermes, model 9Router)
  reditor-studio baru <slug> --topik "..."    buka film baru di studio/projects/<slug> (+ brief.md, referensi.txt)
  reditor-studio status [slug]                papan produksi
  reditor-studio lanjut <slug> [--jalankan]   kerjakan tahap berikutnya (tanpa --jalankan = hanya tampilkan perintah)
  reditor-studio prompt <slug> <tahap>        tampilkan prompt kru AI untuk tahap itu
  reditor-studio setujui <slug> <gerbang>     loloskan gerbang keputusanmu (pilih-ide, rekam-vo, greenlight, dailies)
  reditor-studio ulang <slug> <tahap>         ulang tahap itu dan semua tahap sesudahnya
  reditor-studio lewati <slug> <tahap>        lewati tahap otomatis yang gagal (mis. qc-desain dengan temuan yang disengaja)
  reditor-studio mesin <slug>                 pembagian mesin render per adegan dari storyboard.json

Lingkungan (dimuat bin/reditor-studio dari ~/.config/reditor/studio.env): REDITOR_ROOT (default: induk folder kantor/),
STUDIO_VENDOR (default: $REDITOR_ROOT/vendor), REDITOR_HERMES (default: hermes).
Model AI: Hermes Agent dengan provider 9Router (atur lewat `hermes model`); combo per kru ditimpa dengan -m.
"""
import argparse, glob, json, os, re, shlex, shutil, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
CFG = json.load(open(os.environ.get("STUDIO_KONFIG", os.path.join(HERE, "studio_film.json")), encoding="utf-8"))
ROOT = os.path.abspath(os.environ.get("REDITOR_ROOT", os.path.dirname(HERE)))
VENDOR = os.path.abspath(os.environ.get("STUDIO_VENDOR", os.path.join(ROOT, "vendor")))
FILMS = os.path.join(ROOT, "studio", "projects")
STATUS = "status-studio.json"
TAHAP = CFG["tahap"]
IDX = {t["id"]: i for i, t in enumerate(TAHAP)}
IKON = {"ai": "🤖", "otomatis": "⚙️ ", "gerbang": "👤"}


def die(msg, code=1):
    print(f"[studio] {msg}", file=sys.stderr)
    sys.exit(code)


def film_dir(slug):
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,40}", slug or ""):
        die("slug hanya huruf kecil, angka, tanda minus (maks 41 karakter)")
    return os.path.join(FILMS, slug)


def load(slug):
    p = os.path.join(film_dir(slug), STATUS)
    if not os.path.exists(p):
        die(f"film '{slug}' belum ada; buat dengan: reditor-studio baru {slug} --topik \"...\"")
    return json.load(open(p, encoding="utf-8"))


def save(st):
    p = os.path.join(film_dir(st["slug"]), STATUS)
    tmp = p + ".tmp"
    json.dump(st, open(tmp, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    os.replace(tmp, p)


def catat(st, tahap, hasil, ket=""):
    st["tahap"][tahap] = hasil
    st["riwayat"].append({"t": time.strftime("%Y-%m-%d %H:%M:%S"), "tahap": tahap, "hasil": hasil, "ket": ket})
    save(st)


def berikutnya(st):
    for t in TAHAP:
        if st["tahap"].get(t["id"]) not in ("selesai", "dilewati"):
            return t
    return None


def vo_file(fd):
    c = [p for p in glob.glob(os.path.join(fd, "vo.*")) if not p.endswith(".log")]
    return c[0] if c else None


def isi(template, slug, extra=None):
    fd = film_dir(slug)
    m = {"film": shlex.quote(fd), "slug": slug, "vendor": shlex.quote(VENDOR), 
         "vo": shlex.quote(vo_file(fd) or os.path.join(fd, "vo.mp3")),
         "root": shlex.quote(ROOT), "out": shlex.quote(os.path.join(ROOT, "out"))}
    m.update(extra or {})
    for k, v in m.items():  # ganti placeholder dikenal saja; ${VAR} shell dibiarkan utuh
        template = template.replace("{" + k + "}", v)
    return template


def storyboard(slug):
    p = os.path.join(film_dir(slug), "storyboard.json")
    if not os.path.exists(p):
        return []
    d = json.load(open(p, encoding="utf-8"))
    return d.get("adegan", d) if isinstance(d, dict) else d


# ---------------------------------------------------------------- perintah
def cmd_cek(_a):
    def ver(cmd):
        try:
            out = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
            return (out.stdout + out.stderr).strip().splitlines()[0]
        except Exception:
            return None

    def num(s):
        m = re.search(r"(\d+)\.(\d+)", s or "")
        return (int(m.group(1)), int(m.group(2))) if m else (0, 0)

    rows = [  # nama, perintah versi, minimal, wajib?, alasan
        ("git", ["git", "--version"], None, True, "clone repo"),
        ("node", ["node", "--version"], (22, 19), True, "HyperFrames butuh Node 22.19+; Remotion/pixelfx cukup 18+"),
        ("ffmpeg", ["ffmpeg", "-version"], (7, 0), True, "lemo-opuscar butuh ffmpeg 7+; reditor jalan di 6"),
        ("python3", ["python3", "--version"], (3, 10), True, "rea-video butuh 3.10+"),
        ("uv", ["uv", "--version"], None, False, "pasang rea-video"),
        ("hermes", [os.environ.get("REDITOR_HERMES", "hermes"), "--version"], None, True, "kru AI (Hermes Agent -> 9Router)"),
        ("rea-video", ["rea-video", "--help"], None, False, "bedah video referensi"),
        ("gallery-dl", ["gallery-dl", "--version"], None, False, "unduh referensi Pinterest dll."),
        ("yt-dlp", ["yt-dlp", "--version"], None, False, "unduh referensi YouTube/TikTok/IG"),
        ("chromium", [os.environ.get("REDITOR_BROWSER") or shutil.which("chromium") or shutil.which("chromium-browser")
                      or "chromium", "--version"], None, False, "kompositor ringan (mode cpu|angle)"),
    ]
    bad = 0
    for nama, cmd, minv, wajib, alasan in rows:
        v = ver(cmd) if shutil.which(cmd[0]) else None
        if v is None:
            tanda = "GAGAL" if wajib else "tidak ada"
            bad += wajib
        elif minv and num(v) < minv:
            tanda = f"terlalu lama (perlu {minv[0]}.{minv[1]}+)"
            bad += wajib and nama != "ffmpeg"
        else:
            tanda = "ok"
        print(f"  {nama:16} {tanda:28} {(v or '')[:40]:40} {alasan}")
    model = ""
    if shutil.which(os.environ.get("REDITOR_HERMES", "hermes")):
        try:
            model = subprocess.run([os.environ.get("REDITOR_HERMES", "hermes"), "config", "get", "model"], capture_output=True,
                                   text=True, timeout=20).stdout.strip().splitlines()[0]
        except Exception:
            model = ""
    print(f"  {'model Hermes':16} {'ok' if model else 'belum diatur':28} {model[:40]:40} hermes model (provider 9Router)")
    for k, v in CFG["combo"].items():
        if v.startswith("GANTI_"):
            print(f"  PERINGATAN: nama combo '{k}' belum diisi di kantor/studio_film.json")
    print(f"  reditor: {ROOT} ({'ok' if os.path.exists(os.path.join(ROOT, 'bin', 'reditor')) else 'bin/reditor TIDAK ADA'})")
    print(f"  vendor: {VENDOR} ({'ada' if os.path.isdir(VENDOR) else 'belum ada: jalankan reditor-studio setup'})")
    sys.exit(1 if bad else 0)


def cmd_baru(a):
    fd = film_dir(a.slug)
    if os.path.exists(os.path.join(fd, STATUS)):
        die(f"film '{a.slug}' sudah ada di studio/projects/{a.slug}")
    if os.path.exists(os.path.join(fd, "manifest.json")):
        print(f"Proyek reditor '{a.slug}' sudah ada: Studio Film ditambahkan ke folder yang sama (manifest tidak diubah).")
    os.makedirs(fd, exist_ok=True)
    open(os.path.join(fd, "brief.md"), "w", encoding="utf-8").write(
        f"# Brief: {a.slug}\n\n- Topik: {a.topik}\n- Format: {a.format}\n- Durasi target: {a.durasi} dtk\n"
        "- Channel: Cetakinds (teknologi & ekonomi di balik barang sehari-hari, gaya 'kok bisa')\n"
        "- Larangan: tidak mengarang data; tanpa watermark; tidak meniru karakter/logo pihak lain\n")
    ref = CFG.get("referensi_bawaan", [])
    if ref:
        open(os.path.join(fd, "referensi.txt"), "w", encoding="utf-8").write(
            "# Link referensi: Pinterest (pin/board), YouTube/Shorts, TikTok, Instagram, dll. Satu per baris.\n"
            "# Hanya acuan gaya & teknik; karakter tetap dibuat orisinal. Tidak dipublikasikan.\n"
            + "\n".join(ref) + "\n")
    st = {"slug": a.slug, "topik": a.topik, "format": a.format, "dibuat": time.strftime("%Y-%m-%d %H:%M"),
          "tahap": {}, "riwayat": []}
    save(st)
    print(f"Film dibuat: studio/projects/{a.slug}\nLangkah berikutnya: reditor-studio lanjut {a.slug}")


def cmd_status(a):
    slugs = [a.slug] if a.slug else sorted(os.path.basename(os.path.dirname(p))
                                           for p in glob.glob(os.path.join(FILMS, "*", STATUS)))
    if not slugs:
        print("Belum ada film. Mulai: reditor-studio baru <slug> --topik \"...\"")
    for s in slugs:
        st = load(s)
        nx = berikutnya(st)
        print(f"\n🎬 {s}  ·  {st['topik']}  ·  sekarang: {nx['id'] if nx else 'SELESAI'}")
        for t in TAHAP:
            h = st["tahap"].get(t["id"], "-")
            mark = "▶" if nx and t["id"] == nx["id"] else " "
            print(f" {mark} {IKON[t['jenis']]} {t['babak']:18} {t['id']:16} {h:9} {t['kru']}")


def prompt_kru(slug, t):
    fd = film_dir(slug)
    revisi = os.path.join(fd, "catatan-revisi.md")
    lines = [
        f"Kamu adalah {t['kru']} di Studio Cetakinds (hierarki kru film). Tahap: {t['babak']} / {t['id']}.",
        f"Folder film: {fd} (proyek reditor). Semua masukan dan keluaran ada di folder ini (kecuali kode Remotion di studio/src dan hasil akhir di out/).",
        "Masukan: " + ", ".join(t.get("masukan", [])),
        "Keluaran wajib (tulis file ini, lalu berhenti): " + ", ".join(t.get("keluaran", [])),
        "Skill yang dipakai bila tersedia: " + ", ".join(t.get("skill", [])),
    ]
    if t.get("referensi"):
        lines.append("Bahan referensi: " + ", ".join(t["referensi"]) + f" (di {VENDOR})")
    lines += [
        "Tugas: " + t["tugas"],
        "Aturan studio: bahasa Indonesia; tiap fakta bersumber dari halaman yang benar-benar dibuka; "
        "tidak bisa dipastikan -> tulis 'belum pasti'; jangan mengerjakan tugas kru lain; "
        "kamu tidak bisa bertanya balik, jadi tulis pilihan bernomor di file keluaran bila butuh keputusan.",
    ]
    if t["id"] == "storyboard":
        lines.append("Aturan mesin per jenis adegan: " + json.dumps(CFG["aturan_mesin"], ensure_ascii=False))
    if os.path.exists(revisi):
        lines.append(f"Ada catatan revisi dari pemilik studio di {revisi}: ikuti.")
    return "\n".join(lines)


def cmd_prompt(a):
    if a.tahap not in IDX or TAHAP[IDX[a.tahap]]["jenis"] != "ai":
        die("tahap itu bukan tahap kru AI")
    print(prompt_kru(a.slug, TAHAP[IDX[a.tahap]]))


def keluaran_ada(fd, t):
    for k in t.get("keluaran", []):
        k = k.split(" ")[0]
        if k.startswith("(") or "<" in k or k.endswith("/"):  # folder/pola bebas: tidak bisa dicek pasti
            continue
        if not glob.glob(os.path.join(fd, k)):
            return k
    return None


def jalankan(cmd, jalan, cwd):
    print(f"  $ {cmd}")
    if not jalan:
        return None
    # perintah berasal dari kantor/studio_film.json milik pengguna (bukan masukan luar); butuh shell untuk pipa & loop
    return subprocess.run(cmd, shell=True, cwd=cwd).returncode  # noqa: S602


def cmd_lanjut(a):
    st = load(a.slug)
    fd = film_dir(a.slug)
    t = berikutnya(st)
    if not t:
        print("Film selesai. Video: out/" + a.slug + ".mp4 · paket rilis: studio/projects/" + a.slug + "/rilis.md")
        return
    print(f"▶ {t['babak']} · {t['id']} · {IKON[t['jenis']]} {t['kru']}")

    if t["jenis"] == "gerbang":
        print("  " + t["pesan"].replace("<slug>", a.slug))
        return

    if t["jenis"] == "otomatis":
        syarat = t.get("opsional_jika_ada")
        if syarat and not os.path.exists(os.path.join(fd, syarat)):
            print(f"  dilewati: {syarat} tidak ada di folder film")
            if a.jalankan:
                catat(st, t["id"], "dilewati", f"{syarat} tidak ada")
            return
        if t["id"] == "render":
            mesin = {s.get("mesin", "") for s in storyboard(a.slug)}
            remotion = any(m.startswith("remotion") for m in mesin)
            if os.path.isdir(os.path.join(fd, "adegan")) and not remotion:
                kunci = "perintah"                      # HyperFrames + VO
            elif not remotion and os.path.isdir(os.path.join(fd, "kompositor")):
                kunci = "perintah_kompositor"           # gabung adegan kompositor + VO
            else:
                kunci = "perintah_remotion"             # reditor produksi
            cmds = [isi(t[kunci], a.slug)]
        elif t.get("per_adegan"):
            efek = sorted({s[t["per_adegan"]] for s in storyboard(a.slug) if s.get(t["per_adegan"])})
            if not efek:
                print("  dilewati: tidak ada adegan yang memakai " + t["per_adegan"])
                if a.jalankan:
                    catat(st, t["id"], "dilewati", "tidak dipakai")
                return
            cmds = [isi(t["perintah"], a.slug, {"efek": shlex.quote(e)}) for e in efek]
        else:
            cmds = [isi(t["perintah"], a.slug)]
        kode = 0
        for c in cmds:
            r = jalankan(c, a.jalankan, ROOT)
            kode = kode or (r or 0)
        if a.jalankan:
            catat(st, t["id"], "selesai" if kode == 0 else "gagal", f"exit {kode}")
            print("  hasil:", "selesai" if kode == 0 else f"GAGAL (exit {kode})")
        else:
            print("  (pratinjau; tambahkan --jalankan untuk mengeksekusi)")
        return

    # kru AI
    combo = CFG["combo"][t["combo"]]
    pfile = os.path.join(fd, "prompt", f"{t['id']}.txt")
    os.makedirs(os.path.dirname(pfile), exist_ok=True)
    open(pfile, "w", encoding="utf-8").write(prompt_kru(a.slug, t))
    hermes_bin = os.environ.get("REDITOR_HERMES", "hermes")
    cmd = (f"{shlex.quote(hermes_bin)} chat -Q -s reditor-nethunter -m {shlex.quote(combo)} --source tool "
           f"--query-file {shlex.quote(pfile)}")
    print(f"  combo: {t['combo']} ({combo}) · prompt: {pfile}")
    r = jalankan(cmd, a.jalankan, ROOT)
    if not a.jalankan:
        print("  (pratinjau; tambahkan --jalankan untuk memanggil kru)")
        return
    kurang = keluaran_ada(fd, t)
    if r == 0 and not kurang:
        catat(st, t["id"], "selesai", combo)
        print("  hasil: selesai")
    else:
        catat(st, t["id"], "gagal", f"exit {r}, keluaran kurang: {kurang}")
        print(f"  GAGAL: exit {r}; keluaran belum ada: {kurang}")
    if t["id"] == "naskah" and r == 0:
        print("  Naskah selesai. Studio BERHENTI sampai VO direkam (gerbang rekam-vo).")


def cmd_setujui(a):
    st = load(a.slug)
    fd = film_dir(a.slug)
    if a.gerbang not in IDX or TAHAP[IDX[a.gerbang]]["jenis"] != "gerbang":
        die("gerbang yang ada: " + ", ".join(t["id"] for t in TAHAP if t["jenis"] == "gerbang"))
    nx = berikutnya(st)
    if not nx or nx["id"] != a.gerbang:
        die(f"belum waktunya: tahap sekarang {nx['id'] if nx else 'SELESAI'}")
    for pola in TAHAP[IDX[a.gerbang]].get("perlu_file", []):
        if not [p for p in glob.glob(os.path.join(fd, pola)) if not p.endswith(".log")]:
            die(f"file {pola} belum ada di {fd}")
    catat(st, a.gerbang, "selesai", "disetujui pemilik studio")
    print(f"Gerbang {a.gerbang} lolos. Berikutnya: reditor-studio lanjut {a.slug}")


def cmd_ulang(a):
    st = load(a.slug)
    if a.tahap not in IDX:
        die("tahap tidak dikenal")
    for t in TAHAP[IDX[a.tahap]:]:
        st["tahap"].pop(t["id"], None)
    st["riwayat"].append({"t": time.strftime("%Y-%m-%d %H:%M:%S"), "tahap": a.tahap, "hasil": "diulang"})
    save(st)
    print(f"Diulang dari {a.tahap}. Berikutnya: reditor-studio lanjut {a.slug}")


def cmd_lewati(a):
    st = load(a.slug)
    nx = berikutnya(st)
    if not nx or nx["id"] != a.tahap:
        die(f"hanya tahap yang sedang berjalan yang bisa dilewati (sekarang: {nx['id'] if nx else 'SELESAI'})")
    if nx["jenis"] != "otomatis":
        die("hanya tahap otomatis yang bisa dilewati; gerbang pakai setujui, kru AI pakai lanjut")
    catat(st, a.tahap, "dilewati", "dilewati pemilik studio")
    print(f"{a.tahap} dilewati. Berikutnya: reditor-studio lanjut {a.slug}")


def cmd_mesin(a):
    sb = storyboard(a.slug)
    if not sb:
        die("storyboard.json belum ada atau kosong")
    tot = {}
    for s in sb:
        m = s.get("mesin") or CFG["aturan_mesin"].get(s.get("jenis", ""), "?")
        d = float(s.get("selesai", 0)) - float(s.get("mulai", 0))
        tot.setdefault(m, [0, 0.0])
        tot[m][0] += 1
        tot[m][1] += d
    for m, (n, d) in sorted(tot.items(), key=lambda x: -x[1][1]):
        print(f"  {m:45} {n:3} adegan  {d:6.1f} dtk")


def main():
    ap = argparse.ArgumentParser(prog="reditor-studio", description="Studio Film Cetakinds untuk reditor")
    sp = ap.add_subparsers(dest="cmd", required=True)
    sp.add_parser("cek")
    p = sp.add_parser("baru"); p.add_argument("slug"); p.add_argument("--topik", required=True)
    p.add_argument("--format", default="shorts-9x16", choices=["shorts-9x16", "youtube-16x9"])
    p.add_argument("--durasi", type=int, default=60)
    p = sp.add_parser("status"); p.add_argument("slug", nargs="?")
    p = sp.add_parser("lanjut"); p.add_argument("slug"); p.add_argument("--jalankan", action="store_true")
    p = sp.add_parser("prompt"); p.add_argument("slug"); p.add_argument("tahap")
    p = sp.add_parser("setujui"); p.add_argument("slug"); p.add_argument("gerbang")
    p = sp.add_parser("ulang"); p.add_argument("slug"); p.add_argument("tahap")
    p = sp.add_parser("lewati"); p.add_argument("slug"); p.add_argument("tahap")
    p = sp.add_parser("mesin"); p.add_argument("slug")
    a = ap.parse_args()
    {"cek": cmd_cek, "baru": cmd_baru, "status": cmd_status, "lanjut": cmd_lanjut, "prompt": cmd_prompt,
     "setujui": cmd_setujui, "ulang": cmd_ulang, "lewati": cmd_lewati, "mesin": cmd_mesin}[a.cmd](a)


if __name__ == "__main__":
    main()
