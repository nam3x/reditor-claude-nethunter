#!/usr/bin/env python3
"""webui.py — pusat pantau & kendali produksi (stdlib, tanpa animasi berat). `reditor kantor` -> http://127.0.0.1:5173/?t=<token>

Pantau (live lewat SSE tiap 2 dtk): proses (PID, CPU, RAM, uptime) claude/gemini/ffmpeg/node/remotion/whisper/python,
progres produksi (frame, %, ETA), papan 6 tahap (Ide->SFX + Kepala), kesiapan aset (durasi & spesifikasi VO/footage/musik),
QC audio-video (LUFS, dBTP, VO vs musik, resolusi, ukuran), pratinjau out/<slug>.mp4 + paket SEO (tombol salin).
Kendali (POST /api/aksi, butuh token): render proyek, matikan proses macet, bersihkan file sementara, sinkron channel,
pelajari referensi YouTube, aktifkan profil gaya. Log viewer: filter level, cari, auto-scroll, salin error.
Lingkungan: REDITOR_WEBUI_PORT (5173), REDITOR_WEBUI_HOST (127.0.0.1; pakai 0.0.0.0 untuk dibuka dari perangkat lain).
"""
import glob, json, os, re, secrets, shutil, signal, subprocess, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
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
    """Nama proses dari program yang dijalankan (bukan dari path folder, yang bisa memuat kata 'claude')."""
    toks = args.split()
    if not toks:
        return None
    exe = os.path.basename(toks[0]).lower()
    rest = " ".join(os.path.basename(t) for t in toks[1:4]).lower()
    if exe in ("ffmpeg", "ffprobe", "yt-dlp", "gemini"):
        return exe
    if exe.startswith("python"):
        return "whisper" if re.search(r"transcribe|whisper", rest) else "python"
    if exe == "node" or exe.endswith("/node"):
        if "claude" in rest or "claude-code" in args:
            return "claude"
        return "remotion" if "remotion" in args else "node"
    if exe == "claude":
        return "claude"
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
    bel = jload(os.path.join(WORK, "status", "belajar.json"))
    return {"aktif": act.get("slug"), "ringkas": act.get("ringkas"), "pacing": act.get("pacing"), "profil": prof, "belajar": bel}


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
            + glob.glob(os.path.join(WORK, "*", "*.part.mp4")) + glob.glob("/tmp/shot_berita_profile"):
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
        return spawn("belajar", cmd)
    if a == "aktifkan":
        p = subprocess.run([py, "kantor/yt_reference_learner.py", "--aktif", re.sub(r"[^\w-]", "", d.get("slug", ""))], cwd=ROOT, capture_output=True, text=True)
        return {"ok": p.returncode == 0, "pesan": (p.stdout + p.stderr).strip()[-300:]}
    return {"ok": False, "pesan": f"aksi tidak dikenal: {a}"}


# ------------------------------------------------------------------ HTTP
class H(BaseHTTPRequestHandler):
    server_version = "reditor-kantor"

    def log_message(self, fmt, *args):
        pass

    def authed(self):
        q = parse_qs(urlparse(self.path).query)
        ck = self.headers.get("Cookie", "")
        return q.get("t", [""])[0] == TOKEN or f"kt={TOKEN}" in ck or self.headers.get("X-Token") == TOKEN

    def send(self, code, body, ctype="application/json", extra=None):
        b = body if isinstance(body, bytes) else (json.dumps(body, ensure_ascii=False) if ctype == "application/json" else body).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype + ("; charset=utf-8" if "json" in ctype or "html" in ctype else ""))
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        u = urlparse(self.path)
        if not self.authed():
            return self.send(401, "Butuh token: buka link dari `reditor kantor` (…/?t=TOKEN)", "text/plain")
        q = parse_qs(u.query)
        if u.path == "/":
            return self.send(200, PAGE, "text/html", {"Set-Cookie": f"kt={TOKEN}; HttpOnly; SameSite=Strict; Path=/"})
        if u.path == "/api/status":
            return self.send(200, status())
        if u.path == "/api/log":
            return self.send(200, read_log(q.get("f", [""])[0]))
        if u.path == "/api/stream":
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
        if u.path.startswith("/out/"):
            return self.file(os.path.join(OUT, os.path.basename(u.path)))
        self.send(404, {"error": "tidak ada"})

    def file(self, p):
        if not os.path.isfile(p):
            return self.send(404, {"error": "file tidak ada"})
        size = os.path.getsize(p)
        ctype = "video/mp4" if p.endswith(".mp4") else "application/json" if p.endswith(".json") else "text/plain"
        rng = self.headers.get("Range")
        a, b = 0, size - 1
        if rng and (m := re.match(r"bytes=(\d*)-(\d*)", rng)):
            a = int(m.group(1) or 0)
            b = int(m.group(2)) if m.group(2) else min(size - 1, a + 4 * 1024 * 1024)
        self.send_response(206 if rng else 200)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(b - a + 1))
        if rng:
            self.send_header("Content-Range", f"bytes {a}-{b}/{size}")
        self.end_headers()
        with open(p, "rb") as f:
            f.seek(a)
            left = b - a + 1
            try:
                while left > 0:
                    chunk = f.read(min(256 * 1024, left))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    left -= len(chunk)
            except (BrokenPipeError, ConnectionResetError):
                pass

    def do_POST(self):
        if not self.authed():
            return self.send(401, {"ok": False, "pesan": "token salah"})
        if urlparse(self.path).path != "/api/aksi":
            return self.send(404, {"error": "tidak ada"})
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
    print(f"reditor kantor: http://{'127.0.0.1' if HOST in ('0.0.0.0', '') else HOST}:{PORT}/?t={TOKEN}", flush=True)
    srv.serve_forever()


PAGE = r"""<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Kantor reditor</title><style>
:root{--bg:#0d1117;--p:#161b22;--b:#30363d;--t:#e6edf3;--m:#8b949e;--ok:#3fb950;--w:#d29922;--e:#f85149;--a:#58a6ff}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--t);font:13px/1.45 ui-monospace,"DejaVu Sans Mono",monospace}
header{padding:10px 14px;border-bottom:1px solid var(--b);display:flex;gap:14px;flex-wrap:wrap;align-items:center}
h1{font-size:15px;margin:0}h2{font-size:13px;margin:0 0 8px;color:var(--a)}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:10px;padding:10px}
section{background:var(--p);border:1px solid var(--b);border-radius:6px;padding:10px;min-width:0}table{width:100%;border-collapse:collapse}
td,th{padding:3px 5px;border-bottom:1px solid var(--b);text-align:left;vertical-align:top;overflow-wrap:anywhere}th{color:var(--m);font-weight:400}
.ok{color:var(--ok)}.w{color:var(--w)}.e{color:var(--e)}.m{color:var(--m)}button,select,input{background:#21262d;color:var(--t);border:1px solid var(--b);border-radius:4px;padding:5px 8px;font:inherit}
button{cursor:pointer}button:hover{border-color:var(--a)}.bar{height:8px;background:#21262d;border-radius:4px;overflow:hidden}.bar i{display:block;height:100%;background:var(--a)}
#log{height:300px;overflow:auto;background:#010409;border:1px solid var(--b);padding:6px;white-space:pre-wrap;font-size:12px}.wide{grid-column:1/-1}
video{width:100%;max-height:420px;background:#000}.row{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:4px 0}input[type=text]{flex:1;min-width:180px}
#msg{color:var(--w)}</style></head><body>
<header><h1>Kantor reditor</h1><span id="sys" class="m"></span><span id="conn" class="m">menghubungkan…</span><span id="msg"></span></header>
<main>
<section><h2>Produksi</h2><div id="prod"></div><div class="row"><select id="slug"></select><label><input type="checkbox" id="paksa"> paksa</label>
<label><input type="checkbox" id="galeri"> salin ke galeri</label><button onclick="act({aksi:'render',slug:val('slug'),paksa:chk('paksa'),galeri:chk('galeri')})">Render</button></div></section>
<section><h2>Pipeline agen</h2><table id="pipe"></table></section>
<section class="wide"><h2>Proses aktif</h2><table id="proc"></table></section>
<section><h2>Referensi YouTube</h2><div class="row"><input type="text" id="src" placeholder="link video / shorts / playlist / channel, atau kata kunci"></div>
<div class="row"><input type="text" id="nm" placeholder="nama profil (opsional)" style="max-width:180px"><select id="mx"><option>1</option><option>2</option><option selected>3</option><option>5</option></select>
<label><input type="checkbox" id="akt" checked> aktifkan</label><button onclick="act({aksi:'belajar',sumber:val('src'),nama:val('nm'),maks:val('mx'),aktifkan:chk('akt')})">Pelajari Referensi</button></div>
<div id="gaya"></div><div class="row"><select id="prof"></select><button onclick="act({aksi:'aktifkan',slug:val('prof')})">Jadikan aktif</button></div></section>
<section><h2>Channel</h2><div id="ch"></div><div class="row"><button onclick="act({aksi:'sync'})">Sinkron channel YouTube</button></div></section>
<section><h2>Kesiapan aset</h2><div id="aset"></div></section>
<section><h2>QC audio-video</h2><div id="qc"></div></section>
<section class="wide"><h2>Pratinjau & SEO</h2><div class="row"><select id="hasil" onchange="draw()"></select></div><div id="prev"></div></section>
<section class="wide"><h2>Log</h2><div class="row"><select id="lf" onchange="loadLog()"></select><select id="lv" onchange="renderLog()"><option>ALL</option><option>INFO</option><option>WARN</option><option>ERROR</option></select>
<input type="text" id="lq" placeholder="cari…" oninput="renderLog()"><label><input type="checkbox" id="as" checked> auto-scroll</label><button onclick="copyErr()">Salin error</button>
<button onclick="act({aksi:'bersih',mode:'sementara'})">Bersihkan file sementara</button><button onclick="if(confirm('Hapus juga cache render & transkrip?'))act({aksi:'bersih',mode:'semua'})">Bersihkan semua cache</button></div><div id="log"></div></section>
</main><script>
let S=null,LOG=[];const $=i=>document.getElementById(i),val=i=>$(i).value,chk=i=>$(i).checked;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const dur=s=>s==null?'-':s<60?Math.round(s)+'d':s<3600?Math.floor(s/60)+'m'+Math.round(s%60)+'d':Math.floor(s/3600)+'j'+Math.floor(s%3600/60)+'m';
const ago=t=>t?dur(Date.now()/1000-t)+' lalu':'-';
function opts(el,arr,keep){const v=$(el).value;$(el).innerHTML=arr.map(x=>`<option>${esc(x)}</option>`).join('');if(keep&&arr.includes(v))$(el).value=v}
async function act(d){$('msg').textContent='…';try{const r=await fetch('/api/aksi',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)});const j=await r.json();$('msg').textContent=j.pesan||JSON.stringify(j)}catch(e){$('msg').textContent='gagal: '+e}}
function draw(){if(!S)return;const s=S.sistem;$('sys').textContent=`load ${s.load.join(' ')} · ${s.cpu} CPU · RAM bebas ${s.ram_avail_mb}/${s.ram_total_mb} MB · disk ${s.disk_free_gb} GB`;
$('prod').innerHTML=S.produksi.map(p=>{const pr=p.progress||0;const st=p.stage||'-';const c=/gagal|terhenti|batal/.test(st)?'e':/selesai/.test(st)?'ok':'w';
return `<div><b>${esc(p.nama)}</b> <span class="${c}">${esc(st)}</span> ${p.frame?`frame ${p.frame}/${p.frames}`:''} ${p.eta!=null&&st=='render'?'ETA '+dur(p.eta):''} <span class="m">${ago(p.updated)}</span>
<div class="bar"><i style="width:${pr}%"></i></div>${p.error?`<div class="e">${esc(p.error).slice(0,400)}</div>`:''}${(p.gagal||[]).length?`<div class="w">QC: ${esc(p.gagal.join(', '))}</div>`:''}</div>`}).join('')||'<span class="m">belum ada produksi</span>';
opts('slug',S.aset.proyek.map(p=>p.slug),true);
$('pipe').innerHTML='<tr><th>tahap</th><th>status</th><th>ringkasan</th><th>waktu</th></tr>'+S.pipeline.map(p=>`<tr><td>${p.agen}</td><td class="${p.status=='gagal'?'e':p.status=='jalan'?'w':p.status?'ok':'m'}">${p.status||'-'}</td><td>${esc(p.ringkasan||'')}${(p.menunggu||[]).map(m=>`<div class="w">! ${esc(m)}</div>`).join('')}</td><td class="m">${ago(p.waktu)}${p.durasi_dtk!=null?'<br>'+dur(p.durasi_dtk):''}</td></tr>`).join('');
$('proc').innerHTML='<tr><th>PID</th><th>nama</th><th>CPU%</th><th>RAM MB</th><th>uptime</th><th>perintah</th><th></th></tr>'+S.proses.map(p=>`<tr><td>${p.pid}</td><td>${p.nama}</td><td>${p.cpu}</td><td>${p.ram_mb}</td><td>${dur(p.uptime)}</td><td class="m">${esc(p.cmd)}</td><td><button onclick="if(confirm('Matikan PID ${p.pid}?'))act({aksi:'kill',pid:${p.pid}})">stop</button></td></tr>`).join('');
const g=S.gaya;$('gaya').innerHTML=`aktif: <b>${esc(g.aktif||'-')}</b>${g.pacing?` · shot target ${g.pacing.targetCutSec}s, diam maks ${g.pacing.maxStaticSec}s`:''}${g.belajar?`<div class="m">${esc(g.belajar.pesan)} (${ago(g.belajar.waktu)})</div>`:''}`;opts('prof',g.profil,true);
const c=S.channel;$('ch').innerHTML=c?`${esc(c.nama)} · ${c.subscriber} subscriber · ${c.video} video · median Shorts ${c.short.median_views} views · unggah terakhir ${esc(c.jadwal)} <span class="m">(data ${esc(c.diambil)})</span>`:'<span class="m">belum disinkron</span>';
const A=S.aset;$('aset').innerHTML=['VO','VO/olahan','raw-footage','Musik'].map(k=>`<div><b>${k}</b> ${A[k].length?A[k].map(f=>`<div class="${f.ok?'':'e'}">${esc(f.file)} · ${f.durasi??'?'}s · ${f.video||''} ${f.audio||''} · ${f.mb} MB</div>`).join(''):'<span class="m">kosong</span>'}</div>`).join('')+
'<div><b>Proyek</b>'+A.proyek.map(p=>`<div>${esc(p.slug)} · ${esc(p.komposisi)} · VO <span class="${p.vo_ada?'ok':'e'}">${p.vo_ada?'ada':'TIDAK ADA'}</span> · naskah <span class="${p.naskah_ada?'ok':'e'}">${p.naskah_ada?'ada':'TIDAK ADA'}</span></div>`).join('')+'</div>';
$('qc').innerHTML=S.hasil.map(h=>{const q=h.qc||{},a=(q.audioQC||{}),m=a.master||{},mu=a.music||{};return `<div><b>${esc(h.slug)}</b> ${q.resolusi} · ${q.durasi}s · ${q.ukuranMB} MB · ${m.I} LUFS / ${m.TP} dBTP<br>VO−musik saat bicara ${mu.vo_minus_music_saat_bicara_db} dB · pita 1–4 kHz ${mu.vo_minus_music_pita_1_4kHz_saat_bicara_db} dB · musik di jeda −${mu.musik_saat_jeda_di_bawah_level_bicara_db} dB · ducking ${mu.kedalaman_ducking_db} dB<br>ritme: ${q.ritme?.perubahanVisual} perubahan, diam terlama ${q.ritme?.jedaTerlamaDtk}s · drift ${q.driftAV_dtk}s
<div>${Object.entries(q.lulus||{}).map(([k,v])=>`<span class="${v?'ok':'e'}">${v?'✓':'✗'} ${esc(k)}</span>`).join(' · ')}</div></div>`}).join('<hr>')||'<span class="m">belum ada hasil</span>';
opts('hasil',S.hasil.map(h=>h.slug),true);const h=S.hasil.find(x=>x.slug==val('hasil'));if(h){const cur=$('prev').dataset.k,k=h.slug+(h.qc?.durasi||'');if(cur!==k){$('prev').dataset.k=k;const s=h.seo||{};
$('prev').innerHTML=(h.video?`<video controls preload="metadata" src="${h.video}?t=${Date.now()}"></video>`:'')+`<div><b>Judul</b>${(s.judul||[]).map(t=>`<div class="row">${esc(t)} <button onclick="cp(this.dataset.t)" data-t="${esc(t)}">salin</button></div>`).join('')}</div>
<div><b>Thumbnail</b> ${esc(s.thumbnail?.konsep||'')} <span class="m">${esc((s.thumbnail?.teks||[]).join(' / '))}</span></div><div><b>Hook</b> ${esc(s.hook3dtk?.evaluasi||'')}</div>
<div class="row"><b>Deskripsi</b><button onclick="cp(this.dataset.t)" data-t="${esc((s.deskripsi||'')+'\n\n'+(s.hashtags||[]).join(' '))}">salin</button></div><div class="row"><b>Tag</b> ${esc((s.tags||[]).join(', '))}<button onclick="cp(this.dataset.t)" data-t="${esc((s.tags||[]).join(', '))}">salin</button></div>`}}
opts('lf',S.logs,true);}
function cp(t){navigator.clipboard?.writeText(t).then(()=>$('msg').textContent='disalin',()=>{const a=document.createElement('textarea');a.value=t;document.body.append(a);a.select();document.execCommand('copy');a.remove();$('msg').textContent='disalin'})}
async function loadLog(){if(!val('lf'))return;LOG=await (await fetch('/api/log?f='+encodeURIComponent(val('lf')))).json();renderLog()}
function renderLog(){const lv=val('lv'),q=val('lq').toLowerCase();$('log').innerHTML=LOG.filter(l=>(lv=='ALL'||l.lvl==lv)&&(!q||l.t.toLowerCase().includes(q))).map(l=>`<div class="${l.lvl=='ERROR'?'e':l.lvl=='WARN'?'w':''}">${esc(l.t)}</div>`).join('');if(chk('as'))$('log').scrollTop=1e9}
function copyErr(){cp(LOG.filter(l=>l.lvl=='ERROR').map(l=>l.t).join('\n')||'(tidak ada error)')}
function connect(){const es=new EventSource('/api/stream');es.onmessage=e=>{S=JSON.parse(e.data);$('conn').textContent='live';draw()};es.onerror=()=>{$('conn').textContent='terputus, mencoba lagi…';es.close();setTimeout(connect,3000)}}
connect();setInterval(loadLog,4000);</script></body></html>"""

if __name__ == "__main__":
    main()
