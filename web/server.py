#!/usr/bin/env python3
"""
reditor web — antarmuka web lokal untuk reditor (jalan di chroot NetHunter, dibuka dari browser HP).

  python3 web/server.py [--host 127.0.0.1] [--port 8787]      (atau: reditor web)

Fitur: unggah bahan ke raw-footage/ referensi/ VO/ Musik/ VFX/, edit manifest/plan/edit.json,
pratinjau frame (remotion still) & hasil render, jalankan perintah reditor sebagai job latar,
dan chat dengan Claude Code (claude -p, sesi bisa dilanjutkan) di folder proyek yang sama.

Keamanan: hanya stdlib; default hanya 127.0.0.1. Semua API butuh token (cookie) — link berisi token
dicetak saat server mulai. Akses file dibatasi ke folder yang di-whitelist; hapus = pindah ke tempat sampah.
"""
import argparse, json, os, re, secrets, shutil, signal, subprocess, sys, threading, time, uuid
from http import cookies
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, "web")
STATE = os.path.join(ROOT, ".reditor-web")
STUDIO = os.path.join(ROOT, "studio")
REDITOR = os.path.join(ROOT, "bin", "reditor")
for d in ("jobs", "trash", "backup", "thumbs"):
    os.makedirs(os.path.join(STATE, d), exist_ok=True)

UPLOAD_DIRS = ["raw-footage", "referensi", "VO", "Musik", "VFX"]
MEDIA_ROOTS = UPLOAD_DIRS + ["studio/out", "out", "analisis", "studio/public"]
OUTPUT_DIRS = ["studio/out", "out", "analisis"]
EDITABLE = ["studio/manifest.json", "plan.json", "edit.json", "studio/sfx_cues.json",
            "studio/transcript.json", "studio/src/theme.ts"]
MEDIA_EXT = {".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".mkv": "video/x-matroska",
             ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp",
             ".gif": "image/gif", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4",
             ".aac": "audio/aac", ".ogg": "audio/ogg", ".json": "application/json", ".txt": "text/plain; charset=utf-8",
             ".log": "text/plain; charset=utf-8", ".cube": "text/plain; charset=utf-8"}
COMPS = ["ShortVertical", "MainStory", "HighlightVertical", "ShortsBeat"]

TOKEN_FILE = os.path.join(STATE, "token")
if not os.path.exists(TOKEN_FILE):
    with open(TOKEN_FILE, "w") as f:
        f.write(secrets.token_urlsafe(18))
    os.chmod(TOKEN_FILE, 0o600)
TOKEN = open(TOKEN_FILE).read().strip()

CLAUDE_BIN = shutil.which("claude") or os.path.expanduser("~/.local/bin/claude")
CLAUDE_SYS = (
    "Pengguna mengobrol lewat antarmuka web lokal reditor (web/server.py) dari browser HP, bukan terminal. "
    "Ia tidak bisa menjawab prompt izin atau AskUserQuestion: bila butuh keputusan, tulis pertanyaan singkat "
    "dengan pilihan bernomor di jawabanmu lalu berhenti. Bahan yang diunggah ada di raw-footage/ referensi/ VO/ "
    "Musik/ VFX/; hasil render di studio/out/ tampil otomatis di tab Pratinjau. Render panjang jalankan di latar "
    "(nohup ... &) dan sebutkan file log-nya. Jawab ringkas dalam Bahasa Indonesia.")
CLAUDE_MODES = ["auto", "acceptEdits", "plan", "bypassPermissions"]

LOCK = threading.Lock()
JOBS = {}      # id -> dict(proc, log, action, label, started, ended, code)
RUNS = {}      # id -> dict(proc, events, done)
SESSION_FILE = os.path.join(STATE, "claude_session")
CHAT_LOG = os.path.join(STATE, "chat.jsonl")


# ---------- util ----------
def safe_rel(rel, roots):
    """Path relatif aman di dalam ROOT dan di bawah salah satu roots; None bila tidak."""
    rel = (rel or "").replace("\\", "/").lstrip("/")
    full = os.path.realpath(os.path.join(ROOT, rel))
    for r in roots:
        base = os.path.realpath(os.path.join(ROOT, r))
        if full == base or full.startswith(base + os.sep):
            return full
    return None


def clean_name(name):
    name = os.path.basename(unquote(name or "")).strip()
    name = re.sub(r"[\x00-\x1f/\\:*?\"<>|]", "_", name).lstrip(".")
    return name[:180] or None


def kind_of(name):
    ext = os.path.splitext(name)[1].lower()
    t = MEDIA_EXT.get(ext, "")
    return t.split("/")[0] if t else "file"


def list_dir(rel, recursive=False, limit=400):
    base = os.path.join(ROOT, rel)
    out = []
    if not os.path.isdir(base):
        return out
    for dp, dns, fns in os.walk(base):
        dns[:] = sorted(d for d in dns if not d.startswith(".") and d not in ("parts", "bundle", "node_modules"))
        for fn in sorted(fns):
            if fn.startswith("."):
                continue
            p = os.path.join(dp, fn)
            try:
                st = os.stat(p)
            except OSError:
                continue
            r = os.path.relpath(p, ROOT)
            out.append({"path": r, "name": os.path.relpath(p, base), "size": st.st_size,
                        "mtime": st.st_mtime, "kind": kind_of(fn)})
        if not recursive or len(out) >= limit:
            break
    return out[:limit]


def comp_frames():
    res = {}
    try:
        t = json.load(open(os.path.join(STUDIO, "src/timeline.generated.json")))
        res["ShortVertical"] = res["MainStory"] = t.get("fullDurationInFrames")
        res["HighlightVertical"] = t.get("highlightDurationInFrames")
    except Exception:
        pass
    try:
        res["ShortsBeat"] = json.load(open(os.path.join(STUDIO, "src/shorts.data.json"))).get("totalF")
    except Exception:
        pass
    return res


def thumb_for(full):
    """Thumbnail JPEG 320 px (foto/video) di-cache di .reditor-web/thumbs; None bila gagal."""
    import hashlib
    st = os.stat(full)
    key = hashlib.sha1(f"{full}|{st.st_mtime}|{st.st_size}".encode()).hexdigest()[:20]
    out = os.path.join(STATE, "thumbs", key + ".jpg")
    if os.path.exists(out):
        return out
    k = kind_of(full)
    pre = ["-ss", "1"] if k == "video" else []
    cmd = ["ffmpeg", "-v", "error", "-y"] + pre + ["-i", full, "-frames:v", "1", "-vf",
           "scale=320:320:force_original_aspect_ratio=increase,crop=320:320", "-q:v", "5", out + ".tmp.jpg"]
    r = subprocess.run(cmd, stdin=subprocess.DEVNULL, capture_output=True, timeout=60)
    if r.returncode != 0 and pre:  # video < 1 dtk
        cmd = [c for c in cmd if c not in pre]
        r = subprocess.run(cmd, stdin=subprocess.DEVNULL, capture_output=True, timeout=60)
    if r.returncode != 0 or not os.path.exists(out + ".tmp.jpg"):
        return None
    os.replace(out + ".tmp.jpg", out)
    return out


# ---------- job latar (perintah reditor yang di-whitelist) ----------
def job_argv(action, a):
    comp = a.get("comp") if a.get("comp") in COMPS else "ShortVertical"
    ver = a.get("ver") if re.fullmatch(r"v\d{1,3}", str(a.get("ver", ""))) else "v1"
    R = [REDITOR]
    table = {
        "doctor": (R + ["doctor"], "Cek lingkungan"),
        "link": (R + ["link"], "Salin bahan ke studio/public"),
        "transcribe": (R + ["transcribe"], "Transkripsi VO"),
        "sync": (R + ["sync"], "Sinkron timeline"),
        "sheet": (R + ["sheet", comp], f"Contact sheet {comp}"),
        "render": (R + ["render", a.get("kind") if a.get("kind") in ("short", "full", "highlight") else "short"],
                   "Render Remotion"),
        "render_chunks": (["bash", "scripts/render_chunks.sh", comp, "300", ver], f"Render potongan {comp} {ver}"),
        "edit_auto": (R + ["edit", "auto", "16:9" if a.get("aspect") == "16:9" else "9:16"], "Susun edit.json"),
        "edit_preview": (R + ["edit", "preview"], "Pratinjau edit 540p"),
        "edit_render": (R + ["edit", "render"], "Render edit 1080p"),
        "shorts_analyze": (R + ["shorts", "analyze"], "Analisis Shorts"),
        "shorts_sheet": (R + ["shorts", "sheet"], "Sheet shot Shorts"),
        "shorts_build": (R + ["shorts", "build"], "Build Shorts"),
        "shorts_fx": (R + ["shorts", "fx"], "Terapkan efek Shorts"),
        "shorts_render": (R + ["shorts", "render", ver], f"Render Shorts {ver}"),
        "export": (R + ["export"], "Salin ke galeri HP"),
        "graph": (R + ["graph"], "Perbarui peta kode"),
    }
    if action == "stok_get":
        ids = [i for i in (a.get("ids") or []) if re.fullmatch(r"(pixabay|pexels):\d{1,12}", str(i))][:30]
        if not ids:
            return None
        argv = ["python3", os.path.join(ROOT, "editor", "stok.py"), "ambil"] + ids + (["--foto"] if a.get("foto") else [])
        return argv, f"Unduh stok ({len(ids)})", None
    if action == "still":
        try:
            fr = max(0, int(a.get("frame", 30)))
        except (TypeError, ValueError):
            fr = 30
        return R + ["still", comp, str(fr)], f"Frame {fr} {comp}", f"studio/out/still_{comp}_{fr}.jpg"
    if action not in table:
        return None
    argv, label = table[action]
    return argv, label, None


def start_job(action, args):
    spec = job_argv(action, args or {})
    if not spec:
        raise ValueError("aksi tidak dikenal")
    argv, label, product = spec
    jid = time.strftime("%H%M%S") + "-" + uuid.uuid4().hex[:4]
    log = os.path.join(STATE, "jobs", jid + ".log")
    env = dict(os.environ)
    if args.get("concurrency"):
        env["REDITOR_CONCURRENCY"] = str(max(1, min(8, int(args["concurrency"]))))
    cwd = STUDIO if argv[0] == "bash" else ROOT
    lf = open(log, "wb")
    lf.write(("$ " + " ".join(argv) + "\n").encode())
    lf.flush()
    proc = subprocess.Popen(argv, cwd=cwd, stdout=lf, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
                            env=env, start_new_session=True)
    with LOCK:
        JOBS[jid] = {"proc": proc, "log": log, "action": action, "label": label, "started": time.time(),
                     "ended": None, "code": None, "product": product}
    threading.Thread(target=_wait_job, args=(jid, lf), daemon=True).start()
    return jid


def _wait_job(jid, lf):
    j = JOBS[jid]
    code = j["proc"].wait()
    lf.close()
    with LOCK:
        j["code"], j["ended"] = code, time.time()


def job_info(jid, j):
    return {"id": jid, "label": j["label"], "action": j["action"], "started": j["started"], "ended": j["ended"],
            "code": j["code"], "running": j["code"] is None, "product": j["product"]}


# ---------- Claude Code (claude -p, stream-json) ----------
def chat_append(ev):
    ev = dict(ev, t=time.time())
    with open(CHAT_LOG, "a") as f:
        f.write(json.dumps(ev, ensure_ascii=False) + "\n")


def chat_history(n=300):
    if not os.path.exists(CHAT_LOG):
        return []
    with open(CHAT_LOG) as f:
        lines = f.readlines()[-n:]
    out = []
    for ln in lines:
        try:
            out.append(json.loads(ln))
        except ValueError:
            pass
    return out


def session_id():
    try:
        return open(SESSION_FILE).read().strip() or None
    except OSError:
        return None


def tool_summary(name, inp):
    inp = inp or {}
    for k in ("command", "file_path", "pattern", "url", "query", "description", "prompt"):
        if inp.get(k):
            v = str(inp[k]).replace("\n", " ")
            return f"{name}: {v[:160]}"
    return name


def start_claude(message, mode):
    if not os.path.exists(CLAUDE_BIN):
        raise ValueError("perintah claude tidak ditemukan")
    mode = mode if mode in CLAUDE_MODES else "auto"
    argv = [CLAUDE_BIN, "-p", message, "--output-format", "stream-json", "--verbose",
            "--permission-mode", mode, "--append-system-prompt", CLAUDE_SYS]
    sid = session_id()
    if sid:
        argv += ["--resume", sid]
    rid = uuid.uuid4().hex[:8]
    run = {"events": [], "done": False, "proc": None}
    with LOCK:
        if any(not r["done"] for r in RUNS.values()):
            raise ValueError("Claude masih mengerjakan pesan sebelumnya")
        RUNS[rid] = run
    ev = {"kind": "user", "text": message, "mode": mode}
    run["events"].append(ev)
    chat_append(ev)
    proc = subprocess.Popen(argv, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE, stdin=subprocess.DEVNULL,
                            start_new_session=True, text=True, bufsize=1)
    run["proc"] = proc
    threading.Thread(target=_read_claude, args=(rid,), daemon=True).start()
    return rid


def _emit(run, ev):
    with LOCK:
        run["events"].append(ev)
    chat_append(ev)


def _read_claude(rid):
    run = RUNS[rid]
    proc = run["proc"]
    got_result = False
    for line in proc.stdout:
        line = line.strip()
        if not line:
            continue
        try:
            m = json.loads(line)
        except ValueError:
            continue
        t = m.get("type")
        if m.get("session_id") and t in ("system", "result"):
            with open(SESSION_FILE, "w") as f:
                f.write(m["session_id"])
        if t == "assistant":
            for c in (m.get("message") or {}).get("content") or []:
                if c.get("type") == "text" and c.get("text", "").strip():
                    _emit(run, {"kind": "text", "text": c["text"]})
                elif c.get("type") == "tool_use":
                    _emit(run, {"kind": "tool", "text": tool_summary(c.get("name", "?"), c.get("input"))})
        elif t == "user":
            for c in (m.get("message") or {}).get("content") or []:
                if isinstance(c, dict) and c.get("type") == "tool_result" and c.get("is_error"):
                    txt = c.get("content")
                    if isinstance(txt, list):
                        txt = " ".join(x.get("text", "") for x in txt if isinstance(x, dict))
                    _emit(run, {"kind": "toolerr", "text": str(txt)[:400]})
        elif t == "result":
            got_result = True
            cost = m.get("total_cost_usd")
            dur = (m.get("duration_ms") or 0) / 1000
            info = f"selesai {dur:.0f} dtk" + (f" · ${cost:.3f}" if cost else "")
            if m.get("is_error") or m.get("subtype") not in (None, "success"):
                _emit(run, {"kind": "error", "text": (m.get("result") or m.get("subtype") or "gagal")[:600]})
            _emit(run, {"kind": "result", "text": info})
    err = proc.stderr.read()
    code = proc.wait()
    if not got_result:
        _emit(run, {"kind": "error", "text": (err.strip() or f"claude keluar dengan kode {code}")[-800:]})
    with LOCK:
        run["done"] = True


# ---------- HTTP ----------
class H(BaseHTTPRequestHandler):
    server_version = "reditor-web/1"

    def log_message(self, fmt, *a):
        if "/api/job/" in self.path or "/api/claude/run" in self.path:
            return
        sys.stderr.write("[web] " + (fmt % a) + "\n")

    # --- helpers
    def authed(self):
        if self.headers.get("X-Token") == TOKEN:
            return True
        c = cookies.SimpleCookie(self.headers.get("Cookie", ""))
        return "rt" in c and secrets.compare_digest(c["rt"].value, TOKEN)

    def send_json(self, obj, code=200):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(b)

    def body_json(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > 20_000_000:
            raise ValueError("body terlalu besar")
        return json.loads(self.rfile.read(n) or b"{}")

    def deny(self):
        self.send_json({"error": "butuh token: buka link yang dicetak oleh `reditor web`"}, 401)

    # --- routing
    def do_GET(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        if u.path == "/" and q.get("t"):
            if not secrets.compare_digest(q["t"][0], TOKEN):
                return self.deny()
            self.send_response(302)
            self.send_header("Set-Cookie", f"rt={TOKEN}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000")
            self.send_header("Location", "/")
            self.end_headers()
            return
        if u.path in ("/", "/index.html"):
            if not self.authed():
                b = ("<meta name=viewport content='width=device-width'><body style='font:16px sans-serif;"
                     "background:#0d1117;color:#eee;padding:24px'><h3>reditor web</h3><p>Buka link berisi token "
                     "yang dicetak oleh <code>reditor web</code> di terminal (…/?t=…).</p>").encode()
                self.send_response(401)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(b)))
                self.end_headers()
                return self.wfile.write(b)
            return self.serve_file(os.path.join(WEB, "index.html"), "text/html; charset=utf-8")
        if not self.authed():
            return self.deny()
        if u.path == "/api/state":
            return self.send_json(self.state())
        if u.path.startswith("/media/"):
            p = safe_rel(unquote(u.path[len("/media/"):]), MEDIA_ROOTS)
            if not p or not os.path.isfile(p):
                return self.send_json({"error": "tidak ditemukan"}, 404)
            return self.serve_file(p, MEDIA_EXT.get(os.path.splitext(p)[1].lower(), "application/octet-stream"))
        if u.path.startswith("/thumb/"):
            p = safe_rel(unquote(u.path[len("/thumb/"):]), MEDIA_ROOTS)
            if not p or not os.path.isfile(p) or kind_of(p) not in ("image", "video"):
                return self.send_json({"error": "tidak ditemukan"}, 404)
            try:
                t = thumb_for(p)
            except Exception:
                t = None
            if not t:
                return self.send_json({"error": "thumbnail gagal"}, 500)
            return self.serve_file(t, "image/jpeg")
        if u.path == "/api/stok":
            sys.path.insert(0, os.path.join(ROOT, "editor"))
            import stok
            g = lambda k, d="": (q.get(k) or [d])[0]
            try:
                page = max(1, min(50, int(g("page", "1"))))
            except ValueError:
                page = 1
            if not g("q").strip():
                ks = stok.keys()
                return self.send_json({"items": [], "total": {}, "errors": [],
                                       "sources": [s for s in ("pixabay", "pexels") if ks.get(s.upper() + "_KEY")]})
            return self.send_json(stok.search(g("q"), g("foto") == "1", g("vertikal") == "1", page, 24,
                                              g("sumber", "semua") if g("sumber") in ("pixabay", "pexels") else "semua"))
        if u.path == "/api/file":
            rel = (q.get("path") or [""])[0]
            if rel not in EDITABLE:
                return self.send_json({"error": "file tidak boleh diedit"}, 403)
            p = os.path.join(ROOT, rel)
            if not os.path.exists(p):
                return self.send_json({"path": rel, "content": "", "exists": False})
            return self.send_json({"path": rel, "content": open(p, encoding="utf-8").read(), "exists": True})
        m = re.fullmatch(r"/api/job/([\w-]+)", u.path)
        if m:
            j = JOBS.get(m.group(1))
            if not j:
                return self.send_json({"error": "job tidak ada"}, 404)
            off = int((q.get("from") or ["0"])[0])
            with open(j["log"], "rb") as f:
                f.seek(off)
                data = f.read(400_000)
            txt = data.decode("utf-8", "replace")
            txt = re.sub(r"\x1b\[[0-9;]*[A-Za-z]", "", txt)
            return self.send_json(dict(job_info(m.group(1), j), text=txt, offset=off + len(data)))
        m = re.fullmatch(r"/api/claude/run/(\w+)", u.path)
        if m:
            r = RUNS.get(m.group(1))
            if not r:
                return self.send_json({"error": "run tidak ada"}, 404)
            n = int((q.get("from") or ["0"])[0])
            with LOCK:
                evs = r["events"][n:]
            return self.send_json({"events": evs, "next": n + len(evs), "done": r["done"]})
        if u.path == "/api/claude/history":
            return self.send_json({"events": chat_history(), "session": session_id(),
                                   "running": next((k for k, r in RUNS.items() if not r["done"]), None)})
        self.send_json({"error": "tidak ada"}, 404)

    def do_PUT(self):
        if not self.authed():
            return self.deny()
        u = urlparse(self.path)
        q = parse_qs(u.query)
        if u.path != "/api/upload":
            return self.send_json({"error": "tidak ada"}, 404)
        folder = (q.get("folder") or [""])[0]
        sub = (q.get("sub") or [""])[0].strip("/")
        name = clean_name((q.get("name") or [""])[0])
        if folder not in UPLOAD_DIRS or not name or ".." in sub:
            return self.send_json({"error": "folder/nama tidak valid"}, 400)
        dest_dir = safe_rel(os.path.join(folder, sub), [folder])
        if not dest_dir:
            return self.send_json({"error": "folder tidak valid"}, 400)
        os.makedirs(dest_dir, exist_ok=True)
        dest = os.path.join(dest_dir, name)
        if os.path.exists(dest) and (q.get("overwrite") or ["0"])[0] != "1":
            base, ext = os.path.splitext(name)
            i = 2
            while os.path.exists(os.path.join(dest_dir, f"{base}_{i}{ext}")):
                i += 1
            dest = os.path.join(dest_dir, f"{base}_{i}{ext}")
        n = int(self.headers.get("Content-Length") or 0)
        tmp = dest + ".part"
        got = 0
        with open(tmp, "wb") as f:
            while got < n:
                chunk = self.rfile.read(min(1 << 20, n - got))
                if not chunk:
                    break
                f.write(chunk)
                got += len(chunk)
        if got != n:
            os.remove(tmp)
            return self.send_json({"error": "unggahan terputus"}, 400)
        os.replace(tmp, dest)
        self.send_json({"ok": True, "path": os.path.relpath(dest, ROOT), "size": got})

    def do_POST(self):
        if not self.authed():
            return self.deny()
        u = urlparse(self.path)
        try:
            data = self.body_json()
        except ValueError as e:
            return self.send_json({"error": str(e)}, 400)
        try:
            if u.path == "/api/file":
                rel = data.get("path")
                if rel not in EDITABLE:
                    return self.send_json({"error": "file tidak boleh diedit"}, 403)
                content = data.get("content", "")
                if rel.endswith(".json"):
                    try:
                        json.loads(content)
                    except ValueError as e:
                        return self.send_json({"error": f"JSON tidak valid: {e}"}, 400)
                p = os.path.join(ROOT, rel)
                if os.path.exists(p):
                    shutil.copy2(p, os.path.join(STATE, "backup", rel.replace("/", "__") + time.strftime(".%Y%m%d-%H%M%S")))
                with open(p + ".tmp", "w", encoding="utf-8") as f:
                    f.write(content)
                os.replace(p + ".tmp", p)
                return self.send_json({"ok": True})
            if u.path == "/api/delete":
                p = safe_rel(data.get("path", ""), UPLOAD_DIRS + OUTPUT_DIRS)
                if not p or not os.path.isfile(p):
                    return self.send_json({"error": "file tidak valid"}, 400)
                dst = os.path.join(STATE, "trash", time.strftime("%Y%m%d-%H%M%S_") + os.path.basename(p))
                shutil.move(p, dst)
                return self.send_json({"ok": True, "trash": os.path.relpath(dst, ROOT)})
            if u.path == "/api/job":
                return self.send_json({"id": start_job(data.get("action"), data.get("args") or {})})
            m = re.fullmatch(r"/api/job/([\w-]+)/stop", u.path)
            if m:
                j = JOBS.get(m.group(1))
                if j and j["code"] is None:
                    os.killpg(j["proc"].pid, signal.SIGTERM)
                return self.send_json({"ok": True})
            if u.path == "/api/claude":
                msg = (data.get("message") or "").strip()
                if not msg:
                    return self.send_json({"error": "pesan kosong"}, 400)
                return self.send_json({"id": start_claude(msg, data.get("mode"))})
            if u.path == "/api/claude/stop":
                for r in RUNS.values():
                    if not r["done"] and r["proc"]:
                        os.killpg(r["proc"].pid, signal.SIGTERM)
                return self.send_json({"ok": True})
            if u.path == "/api/claude/new":
                if os.path.exists(SESSION_FILE):
                    os.remove(SESSION_FILE)
                chat_append({"kind": "result", "text": "— sesi baru —"})
                return self.send_json({"ok": True})
        except ValueError as e:
            return self.send_json({"error": str(e)}, 400)
        self.send_json({"error": "tidak ada"}, 404)

    # --- data
    def state(self):
        with LOCK:
            jobs = [job_info(k, v) for k, v in sorted(JOBS.items(), key=lambda kv: -kv[1]["started"])][:30]
        outs = []
        for d in OUTPUT_DIRS:
            outs += [f for f in list_dir(d, recursive=(d != "studio/out")) if f["kind"] in ("video", "image", "audio")
                     or f["path"].endswith(".txt")]
        outs.sort(key=lambda f: -f["mtime"])
        return {
            "root": ROOT,
            "folders": {d: list_dir(d, recursive=True) for d in UPLOAD_DIRS},
            "outputs": outs[:200],
            "editable": [{"path": p, "exists": os.path.exists(os.path.join(ROOT, p))} for p in EDITABLE],
            "comps": comp_frames(),
            "jobs": jobs,
            "claude": {"available": os.path.exists(CLAUDE_BIN), "session": session_id(), "modes": CLAUDE_MODES},
        }

    def serve_file(self, path, ctype):
        size = os.path.getsize(path)
        rng = self.headers.get("Range")
        start, end = 0, size - 1
        if rng:
            m = re.match(r"bytes=(\d*)-(\d*)", rng)
            if m:
                if m.group(1):
                    start = int(m.group(1))
                    if m.group(2):
                        end = min(int(m.group(2)), size - 1)
                elif m.group(2):
                    start = max(0, size - int(m.group(2)))
            if start > end or start >= size:
                self.send_response(416)
                self.send_header("Content-Range", f"bytes */{size}")
                self.end_headers()
                return
            self.send_response(206)
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        else:
            self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(end - start + 1))
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        with open(path, "rb") as f:
            f.seek(start)
            left = end - start + 1
            try:
                while left > 0:
                    b = f.read(min(1 << 18, left))
                    if not b:
                        break
                    self.wfile.write(b)
                    left -= len(b)
            except (BrokenPipeError, ConnectionResetError):
                pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--host", default=os.environ.get("REDITOR_WEB_HOST", "127.0.0.1"))
    ap.add_argument("--port", type=int, default=int(os.environ.get("REDITOR_WEB_PORT", "8787")))
    a = ap.parse_args()
    srv = ThreadingHTTPServer((a.host, a.port), H)
    srv.daemon_threads = True
    shown = "127.0.0.1" if a.host in ("0.0.0.0", "127.0.0.1") else a.host
    print(f"reditor web jalan di http://{shown}:{a.port}/?t={TOKEN}", flush=True)
    if a.host == "0.0.0.0":
        print("PERINGATAN: terbuka ke jaringan (Wi-Fi). Siapa pun yang punya token bisa menjalankan Claude & render.",
              flush=True)
    print("Buka link di atas di browser HP. Ctrl+C untuk berhenti.", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
