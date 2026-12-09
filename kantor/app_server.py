#!/usr/bin/env python3
"""app_server.py — server API untuk aplikasi Android "Reditor" (chat dengan Hermes yang berjalan lokal di NetHunter).

  reditor app start        jalankan di latar (pid .reditor-work/app.pid, log .reditor-work/logs/app.log)
  reditor app jalan        jalankan di depan (untuk melihat log langsung)
  reditor app stop|status

Stdlib saja. Port 5174 (REDITOR_APP_PORT), host 127.0.0.1 (REDITOR_APP_HOST; aplikasi Android di HP yang sama
menjangkau chroot lewat 127.0.0.1). Token sama dengan WebUI: .reditor-work/webui.token, dikirim sebagai
`Authorization: Bearer <token>` (atau ?t=<token>).

Percakapan = .reditor-web/percakapan/<id>.json; tiap percakapan memegang satu sesi Hermes (--resume) sehingga konteks
berlanjut. Jawaban dialirkan lewat SSE (GET /api/run/<rid>/sse) atau polling (GET /api/run/<rid>?dari=N).

API (JSON):
  GET    /api/ping                         tanpa token -> {"ok": true, "nama": "reditor-app"}
  GET    /api/status                       Hermes terpasang?, model, 9Router hidup?, versi
  GET    /api/model                        combo yang bisa dipilih + model aktif
  GET    /api/percakapan                   daftar (terbaru dulu)
  POST   /api/percakapan                   {"judul"?} -> percakapan baru
  GET    /api/percakapan/<id>              isi lengkap
  PATCH  /api/percakapan/<id>              {"judul"}
  DELETE /api/percakapan/<id>
  POST   /api/percakapan/<id>/kirim        {"teks", "model"?} -> {"run": rid}
  GET    /api/run/<rid>?dari=N             {"events": [...], "selesai": bool, "n": total}
  GET    /api/run/<rid>/sse                text/event-stream, event JSON per baris "data:"
  POST   /api/run/<rid>/stop
"""
import argparse
import hmac
import json
import os
import re
import secrets
import signal
import subprocess
import sys
import threading
import time
import urllib.request
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hermes  # noqa: E402

ROOT = os.environ.get("REDITOR_ROOT") or os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
WORK = os.path.join(ROOT, ".reditor-work")
DATA = os.path.join(ROOT, ".reditor-web", "percakapan")
PIDF = os.path.join(WORK, "app.pid")
TOKF = os.path.join(WORK, "webui.token")
LOGF = os.path.join(WORK, "logs", "app.log")
PORT = int(os.environ.get("REDITOR_APP_PORT", "5174"))
HOST = os.environ.get("REDITOR_APP_HOST", "127.0.0.1")
ROUTER = os.environ.get("REDITOR_9ROUTER", "http://127.0.0.1:20128")
VERSI = "1.0.0"
COMBO = ["combo-gratis", "combo-bayar"]

PRA = ("[Pesan dari aplikasi Android Reditor. Jawab dalam Bahasa Indonesia, rapi dengan markdown. Pengguna tidak bisa "
       "menjawab prompt izin/pertanyaan interaktif di sini: bila perlu pilihan, tulis pilihan bernomor.]\n\n")

RUNS = {}            # rid -> {"proc", "events", "selesai", "cid", "cond"}
LOCK = threading.Lock()
ID_OK = re.compile(r"^[a-z0-9-]{6,40}$")


# ------------------------------------------------------------------ token & penyimpanan
def token():
    os.makedirs(WORK, exist_ok=True)
    if not os.path.exists(TOKF):
        with open(TOKF, "w") as f:
            f.write(secrets.token_urlsafe(18))
        os.chmod(TOKF, 0o600)
    return open(TOKF).read().strip()


def _path(cid):
    if not ID_OK.match(cid or ""):
        raise KeyError(cid)
    return os.path.join(DATA, cid + ".json")


def muat(cid):
    try:
        with open(_path(cid), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        raise KeyError(cid) from None


def simpan(c):
    os.makedirs(DATA, exist_ok=True)
    c["diubah"] = time.time()
    tmp = _path(c["id"]) + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(c, f, ensure_ascii=False, indent=1)
    os.replace(tmp, _path(c["id"]))
    return c


def baru(judul=None):
    cid = time.strftime("%y%m%d") + "-" + uuid.uuid4().hex[:8]
    return simpan({"id": cid, "judul": judul or "Percakapan baru", "dibuat": time.time(), "sesi": None, "pesan": []})


def daftar():
    out = []
    if os.path.isdir(DATA):
        for n in os.listdir(DATA):
            if n.endswith(".json"):
                try:
                    c = muat(n[:-5])
                except KeyError:
                    continue
                akhir = next((p["teks"] for p in reversed(c["pesan"]) if p.get("teks")), "")
                out.append({"id": c["id"], "judul": c["judul"], "diubah": c.get("diubah", 0), "jumlah": len(c["pesan"]),
                            "cuplikan": akhir[:120], "berjalan": aktif_untuk(c["id"])})
    return sorted(out, key=lambda x: -x["diubah"])


def judul_dari(teks):
    t = re.sub(r"\s+", " ", teks).strip()
    return (t[:48].rsplit(" ", 1)[0] + "…") if len(t) > 50 else (t or "Percakapan baru")


# ------------------------------------------------------------------ menjalankan Hermes
def aktif_untuk(cid):
    with LOCK:
        return next((rid for rid, r in RUNS.items() if r["cid"] == cid and not r["selesai"]), None)


def _emit(run, ev):
    with run["cond"]:
        ev["i"] = len(run["events"])
        run["events"].append(ev)
        run["cond"].notify_all()


def kirim(cid, teks, model=None):
    teks = (teks or "").strip()
    if not teks:
        raise ValueError("pesan kosong")
    if aktif_untuk(cid):
        raise ValueError("Hermes masih menjawab di percakapan ini")
    if not hermes.bin_hermes():
        raise ValueError("Hermes Agent belum terpasang di NetHunter (jalankan install/nethunter-setup.sh)")
    c = muat(cid)
    if not c["pesan"]:
        c["judul"] = judul_dari(teks)
    c["pesan"].append({"peran": "pengguna", "teks": teks, "waktu": time.time()})
    simpan(c)
    model = model if model in COMBO else None
    argv = hermes.perintah(PRA + teks, skill=hermes.SKILL_UTAMA, sesi=c.get("sesi"), model=model, diam=False,
                           format_json=True)
    proc = subprocess.Popen(argv, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE, stdin=subprocess.DEVNULL,
                            text=True, bufsize=1, start_new_session=True, env={**os.environ, "NO_COLOR": "1"})
    rid = uuid.uuid4().hex[:12]
    run = {"proc": proc, "events": [], "selesai": False, "cid": cid, "cond": threading.Condition(), "model": model}
    with LOCK:
        RUNS[rid] = run
    threading.Thread(target=_baca, args=(rid,), daemon=True).start()
    return rid


def _baca(rid):
    run = RUNS[rid]
    proc = run["proc"]
    rakit = hermes.Rakit()
    sesi = None
    err = []
    threading.Thread(target=lambda: err.extend(proc.stderr.readlines()), daemon=True).start()
    for line in proc.stdout:
        evs, sid = hermes.urai_baris(line)
        sesi = sid or sesi
        for ev in evs:
            keluar = rakit.tambah(ev)
            if keluar:
                _emit(run, dict(keluar))
    code = proc.wait()
    time.sleep(0.05)
    sesi = sesi or hermes.id_sesi("".join(err))
    if code not in (0, None) and not rakit.teks.strip() and not run.get("dihentikan"):
        pesan = hermes.bersihkan("".join(err))[-600:] or f"Hermes keluar dengan kode {code}"
        rakit.galat.append(pesan)
        _emit(run, {"kind": "error", "text": pesan})
    try:
        c = muat(run["cid"])
        if sesi:
            c["sesi"] = sesi
        c["pesan"].append({"peran": "hermes", "teks": rakit.teks.strip(), "alat": rakit.alat, "galat": rakit.galat,
                           "dihentikan": bool(run.get("dihentikan")), "model": run.get("model"), "waktu": time.time()})
        simpan(c)
    except KeyError:
        pass                                  # percakapan dihapus saat berjalan
    _emit(run, {"kind": "selesai", "text": "dihentikan" if run.get("dihentikan") else "selesai", "kode": code})
    with run["cond"]:
        run["selesai"] = True
        run["cond"].notify_all()
    _bersihkan_runs()


def _bersihkan_runs(maks=40):
    with LOCK:
        lama = [rid for rid, r in RUNS.items() if r["selesai"]]
        for rid in lama[:-maks]:
            RUNS.pop(rid, None)


def hentikan(rid):
    run = RUNS.get(rid)
    if not run or run["selesai"]:
        return False
    run["dihentikan"] = True
    try:
        os.killpg(run["proc"].pid, signal.SIGTERM)
    except (ProcessLookupError, PermissionError):
        pass
    return True


# ------------------------------------------------------------------ status
def _cache(fn, detik=30, _c={}):  # noqa: B006 (cache sederhana per fungsi)
    k = fn.__name__
    t, v = _c.get(k, (0, None))
    if time.time() - t > detik:
        v = fn()
        _c[k] = (time.time(), v)
    return v


def _versi_hermes():
    if not hermes.bin_hermes():
        return ""
    try:
        r = subprocess.run([hermes.bin_hermes(), "--version"], capture_output=True, text=True, timeout=20)
        return (r.stdout or r.stderr).strip().splitlines()[0][:80] if (r.stdout or r.stderr).strip() else ""
    except (OSError, subprocess.TimeoutExpired):
        return ""


def _router_hidup():
    u = urlparse(ROUTER)
    if u.scheme not in ("http", "https") or u.hostname not in ("127.0.0.1", "localhost", "::1"):
        return False                         # hanya 9Router lokal yang diperiksa
    try:
        with urllib.request.urlopen(ROUTER.rstrip("/") + "/v1/models", timeout=3) as r:  # noqa: S310 (skema dicek di atas)
            return r.status < 500
    except urllib.error.HTTPError as e:
        return e.code < 500                  # 401 = hidup tapi butuh kunci
    except (OSError, ValueError):
        return False


def status():
    return {"ok": True, "versi": VERSI, "hermes": bool(hermes.bin_hermes()), "hermes_versi": _cache(_versi_hermes, 300),
            "model": _cache(hermes.model_aktif, 60), "router": _cache(_router_hidup, 15), "router_url": ROUTER,
            "root": ROOT, "berjalan": sum(1 for r in RUNS.values() if not r["selesai"]), "nama_agen": "Hermes"}


# ------------------------------------------------------------------ HTTP
class H(BaseHTTPRequestHandler):
    server_version = "reditor-app/" + VERSI

    def log_message(self, fmt, *a):
        sys.stderr.write("%s %s\n" % (time.strftime("%H:%M:%S"), fmt % a))

    def kirim_json(self, code, obj):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(b)

    def boleh(self):
        q = parse_qs(urlparse(self.path).query)
        t = (self.headers.get("Authorization") or "").removeprefix("Bearer ").strip() or (q.get("t") or [""])[0]
        return bool(t) and hmac.compare_digest(t, self.server.token)

    def badan(self):
        n = int(self.headers.get("Content-Length") or 0)
        if n > 2_000_000:
            raise ValueError("badan terlalu besar")
        if not n:
            return {}
        try:
            o = json.loads(self.rfile.read(n))
        except ValueError:
            raise ValueError("JSON tidak valid") from None
        return o if isinstance(o, dict) else {}

    def rute(self, metode):
        u = urlparse(self.path)
        bag = [x for x in u.path.split("/") if x]
        if bag[:2] == ["api", "ping"]:
            return self.kirim_json(200, {"ok": True, "nama": "reditor-app", "versi": VERSI})
        if not self.boleh():
            return self.kirim_json(401, {"error": "token salah atau kosong"})
        try:
            return self._rute(metode, bag, parse_qs(u.query))
        except KeyError:
            return self.kirim_json(404, {"error": "tidak ditemukan"})
        except ValueError as e:
            return self.kirim_json(400, {"error": str(e)})

    def _rute(self, metode, bag, q):
        if bag == ["api", "status"] and metode == "GET":
            return self.kirim_json(200, status())
        if bag == ["api", "model"] and metode == "GET":
            return self.kirim_json(200, {"combo": COMBO, "aktif": _cache(hermes.model_aktif, 60)})
        if bag == ["api", "percakapan"]:
            if metode == "GET":
                return self.kirim_json(200, {"percakapan": daftar()})
            if metode == "POST":
                return self.kirim_json(200, baru(self.badan().get("judul")))
        if len(bag) == 3 and bag[:2] == ["api", "percakapan"]:
            cid = bag[2]
            if metode == "GET":
                c = muat(cid)
                c["berjalan"] = aktif_untuk(cid)
                return self.kirim_json(200, c)
            if metode == "PATCH":
                c = muat(cid)
                j = str(self.badan().get("judul") or "").strip()[:80]
                if j:
                    c["judul"] = j
                return self.kirim_json(200, simpan(c))
            if metode == "DELETE":
                os.remove(_path(cid)) if os.path.exists(_path(cid)) else muat(cid)
                return self.kirim_json(200, {"ok": True})
        if len(bag) == 4 and bag[:2] == ["api", "percakapan"] and bag[3] == "kirim" and metode == "POST":
            b = self.badan()
            return self.kirim_json(200, {"run": kirim(bag[2], b.get("teks"), b.get("model"))})
        if len(bag) >= 3 and bag[:2] == ["api", "run"]:
            run = RUNS.get(bag[2])
            if not run:
                raise KeyError(bag[2])
            if len(bag) == 4 and bag[3] == "stop" and metode == "POST":
                return self.kirim_json(200, {"ok": hentikan(bag[2])})
            if len(bag) == 4 and bag[3] == "sse" and metode == "GET":
                return self.sse(run, int((q.get("dari") or ["0"])[0]))
            if len(bag) == 3 and metode == "GET":
                dari = int((q.get("dari") or ["0"])[0])
                with run["cond"]:
                    if len(run["events"]) <= dari and not run["selesai"]:
                        run["cond"].wait(timeout=float((q.get("tunggu") or ["0"])[0] or 0))
                    evs = run["events"][dari:]
                    return self.kirim_json(200, {"events": evs, "selesai": run["selesai"], "n": len(run["events"]),
                                                 "percakapan": run["cid"]})
        raise KeyError(bag)

    def sse(self, run, dari):
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Accel-Buffering", "no")
        self.end_headers()
        i = dari
        try:
            while True:
                with run["cond"]:
                    while len(run["events"]) <= i and not run["selesai"]:
                        if not run["cond"].wait(timeout=15):
                            break
                    evs = run["events"][i:]
                    habis = run["selesai"] and len(run["events"]) <= i + len(evs)
                if not evs and not habis:
                    self.wfile.write(b": tetap-hidup\n\n")
                for ev in evs:
                    self.wfile.write(("data: " + json.dumps(ev, ensure_ascii=False) + "\n\n").encode())
                    i += 1
                self.wfile.flush()
                if habis:
                    return
        except (BrokenPipeError, ConnectionResetError):
            return

    def do_GET(self):
        self.rute("GET")

    def do_POST(self):
        self.rute("POST")

    def do_PATCH(self):
        self.rute("PATCH")

    def do_DELETE(self):
        self.rute("DELETE")


def ringankan():
    """Server + Hermes (diwarisi proses anak) mengalah ke aplikasi Android lain: prioritas CPU rendah, dan bila memori
    HP menipis, proses ini yang dihentikan lebih dulu oleh Android (oom_score_adj tinggi), bukan aplikasi lain."""
    try:
        os.nice(10)
    except OSError:
        pass
    try:
        with open("/proc/self/oom_score_adj", "w") as f:
            f.write("900")
    except OSError:
        pass


def buat_server(host=HOST, port=PORT):
    srv = ThreadingHTTPServer((host, port), H)
    srv.daemon_threads = True
    srv.token = token()
    return srv


def _pid_hidup():
    try:
        pid = int(open(PIDF).read().strip())
        os.kill(pid, 0)
        return pid
    except (OSError, ValueError):
        return None


def main():
    ap = argparse.ArgumentParser(description="Server API aplikasi Android Reditor (chat Hermes)")
    ap.add_argument("aksi", nargs="?", default="jalan", choices=["jalan", "start", "status"])
    ap.add_argument("--status", action="store_true")
    ap.add_argument("--host", default=HOST)
    ap.add_argument("--port", type=int, default=PORT)
    a = ap.parse_args()
    if a.status or a.aksi == "status":
        pid = _pid_hidup()
        print(f"server aplikasi: {'jalan (pid %d)' % pid if pid else 'mati'}  http://{a.host}:{a.port}")
        print(f"token: {token()}")
        print(f"hermes: {hermes.bin_hermes() or 'BELUM TERPASANG'}")
        return 0 if pid else 1
    if a.aksi == "start":
        if _pid_hidup():
            print(f"sudah jalan (pid {_pid_hidup()}) di http://{a.host}:{a.port}")
            return 0
        os.makedirs(os.path.dirname(LOGF), exist_ok=True)
        with open(LOGF, "ab") as log:
            p = subprocess.Popen([sys.executable, os.path.abspath(__file__), "jalan", "--host", a.host, "--port",
                                  str(a.port)], stdout=log, stderr=log, stdin=subprocess.DEVNULL, start_new_session=True)
        for _ in range(30):
            time.sleep(0.2)
            if _pid_hidup():
                break
        if p.poll() is not None:
            print(f"gagal menyalakan server, lihat {LOGF}")
            return 1
        print(f"server aplikasi jalan (pid {p.pid}) di http://{a.host}:{a.port}\ntoken: {token()}")
        return 0
    ringankan()
    srv = buat_server(a.host, a.port)
    os.makedirs(WORK, exist_ok=True)
    with open(PIDF, "w") as f:
        f.write(str(os.getpid()))

    def berhenti(*_):
        for rid in list(RUNS):
            hentikan(rid)
        try:
            os.remove(PIDF)
        except OSError:
            pass
        os._exit(0)

    signal.signal(signal.SIGTERM, berhenti)
    print(f"reditor app: http://{a.host}:{a.port}  (token di {TOKF})", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        berhenti()


if __name__ == "__main__":
    sys.exit(main())
