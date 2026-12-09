#!/usr/bin/env python3
"""webui.py — SATU WebUI reditor (stdlib, tanpa animasi berat). `reditor kantor` (= `reditor web`) -> http://127.0.0.1:5173/?t=<token>
Dua tab, satu server/port/token: "Pantau" (halaman ini) dan "Studio" (/studio: unggah bahan, chat Hermes, file, job;
API-nya di kantor/studio_api.py).

Pantau (live lewat SSE tiap 2 dtk): proses (PID, CPU, RAM, uptime) hermes/ffmpeg/node/remotion/chromium/whisper/python/yt-dlp,
progres produksi (frame, %, ETA), papan 6 tahap (Ide->SFX + Kepala), kesiapan aset (durasi & spesifikasi VO/footage/musik),
QC audio-video (LUFS, dBTP, VO vs musik, resolusi, ukuran), pratinjau out/<slug>.mp4 + paket SEO (tombol salin).
Kendali (POST /api/aksi, butuh token): render proyek, matikan proses macet, bersihkan file sementara, sinkron channel,
pelajari referensi YouTube, aktifkan profil gaya. Log viewer: filter level, cari, auto-scroll, salin error.
Lingkungan: REDITOR_WEBUI_PORT (5173), REDITOR_WEBUI_HOST (127.0.0.1; pakai 0.0.0.0 untuk dibuka dari perangkat lain).
"""
import glob, json, os, re, secrets, shutil, signal, subprocess, sys, tempfile, threading, time
from http.server import ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import studio_api as ST  # noqa: E402  (tab Studio: unggah, chat Hermes, file, job)
WORK = os.path.join(ROOT, ".reditor-work")
LOGS = os.path.join(WORK, "logs")
OUT = os.path.join(ROOT, "out")
PORT = int(os.environ.get("REDITOR_WEBUI_PORT", "5173"))
HOST = os.environ.get("REDITOR_WEBUI_HOST", "127.0.0.1")
PIDF = os.path.join(WORK, "webui.pid")
TOKF = os.path.join(WORK, "webui.token")
AGEN = ["kepala", "ide", "niche", "naskah", "editor", "vfx", "sfx"]
JOBS = {}          # nama -> Popen (satu job per nama, cegah tabrakan)
LOCK = threading.Lock()
PROBE = {}         # cache ffprobe: path -> (mtime, info)


def token():
    os.makedirs(WORK, exist_ok=True)
    if not os.path.exists(TOKF):
        open(TOKF, "w").write(secrets.token_urlsafe(18))
        os.chmod(TOKF, 0o600)
    return open(TOKF).read().strip()


TOKEN = None


# ------------------------------------------------------------------ data
def classify(args):
    """Nama proses dari program yang dijalankan (bukan dari path folder, yang bisa memuat kata 'hermes')."""
    toks = args.split()
    if not toks:
        return None
    exe = os.path.basename(toks[0]).lower()
    rest = " ".join(os.path.basename(t) for t in toks[1:4]).lower()
    if exe in ("ffmpeg", "ffprobe", "yt-dlp"):
        return exe
    if exe in ("hermes", "hermes-agent"):
        return "hermes"
    if exe.startswith("python"):
        if re.search(r"(^|\s)(hermes|hermes-agent|hermes_cli)(\s|$)", rest):
            return "hermes"
        return "whisper" if re.search(r"transcribe|whisper", rest) else "python"
    if exe == "node" or exe.endswith("/node"):
        return "remotion" if "remotion" in args else "node"
    if exe.startswith(("chrom", "headless_shell", "chrome")):
        return "chromium"
    return None


def procs():
    me = os.getpid()
    p = subprocess.run(["ps", "-eo", "pid=,pgid=,pcpu=,rss=,etimes=,args="], capture_output=True, text=True)
    rows = []
    for ln in p.stdout.splitlines():
        parts = ln.split(None, 5)
        if len(parts) < 6:
            continue
        pid, pgid, cpu, rss, et, args = parts
        name = classify(args)
        if int(pid) == me or not name:
            continue
        rows.append({"pid": int(pid), "pgid": int(pgid), "cpu": float(cpu), "ram_mb": round(int(rss) / 1024), "uptime": int(et),
                     "nama": name, "cmd": args[:160]})
    rows.sort(key=lambda r: -r["cpu"])
    return rows[:40]


def sysinfo():
    m = {}
    try:
        m = {l.split(":")[0]: int(l.split()[1]) for l in open("/proc/meminfo")}
    except OSError:
        pass
    load = os.getloadavg() if hasattr(os, "getloadavg") else (0, 0, 0)
    du = shutil.disk_usage(ROOT)
    return {"load": [round(x, 2) for x in load], "cpu": os.cpu_count(), "ram_total_mb": m.get("MemTotal", 0) // 1024,
            "ram_avail_mb": m.get("MemAvailable", 0) // 1024, "disk_free_gb": round(du.free / 1e9, 1)}


def jload(p, d=None):
    try:
        return json.load(open(p))
    except (OSError, json.JSONDecodeError):
        return d


def pipeline():
    L = jload(os.path.join(ROOT, "kantor", "laporan.json"), {}) or {}
    return [{"agen": a, **{k: L.get(a, {}).get(k) for k in ("ringkasan", "status", "waktu", "mulai", "durasi_dtk", "menunggu", "mendesak", "arahan")}} for a in AGEN]


def produksi():
    out = []
    for f in sorted(glob.glob(os.path.join(WORK, "status", "*.json"))):
        d = jload(f, {}) or {}
        d["nama"] = os.path.basename(f)[:-5]
        pid = d.get("pid")
        if d.get("stage") not in ("selesai", "selesai-dengan-catatan", "gagal", "dibatalkan", None) and pid:
            try:
                os.kill(pid, 0)
            except (ProcessLookupError, PermissionError):
                d["stage"] = "terhenti (proses hilang)"
        out.append(d)
    return out


def probe(path):
    try:
        mt = os.path.getmtime(path)
    except OSError:
        return None
    c = PROBE.get(path)
    if c and c[0] == mt:
        return c[1]
    p = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height,sample_rate,channels",
                        "-of", "json", path], capture_output=True, text=True, timeout=20)
    info = {"ok": False}
    if p.returncode == 0:
        j = json.loads(p.stdout)
        v = next((s for s in j.get("streams", []) if s["codec_type"] == "video"), None)
        a = next((s for s in j.get("streams", []) if s["codec_type"] == "audio"), None)
        info = {"ok": True, "durasi": round(float(j.get("format", {}).get("duration", 0) or 0), 2),
                "video": f"{v['width']}x{v['height']}" if v else None, "audio": f"{a.get('sample_rate')} Hz/{a.get('channels')}ch" if a else None}
    PROBE[path] = (mt, info)
    return info


def aset():
    res = {}
    for d, ext in (("VO", (".mp3", ".wav", ".m4a")), ("VO/olahan", (".wav",)), ("raw-footage", (".mp4", ".mov", ".mkv")), ("Musik", (".mp3", ".wav", ".m4a"))):
        fs = sorted(f for f in glob.glob(os.path.join(ROOT, d, "*")) if f.lower().endswith(ext))
        res[d] = [{"file": os.path.basename(f), "mb": round(os.path.getsize(f) / 1e6, 2), **(probe(f) or {})} for f in fs]
    proj = []
    for m in sorted(glob.glob(os.path.join(ROOT, "studio", "projects", "*", "manifest.json"))):
        M = jload(m, {}) or {}
        if "composition" in M and "vo" in M:
            proj.append({"slug": os.path.basename(os.path.dirname(m)), "judul": M.get("judulKerja"), "vo_ada": os.path.exists(os.path.join(ROOT, M["vo"])),
                         "naskah_ada": os.path.exists(os.path.join(ROOT, M.get("naskah", ""))), "komposisi": M["composition"]})
    res["proyek"] = proj
    return res


def hasil():
    out = []
    for q in sorted(glob.glob(os.path.join(OUT, "*-qc.json"))):
        slug = os.path.basename(q)[:-8]
        out.append({"slug": slug, "qc": jload(q), "seo": jload(os.path.join(OUT, f"{slug}-seo.json")),
                    "video": f"/out/{slug}.mp4" if os.path.exists(os.path.join(OUT, f"{slug}.mp4")) else None})
    return out


def gaya():
    act = jload(os.path.join(ROOT, "referensi", "active-style.json"), {}) or {}
    prof = sorted(os.path.basename(f)[:-5] for f in glob.glob(os.path.join(ROOT, "referensi", "learned-styles", "*.json")))
    bel = jload(os.path.join(WORK, "belajar-status.json"))
    return {"aktif": act.get("slug"), "ringkas": act.get("ringkas"), "pacing": act.get("pacing"), "anim": act.get("anim"),
            "skill": act.get("skill_animasi"), "profil": prof, "belajar": bel}


def channel():
    d = jload(os.path.join(ROOT, "kantor", "yt-channel-data.json"))
    if not d:
        return None
    A = d.get("analisis", {})
    return {"nama": d.get("nama"), "diambil": d.get("diambil"), "subscriber": d.get("subscriber"), "video": len(d.get("video", [])),
            "short": {k: A.get("short", {}).get(k) for k in ("median_views", "rata_rasio_suka")}, "jadwal": A.get("jadwal", {}).get("unggah_terakhir")}


def jobs():
    with LOCK:
        return {k: {"pid": p.pid, "jalan": p.poll() is None, "rc": p.poll()} for k, p in JOBS.items()}


def status():
    return {"waktu": time.time(), "sistem": sysinfo(), "proses": procs(), "produksi": produksi(), "pipeline": pipeline(),
            "aset": aset(), "hasil": hasil(), "gaya": gaya(), "channel": channel(), "jobs": jobs(),
            "logs": sorted(os.path.basename(f) for f in glob.glob(os.path.join(LOGS, "*.log")))}


def level(line):
    if re.search(r"ERROR|Traceback|Error:|gagal|GAGAL|Exception", line):
        return "ERROR"
    if re.search(r"WARN|peringatan|warning|Warning", line):
        return "WARN"
    return "INFO"


def read_log(name, n=500):
    p = os.path.join(LOGS, os.path.basename(name))
    if not os.path.exists(p):
        return []
    with open(p, "rb") as f:
        f.seek(0, 2)
        f.seek(max(0, f.tell() - 200_000))
        lines = f.read().decode("utf-8", "replace").splitlines()[-n:]
    return [{"lvl": level(l), "t": l} for l in lines]


# ------------------------------------------------------------------ aksi
def spawn(name, cmd):
    with LOCK:
        p = JOBS.get(name)
        if p and p.poll() is None:
            return {"ok": False, "pesan": f"'{name}' masih berjalan (PID {p.pid})"}
        os.makedirs(LOGS, exist_ok=True)
        log = open(os.path.join(LOGS, f"{name}.log"), "a")
        log.write(f"\n===== {time.strftime('%Y-%m-%d %H:%M:%S')} {' '.join(cmd)}\n")
        log.flush()
        JOBS[name] = subprocess.Popen(cmd, cwd=ROOT, stdout=log, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, start_new_session=True)
        return {"ok": True, "pesan": f"{name} dimulai (PID {JOBS[name].pid}), log: {name}.log"}


def kill(pid):
    allowed = {p["pid"]: p for p in procs()}
    if pid not in allowed or pid in (1, os.getpid()):
        return {"ok": False, "pesan": f"PID {pid} bukan proses produksi yang dipantau"}
    try:
        pg = os.getpgid(pid)
        target = pg if pg not in (os.getpgid(0), 1) else None
        (os.killpg if target else os.kill)(target or pid, signal.SIGTERM)
        time.sleep(1.5)
        try:
            (os.killpg if target else os.kill)(target or pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
        return {"ok": True, "pesan": f"PID {pid} dihentikan" + (f" (grup {target})" if target else "")}
    except ProcessLookupError:
        return {"ok": True, "pesan": "proses sudah berhenti"}


def bersih(mode):
    hapus, mb = [], 0.0

    def rm(p):
        nonlocal mb
        if os.path.isdir(p):
            mb += sum(os.path.getsize(f) for f in glob.glob(os.path.join(p, "**", "*"), recursive=True) if os.path.isfile(f)) / 1e6
            shutil.rmtree(p, ignore_errors=True)
        elif os.path.exists(p):
            mb += os.path.getsize(p) / 1e6
            os.remove(p)
        else:
            return
        hapus.append(os.path.relpath(p, ROOT))

    for p in glob.glob(os.path.join(ROOT, "studio", "out", "*")) + glob.glob(os.path.join(WORK, "ref")) + glob.glob(os.path.join(OUT, "*.part.mp4")) \
            + glob.glob(os.path.join(WORK, "*", "*.part.mp4")) + glob.glob(os.path.join(tempfile.gettempdir(), "shot_berita_profile")):
        rm(p)
    if mode == "semua":
        for p in glob.glob(os.path.join(WORK, "cache")) + glob.glob(os.path.join(WORK, "*", "video.mp4")) + glob.glob(os.path.join(WORK, "*", "mix.wav")) \
                + glob.glob(os.path.join(WORK, "*", "cache.json")):
            rm(p)
    return {"ok": True, "pesan": f"{len(hapus)} item dihapus ({mb:.1f} MB)", "dihapus": hapus[:50]}


def aksi(d):
    a = d.get("aksi")
    py = sys.executable
    if a == "render":
        slug = re.sub(r"[^\w-]", "", d.get("slug", "video-01"))
        M = jload(os.path.join(ROOT, "studio", "projects", slug, "manifest.json"))
        if not M or "composition" not in M:
            return {"ok": False, "pesan": f"proyek '{slug}' tidak punya manifest produksi"}
        cmd = [py, "editor/produksi.py", slug] + (["--paksa"] if d.get("paksa") else []) + (["--galeri"] if d.get("galeri") else [])
        return spawn(f"produksi-{slug}", cmd)
    if a == "kill":
        return kill(int(d.get("pid", 0)))
    if a == "bersih":
        return bersih("semua" if d.get("mode") == "semua" else "sementara")
    if a == "sync":
        return spawn("channel-sync", [py, "kantor/youtube_channel.py", "sync"])
    if a == "belajar":
        src = (d.get("sumber") or "").strip()
        if not src or len(src) > 500:
            return {"ok": False, "pesan": "isi link YouTube atau kata kunci referensi"}
        cmd = [py, "kantor/yt_reference_learner.py", src, "--maks", str(max(1, min(5, int(d.get("maks", 3)))))]
        if d.get("nama"):
            cmd += ["--nama", re.sub(r"[^\w-]", "", d["nama"])]
        if d.get("aktifkan"):
            cmd.append("--aktifkan")
        if d.get("skill"):
            cmd.append("--skill")
        return spawn("belajar", cmd)
    if a == "aktifkan":
        p = subprocess.run([py, "kantor/yt_reference_learner.py", "--aktif", re.sub(r"[^\w-]", "", d.get("slug", ""))], cwd=ROOT, capture_output=True, text=True)
        return {"ok": p.returncode == 0, "pesan": (p.stdout + p.stderr).strip()[-300:]}
    return {"ok": False, "pesan": f"aksi tidak dikenal: {a}"}


# ------------------------------------------------------------------ HTTP
class H(ST.H):
    """Rute Pantau dicek dulu; sisanya (API Studio, unggah, chat, /media) diteruskan ke studio_api.H."""
    server_version = "reditor-kantor"

    def log_message(self, fmt, *args):
        pass

    def authed(self):
        q = parse_qs(urlparse(self.path).query)
        return q.get("t", [""])[0] == TOKEN or ST.H.authed(self)

    def send(self, code, body, ctype="application/json"):
        b = body if isinstance(body, bytes) else (json.dumps(body, ensure_ascii=False) if ctype == "application/json" else body).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype + ("; charset=utf-8" if "json" in ctype or "html" in ctype or "plain" in ctype else ""))
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            self.wfile.write(b)
        except (BrokenPipeError, ConnectionResetError):
            pass   # browser menutup koneksi duluan (pindah tab/reload); bukan error

    def do_GET(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        if u.path == "/" and q.get("t"):
            return super().do_GET()          # simpan cookie token lalu alihkan ke "/"
        if u.path in ("/", "/studio"):
            if not self.authed():
                return self.send(401, "Butuh token: buka link yang dicetak oleh `reditor kantor` (…/?t=TOKEN)", "text/plain")
            if u.path == "/studio":
                return self.serve_file(os.path.join(ROOT, "kantor", "studio.html"), "text/html; charset=utf-8")
            return self.send(200, PAGE, "text/html")
        if u.path in ("/api/status", "/api/log", "/api/stream") or u.path.startswith("/out/"):
            if not self.authed():
                return self.send(401, {"error": "butuh token"})
            if u.path == "/api/status":
                return self.send(200, status())
            if u.path == "/api/log":
                return self.send(200, read_log(q.get("f", [""])[0]))
            if u.path.startswith("/out/"):
                p = os.path.join(OUT, os.path.basename(u.path))
                if not os.path.isfile(p):
                    return self.send(404, {"error": "file tidak ada"})
                return self.serve_file(p, "video/mp4" if p.endswith(".mp4") else "application/json" if p.endswith(".json") else "text/plain; charset=utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            try:
                while True:
                    self.wfile.write(b"data: " + json.dumps(status(), ensure_ascii=False).encode() + b"\n\n")
                    self.wfile.flush()
                    time.sleep(2)
            except (BrokenPipeError, ConnectionResetError):
                return
        return super().do_GET()

    def do_POST(self):
        if urlparse(self.path).path != "/api/aksi":
            return super().do_POST()
        if not self.authed():
            return self.send(401, {"ok": False, "pesan": "token salah"})
        try:
            n = int(self.headers.get("Content-Length", 0))
            d = json.loads(self.rfile.read(min(n, 10000)) or b"{}")
            self.send(200, aksi(d))
        except (ValueError, json.JSONDecodeError) as e:
            self.send(400, {"ok": False, "pesan": f"permintaan tidak valid: {e}"})


def reaper():
    """Ambil status exit job yang selesai (cegah proses zombie walau tidak ada browser yang membuka WebUI)."""
    while True:
        with LOCK:
            for p in JOBS.values():
                p.poll()
        time.sleep(3)


def stop_old():
    """Matikan instance lama (pidfile) agar tidak ada konflik port / proses zombie."""
    if os.path.exists(PIDF):
        try:
            pid = int(open(PIDF).read().strip())
            cmd = open(f"/proc/{pid}/cmdline").read()
            if "webui.py" in cmd and pid != os.getpid():
                os.kill(pid, signal.SIGTERM)
                for _ in range(20):
                    time.sleep(0.1)
                    os.kill(pid, 0)
                os.kill(pid, signal.SIGKILL)
        except (ValueError, OSError, ProcessLookupError):
            pass


def main():
    global TOKEN
    if "--sekali" in sys.argv:
        print(json.dumps(status(), ensure_ascii=False, indent=1)); return
    TOKEN = token()
    ST.TOKEN = TOKEN
    stop_old()
    ThreadingHTTPServer.allow_reuse_address = True
    ThreadingHTTPServer.daemon_threads = True
    try:
        srv = ThreadingHTTPServer((HOST, PORT), H)
    except OSError as e:
        sys.exit(f"[webui] port {PORT} dipakai proses lain ({e}). Cek: ss -ltnp | grep {PORT}")
    open(PIDF, "w").write(str(os.getpid()))
    threading.Thread(target=reaper, daemon=True).start()

    def bye(*_):
        # job produksi sengaja dibiarkan berjalan (sesi sendiri); statusnya tetap terbaca dari .reditor-work/status/
        try:
            os.remove(PIDF)
        except OSError:
            pass
        os._exit(0)

    signal.signal(signal.SIGTERM, bye)
    signal.signal(signal.SIGINT, bye)
    print(f"reditor kantor: http://{'127.0.0.1' if HOST in ('0.0.0.0', '') else HOST}:{PORT}/?t={TOKEN}", flush=True)  # noqa: S104  # nosec B104 — hanya perbandingan untuk tampilan URL
    srv.serve_forever()


PAGE = r"""<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>reditor · Pantau</title><style>
:root{--bg:#0d1117;--panel:#161b22;--panel2:#1f2630;--line:#2d3642;--text:#e6edf3;--muted:#8b97a5;--acc:#E8C27A;--acc2:#4c8dff;--bad:#ff6b6b;--warn:#e3b341;--ok:#3fb950;--logbg:#05080c;--logtx:#cfd8e3;--r:12px}
@media (prefers-color-scheme:light){:root{--bg:#f4f5f7;--panel:#fff;--panel2:#eef0f3;--line:#d8dde3;--text:#1b1f24;--muted:#5f6b78;--acc:#a8761c;--acc2:#2f6fe0;--bad:#d1242f;--warn:#9a6700;--ok:#1a7f37}}
*{box-sizing:border-box}
html,body{margin:0;background:var(--bg);color:var(--text);font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
button,select,input{font:inherit;color:inherit}
button{background:var(--panel2);border:1px solid var(--line);border-radius:9px;padding:7px 12px;cursor:pointer;white-space:nowrap}
button:hover{border-color:var(--acc)}button:active{transform:scale(.98)}
button.pri{background:var(--acc);color:#1b1405;border-color:transparent;font-weight:600}
button.danger{color:var(--bad)}button.sm{padding:3px 9px;font-size:12px;border-radius:7px}
select,input[type=text]{background:var(--bg);border:1px solid var(--line);border-radius:9px;padding:7px 10px;max-width:100%}
label.ck{display:inline-flex;gap:5px;align-items:center;font-size:13px;color:var(--muted)}
.mono,code{font-family:"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace;font-size:12.5px}
header{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 16px;background:var(--panel);border-bottom:1px solid var(--line)}
header h1{font-size:17px;margin:0;letter-spacing:.3px}header h1 b{color:var(--acc)}
.seg{display:inline-flex;background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:3px}
.seg a{padding:5px 14px;border-radius:7px;color:var(--muted);text-decoration:none;font-size:14px;font-weight:600}
.seg a.on{background:var(--acc);color:#1b1405}
#conn{margin-left:auto;display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--muted)}
.dot{width:9px;height:9px;border-radius:50%;background:var(--muted);flex:none;display:inline-block}
.dot.run{background:var(--acc);animation:pulse 1s infinite}.dot.ok{background:var(--ok)}.dot.bad{background:var(--bad)}.dot.warn{background:var(--warn)}
@keyframes pulse{50%{opacity:.3}}
#sys{display:flex;gap:8px;flex-wrap:wrap;padding:12px 16px 0}
.stat{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:6px 12px;font-size:13px;flex:1;min-width:130px}
.stat small{display:block;color:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:.5px}
.stat b{font-size:15px}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr));gap:14px;padding:14px 16px calc(24px + env(safe-area-inset-bottom))}
.card{background:var(--panel);border:1px solid var(--line);border-radius:var(--r);padding:14px;min-width:0}
.card h2{font-size:15px;margin:0 0 12px;display:flex;align-items:center;gap:8px}.card h2 small{color:var(--muted);font-weight:400;font-size:12px}
.wide{grid-column:1/-1}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}.grow{flex:1;min-width:160px}
.muted{color:var(--muted);font-size:13px}.ok{color:var(--ok)}.w{color:var(--warn)}.e{color:var(--bad)}
.empty{color:var(--muted);font-size:13px;padding:8px 0}
.badge{display:inline-block;border-radius:20px;padding:1px 9px;font-size:12px;font-weight:600;background:var(--panel2);border:1px solid var(--line);color:var(--muted);white-space:nowrap}
.badge.ok{color:var(--ok);border-color:color-mix(in srgb,var(--ok) 40%,transparent);background:color-mix(in srgb,var(--ok) 12%,transparent)}
.badge.w{color:var(--warn);border-color:color-mix(in srgb,var(--warn) 40%,transparent);background:color-mix(in srgb,var(--warn) 12%,transparent)}
.badge.e{color:var(--bad);border-color:color-mix(in srgb,var(--bad) 40%,transparent);background:color-mix(in srgb,var(--bad) 12%,transparent)}
.item{padding:10px 0;border-top:1px solid var(--line)}.item:first-child{border-top:0;padding-top:0}
.item .hd{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.item .hd b{font-size:14px}.item .hd .t{margin-left:auto;font-size:12px;color:var(--muted)}
.bar{height:6px;background:var(--panel2);border-radius:3px;overflow:hidden;margin-top:6px}.bar i{display:block;height:100%;background:var(--acc);transition:width .4s}
.bar.ok i{background:var(--ok)}.bar.e i{background:var(--bad)}
.err{margin-top:6px;font-size:12px;color:var(--bad);background:color-mix(in srgb,var(--bad) 8%,transparent);border-radius:8px;padding:6px 8px;white-space:pre-wrap;word-break:break-word;max-height:110px;overflow:auto}
.agent{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;padding:8px 0;border-top:1px solid var(--line);align-items:start}.agent:first-child{border-top:0;padding-top:0}
.agent .dot{margin-top:6px}.agent .nm{font-weight:600;text-transform:capitalize}.agent .sum{font-size:13px;grid-column:2;word-break:break-word}
.note{font-size:12px;color:var(--warn);grid-column:2}.note.dir{color:var(--acc2)}
.tw{overflow-x:auto;-webkit-overflow-scrolling:touch}
table{width:100%;border-collapse:collapse;font-size:13px}
td,th{padding:6px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:middle}th{color:var(--muted);font-weight:500;font-size:12px}
td.cmd{max-width:420px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:var(--muted)}td.num{text-align:right;font-variant-numeric:tabular-nums}
.grp{margin-bottom:12px}.grp:last-child{margin-bottom:0}.grp h3{font-size:13px;margin:0 0 6px;display:flex;gap:6px;align-items:center}
.fl{display:flex;gap:8px;align-items:center;font-size:13px;padding:4px 0;border-top:1px dashed var(--line)}.fl:first-of-type{border-top:0}
.fl .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fl .s{color:var(--muted);font-size:12px;white-space:nowrap}
.metrics{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;margin-top:8px}
.metric{background:var(--panel2);border-radius:9px;padding:6px 10px}.metric small{display:block;color:var(--muted);font-size:11px}.metric b{font-size:14px;font-variant-numeric:tabular-nums}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.prev{display:grid;grid-template-columns:minmax(0,340px) 1fr;gap:16px;margin-top:10px}
@media (max-width:760px){.prev{grid-template-columns:1fr}}
.prev video{width:100%;max-height:70vh;background:#000;border-radius:10px;display:block}
.seo h3{font-size:12px;text-transform:uppercase;letter-spacing:.5px;color:var(--muted);margin:12px 0 6px}.seo h3:first-child{margin-top:0}
.seo .ln{display:flex;gap:8px;align-items:flex-start;padding:5px 0;border-top:1px dashed var(--line);font-size:14px}.seo .ln:first-of-type{border-top:0}.seo .ln span{flex:1}
#log{height:340px;overflow:auto;background:var(--logbg);color:var(--logtx);border-radius:10px;padding:10px;margin-top:10px;white-space:pre-wrap;word-break:break-word;font-size:12px}
#log .e{color:#ff8b8b}#log .w{color:#f0c76a}
#toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:var(--panel);border:1px solid var(--line);box-shadow:0 6px 20px rgba(0,0,0,.35);padding:10px 16px;border-radius:10px;z-index:40;display:none;max-width:90vw;font-size:14px;white-space:pre-wrap}
</style></head><body>
<header><h1><b>r</b>editor · Kantor</h1><nav class="seg"><a href="/" class="on">Pantau</a><a href="/studio">Studio</a></nav>
<span id="conn"><i class="dot run" id="cdot"></i><span id="ctx">menghubungkan…</span></span></header>
<div id="sys"></div>
<main>
<section class="card"><h2>Produksi</h2><div id="prod"></div>
<div class="row"><select id="slug" class="grow"></select><label class="ck"><input type="checkbox" id="paksa"> paksa</label><label class="ck"><input type="checkbox" id="galeri"> salin ke galeri</label>
<button class="pri" onclick="act({aksi:'render',slug:val('slug'),paksa:chk('paksa'),galeri:chk('galeri')})">▶ Render</button></div></section>
<section class="card"><h2>Pipeline agen</h2><div id="pipe"></div></section>
<section class="card wide"><h2>Proses aktif <small id="pcount"></small></h2><div class="tw"><table id="proc"></table></div></section>
<section class="card"><h2>Referensi YouTube</h2><div id="gaya"></div>
<div class="row"><input type="text" id="src" class="grow" placeholder="link video / shorts / playlist / channel, atau kata kunci"></div>
<div class="row"><input type="text" id="nm" class="grow" placeholder="nama profil (opsional)"><label class="ck">maks <select id="mx"><option>1</option><option>2</option><option selected>3</option><option>5</option></select></label>
<label class="ck"><input type="checkbox" id="akt" checked> aktifkan</label><label class="ck" title="Hermes membaca lembar frame lalu menulis skill gaya animasi"><input type="checkbox" id="skl" checked> skill animasi</label><button class="pri" onclick="act({aksi:'belajar',sumber:val('src'),nama:val('nm'),maks:val('mx'),aktifkan:chk('akt'),skill:chk('skl')})">Pelajari</button></div>
<div class="row"><select id="prof" class="grow"></select><button onclick="act({aksi:'aktifkan',slug:val('prof')})">Jadikan aktif</button></div></section>
<section class="card"><h2>Channel</h2><div id="ch"></div><div class="row"><button onclick="act({aksi:'sync'})">⟳ Sinkron channel YouTube</button></div></section>
<section class="card"><h2>Kesiapan aset</h2><div id="aset"></div></section>
<section class="card"><h2>QC audio-video</h2><div id="qc"></div></section>
<section class="card wide"><h2>Pratinjau &amp; SEO</h2><div class="row" style="margin-top:0"><select id="hasil" class="grow" onchange="draw()"></select></div><div id="prev"></div></section>
<section class="card wide"><h2>Log</h2><div class="row" style="margin-top:0"><select id="lf" onchange="loadLog()"></select><select id="lv" onchange="renderLog()"><option>ALL</option><option>INFO</option><option>WARN</option><option>ERROR</option></select>
<input type="text" id="lq" class="grow" placeholder="cari…" oninput="renderLog()"><label class="ck"><input type="checkbox" id="as" checked> auto-scroll</label><button onclick="copyErr()">Salin error</button></div>
<div id="log" class="mono"></div>
<div class="row"><button onclick="act({aksi:'bersih',mode:'sementara'})">Bersihkan file sementara</button><button class="danger" onclick="if(confirm('Hapus juga cache render & transkrip?'))act({aksi:'bersih',mode:'semua'})">Bersihkan semua cache</button></div></section>
</main><div id="toast"></div><script>
let S=null,LOG=[],TT;const $=i=>document.getElementById(i),val=i=>$(i).value,chk=i=>$(i).checked;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const f=(v,u='')=>v==null||v===''||Number.isNaN(v)?'–':esc(v)+u;
const dur=s=>s==null?'-':s<60?Math.round(s)+'d':s<3600?Math.floor(s/60)+'m '+Math.round(s%60)+'d':Math.floor(s/3600)+'j '+Math.floor(s%3600/60)+'m';
const ago=t=>t?dur(Date.now()/1000-t)+' lalu':'-';
const stCls=s=>/gagal|terhenti|batal/.test(s||'')?'e':/selesai/.test(s||'')?'ok':s?'w':'';
function opts(el,arr,keep){const v=$(el).value,h=arr.map(x=>`<option>${esc(x)}</option>`).join('');if($(el).dataset.h===h)return;$(el).dataset.h=h;$(el).innerHTML=h;if(keep&&arr.includes(v))$(el).value=v}
function toast(t,ms=3500){const e=$('toast');e.textContent=t;e.style.display='block';clearTimeout(TT);TT=setTimeout(()=>e.style.display='none',ms)}
async function act(d){toast('…');try{const r=await fetch('/api/aksi',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)});const j=await r.json();toast((j.ok===false?'✗ ':'✓ ')+(j.pesan||JSON.stringify(j)),6000)}catch(e){toast('gagal: '+e,6000)}}
function draw(){if(!S)return;const s=S.sistem,ramUsed=s.ram_total_mb?Math.round(100-100*s.ram_avail_mb/s.ram_total_mb):0;
$('sys').innerHTML=`<div class="stat"><small>Beban CPU</small><b>${s.load[0]}</b> <span class="muted">/ ${s.cpu} inti · ${s.load.slice(1).join(' ')}</span></div>
<div class="stat"><small>RAM terpakai</small><b>${ramUsed}%</b> <span class="muted">bebas ${s.ram_avail_mb} MB</span><div class="bar ${ramUsed>85?'e':''}"><i style="width:${ramUsed}%"></i></div></div>
<div class="stat"><small>Disk bebas</small><b>${s.disk_free_gb} GB</b></div><div class="stat"><small>Proses dipantau</small><b>${S.proses.length}</b></div>`;
$('prod').innerHTML=S.produksi.map(p=>{const pr=Math.max(0,Math.min(100,p.progress||0)),st=p.stage||'-',c=stCls(st);
return `<div class="item"><div class="hd"><b>${esc(p.nama)}</b><span class="badge ${c}">${esc(st)}</span>${p.frame?`<span class="muted">frame ${p.frame}/${p.frames}</span>`:''}${p.eta!=null&&st=='render'?`<span class="muted">ETA ${dur(p.eta)}</span>`:''}<span class="t">${ago(p.updated)}</span></div>
<div class="bar ${c}"><i style="width:${pr}%"></i></div>${p.error?`<div class="err mono">${esc(String(p.error).slice(0,600))}</div>`:''}${(p.gagal||[]).length?`<div class="w" style="font-size:13px;margin-top:4px">QC gagal: ${esc(p.gagal.join(', '))}</div>`:''}</div>`}).join('')||'<div class="empty">Belum ada produksi.</div>';
opts('slug',S.aset.proyek.map(p=>p.slug),true);
$('pipe').innerHTML=S.pipeline.map(p=>{const d=p.status=='gagal'?'bad':p.status=='jalan'?'run':p.status?'ok':'';
return `<div class="agent"><i class="dot ${d}"></i><div><span class="nm">${esc(p.agen)}</span> <span class="muted">· ${p.status?esc(p.status)+' · '+ago(p.waktu)+(p.durasi_dtk?' · '+dur(p.durasi_dtk):''):'belum mulai'}</span></div>
${p.ringkasan?`<div class="sum">${esc(p.ringkasan)}</div>`:''}${(p.arahan||[]).map(m=>`<div class="note dir">➜ ${esc(m)}</div>`).join('')}${(p.menunggu||[]).map(m=>`<div class="note">⏳ ${esc(m)}</div>`).join('')}</div>`}).join('');
$('pcount').textContent=S.proses.length?`${S.proses.length} proses`:'';
$('proc').innerHTML=S.proses.length?'<tr><th>PID</th><th>nama</th><th class="num">CPU%</th><th class="num">RAM MB</th><th>uptime</th><th>perintah</th><th></th></tr>'+S.proses.map(p=>`<tr><td class="mono">${p.pid}</td><td><span class="badge">${esc(p.nama)}</span></td><td class="num">${p.cpu}</td><td class="num">${p.ram_mb}</td><td>${dur(p.uptime)}</td><td class="cmd mono" title="${esc(p.cmd)}">${esc(p.cmd)}</td><td><button class="sm danger" onclick="if(confirm('Matikan PID ${p.pid}?'))act({aksi:'kill',pid:${p.pid}})">stop</button></td></tr>`).join(''):'<tr><td class="empty">Tidak ada proses produksi berjalan.</td></tr>';
const g=S.gaya;$('gaya').innerHTML=`<div>Gaya aktif: <span class="badge ok">${esc(g.aktif||'bawaan')}</span></div>${g.pacing?`<div class="muted" style="margin-top:4px">shot target ${g.pacing.targetCutSec} dtk · diam maks ${g.pacing.maxStaticSec} dtk</div>`:''}${g.anim?`<div class="muted" style="margin-top:4px">animasi ${esc(g.anim.energy)} · transisi ${esc(g.anim.transition.kind)}${g.skill?` · skill <code>${esc(g.skill)}</code>`:''}</div>`:''}${g.belajar?`<div class="muted" style="margin-top:4px">${esc(g.belajar.pesan)} (${ago(g.belajar.waktu)})</div>`:''}`;opts('prof',g.profil,true);
const c=S.channel;$('ch').innerHTML=c?`<div><b>${esc(c.nama)}</b> <span class="muted">· data ${esc(c.diambil)}</span></div><div class="metrics"><div class="metric"><small>Subscriber</small><b>${f(c.subscriber)}</b></div><div class="metric"><small>Video</small><b>${f(c.video)}</b></div><div class="metric"><small>Median views Shorts</small><b>${f(c.short.median_views)}</b></div><div class="metric"><small>Unggah terakhir</small><b>${f(c.jadwal)}</b></div></div>`:'<div class="empty">Belum disinkron.</div>';
const A=S.aset;$('aset').innerHTML=['VO','VO/olahan','raw-footage','Musik'].map(k=>`<div class="grp"><h3>${k} <span class="badge">${A[k].length}</span></h3>${A[k].length?A[k].map(x=>`<div class="fl"><i class="dot ${x.ok?'ok':'bad'}"></i><span class="n" title="${esc(x.file)}">${esc(x.file)}</span><span class="s">${f(x.durasi,' dtk')}${x.video?' · '+esc(x.video):''}${x.audio?' · '+esc(x.audio):''} · ${x.mb} MB</span></div>`).join(''):'<div class="empty" style="padding:0">kosong</div>'}</div>`).join('')+
`<div class="grp"><h3>Proyek <span class="badge">${A.proyek.length}</span></h3>${A.proyek.map(p=>`<div class="fl"><span class="n"><b>${esc(p.slug)}</b> <span class="muted">${esc(p.komposisi)}</span></span><span class="badge ${p.vo_ada?'ok':'e'}">VO ${p.vo_ada?'✓':'✗'}</span><span class="badge ${p.naskah_ada?'ok':'e'}">naskah ${p.naskah_ada?'✓':'✗'}</span></div>`).join('')||'<div class="empty" style="padding:0">belum ada</div>'}</div>`;
$('qc').innerHTML=S.hasil.map(h=>{const q=h.qc||{},a=q.audioQC||{},m=a.master||{},mu=a.music||{},L=Object.entries(q.lulus||{}),ok=L.length&&L.every(([,v])=>v);
return `<div class="item"><div class="hd"><b>${esc(h.slug)}</b><span class="badge ${ok?'ok':'e'}">${ok?'LULUS':'BELUM LULUS'}</span><span class="t">${f(q.resolusi)} · ${f(q.durasi,' dtk')} · ${f(q.ukuranMB,' MB')}</span></div>
<div class="metrics"><div class="metric"><small>Loudness</small><b>${f(m.I,' LUFS')}</b></div><div class="metric"><small>True peak</small><b>${f(m.TP,' dBTP')}</b></div><div class="metric"><small>VO − musik (bicara)</small><b>${f(mu.vo_minus_music_saat_bicara_db,' dB')}</b></div><div class="metric"><small>Pita 1–4 kHz</small><b>${f(mu.vo_minus_music_pita_1_4kHz_saat_bicara_db,' dB')}</b></div>
<div class="metric"><small>Musik saat jeda</small><b>${mu.musik_saat_jeda_di_bawah_level_bicara_db!=null?'−'+f(mu.musik_saat_jeda_di_bawah_level_bicara_db,' dB'):'–'}</b></div><div class="metric"><small>Ducking</small><b>${f(mu.kedalaman_ducking_db,' dB')}</b></div><div class="metric"><small>Perubahan visual</small><b>${f(q.ritme?.perubahanVisual)}</b></div><div class="metric"><small>Diam terlama</small><b>${f(q.ritme?.jedaTerlamaDtk,' dtk')}</b></div><div class="metric"><small>Drift A/V</small><b>${f(q.driftAV_dtk,' dtk')}</b></div></div>
<div class="chips">${L.map(([k,v])=>`<span class="badge ${v?'ok':'e'}">${v?'✓':'✗'} ${esc(k)}</span>`).join('')}</div></div>`}).join('')||'<div class="empty">Belum ada hasil.</div>';
opts('hasil',S.hasil.map(h=>h.slug),true);const h=S.hasil.find(x=>x.slug==val('hasil'));
if(!h){$('prev').innerHTML='<div class="empty">Belum ada video jadi.</div>';$('prev').dataset.k=''}
else{const k=h.slug+(h.qc?.durasi||'')+(h.qc?.ukuranMB||'');if($('prev').dataset.k!==k){$('prev').dataset.k=k;const s=h.seo||{},cb=t=>`<button class="sm" onclick="cp(this.dataset.t)" data-t="${esc(t)}">salin</button>`;
$('prev').innerHTML=`<div class="prev"><div>${h.video?`<video controls playsinline preload="metadata" src="${h.video}?t=${Date.now()}"></video><div class="row"><a href="${h.video}" download><button class="sm">⬇ Unduh MP4</button></a>${Object.values(h.qc?.lulus||{x:false}).every(v=>v)?'':'<span class="badge e">QC belum lulus</span>'}</div>`:'<div class="empty">File video tidak ada.</div>'}</div><div class="seo">
<h3>Judul</h3>${(s.judul||[]).map(t=>`<div class="ln"><span>${esc(t)}</span>${cb(t)}</div>`).join('')||'<div class="empty">–</div>'}
<h3>Thumbnail</h3><div>${esc(s.thumbnail?.konsep||'–')}</div>${(s.thumbnail?.teks||[]).length?`<div class="muted">teks: ${esc(s.thumbnail.teks.join(' / '))}</div>`:''}
<h3>Hook 3 detik</h3><div>${esc(s.hook3dtk?.evaluasi||'–')}</div>
<h3>Deskripsi ${cb((s.deskripsi||'')+'\n\n'+(s.hashtags||[]).join(' '))}</h3><div class="muted" style="white-space:pre-wrap;max-height:160px;overflow:auto">${esc(s.deskripsi||'–')}</div>
<h3>Tag ${cb((s.tags||[]).join(', '))}</h3><div class="chips" style="margin-top:0">${(s.tags||[]).map(t=>`<span class="badge">${esc(t)}</span>`).join('')}</div></div></div>`}}
const first=!val('lf');opts('lf',S.logs,true);if(first&&val('lf'))loadLog()}
function cp(t){const ok=()=>toast('✓ disalin');navigator.clipboard?.writeText(t).then(ok,fb)||fb();function fb(){const a=document.createElement('textarea');a.value=t;document.body.append(a);a.select();document.execCommand('copy');a.remove();ok()}}
async function loadLog(){if(!val('lf'))return;try{LOG=await (await fetch('/api/log?f='+encodeURIComponent(val('lf')))).json();renderLog()}catch(e){}}
function renderLog(){const lv=val('lv'),q=val('lq').toLowerCase(),L=LOG.filter(l=>(lv=='ALL'||l.lvl==lv)&&(!q||l.t.toLowerCase().includes(q)));$('log').innerHTML=L.length?L.map(l=>`<div class="${l.lvl=='ERROR'?'e':l.lvl=='WARN'?'w':''}">${esc(l.t)}</div>`).join(''):'<span style="opacity:.6">(log kosong)</span>';if(chk('as'))$('log').scrollTop=1e9}
function copyErr(){cp(LOG.filter(l=>l.lvl=='ERROR').map(l=>l.t).join('\n')||'(tidak ada error)')}
function conn(t,c){$('ctx').textContent=t;$('cdot').className='dot '+c}
function connect(){const es=new EventSource('/api/stream');es.onmessage=e=>{S=JSON.parse(e.data);conn('live','ok');draw()};es.onerror=()=>{conn('terputus, mencoba lagi…','bad');es.close();if(!S)fetch('/api/status').then(r=>r.json()).then(j=>{if(!S){S=j;draw()}}).catch(()=>{});setTimeout(connect,3000)}}
connect();setInterval(loadLog,4000);</script></body></html>"""

if __name__ == "__main__":
    main()
