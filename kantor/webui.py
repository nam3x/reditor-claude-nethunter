#!/usr/bin/env python3
"""WebUI Process Monitor reditor — server Python murni (stdlib), ringan untuk NetHunter arm64.

Jalankan:  reditor kantor        (atau: python3 kantor/webui.py)
Buka:      http://localhost:5173 di Chrome HP

Lingkungan:
  REDITOR_WEBUI_PORT  port (default 5173)
  REDITOR_WEBUI_HOST  alamat bind (default 0.0.0.0; pakai 127.0.0.1 agar hanya bisa dibuka dari HP ini)

Endpoint:
  GET /            halaman monitor (gelap, monospace, auto-refresh 2 detik, tanpa animasi/transisi)
  GET /api/status  JSON: aset, proses berjalan, pipeline agen, log terakhir
"""
from __future__ import annotations

import glob
import json
import os
import subprocess
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAPORAN = os.path.join(ROOT, "kantor", "laporan.json")
PORT = int(os.environ.get("REDITOR_WEBUI_PORT", "5173"))
HOST = os.environ.get("REDITOR_WEBUI_HOST", "0.0.0.0")

FOLDER_ASET = ["VO", "raw-footage", "Musik", "VFX", "out"]
PROSES_DIPANTAU = ("claude", "ffmpeg", "ffprobe", "node", "remotion", "whisper", "reditor", "python")
AGEN = [
    ("kepala", "Kepala Divisi", "koordinator"),
    ("ide", "Ide", "Claude / prompt Gemini"),
    ("niche", "Niche", "Claude / prompt Gemini"),
    ("naskah", "Naskah", "Claude / prompt Gemini"),
    ("editor", "Editor", "Claude Code"),
    ("vfx", "VFX", "Claude Code"),
    ("sfx", "SFX", "Claude Code"),
]


def hitung_file(folder: str) -> int:
    path = os.path.join(ROOT, folder)
    n = 0
    for _dir, _sub, files in os.walk(path):
        n += sum(1 for f in files if not f.startswith(".") and f != "README.md")
    return n


def status_aset() -> dict:
    brief = os.path.join(ROOT, "naskah", "brief-produksi.md")
    prompt = os.path.join(ROOT, "naskah", "claude-prompt.txt")
    def info(p: str) -> dict:
        if not os.path.isfile(p):
            return {"ada": False}
        st = os.stat(p)
        return {"ada": True, "ukuran": st.st_size, "diubah": time.strftime("%Y-%m-%d %H:%M", time.localtime(st.st_mtime))}
    return {
        "brief": info(brief),
        "claude_prompt": info(prompt),
        "folder": {f: hitung_file(f) for f in FOLDER_ASET},
    }


def proses_berjalan() -> list[dict]:
    try:
        out = subprocess.run(
            ["ps", "-eo", "pid=,pcpu=,pmem=,etime=,comm=,args="],
            capture_output=True, text=True, timeout=5,
        ).stdout
    except Exception as e:  # ps tidak ada / gagal
        return [{"pid": "-", "cpu": "-", "ram": "-", "durasi": "-", "nama": "ps", "perintah": f"gagal: {e}"}]
    me = os.getpid()
    hasil = []
    for line in out.splitlines():
        parts = line.split(None, 5)
        if len(parts) < 6:
            continue
        pid, cpu, mem, etime, comm, args = parts
        if int(pid) == me or "ps -eo" in args:
            continue
        hay = (comm + " " + args).lower()
        if not any(k in hay for k in PROSES_DIPANTAU):
            continue
        hasil.append({
            "pid": pid, "cpu": cpu, "ram": mem, "durasi": etime, "nama": comm,
            "perintah": args if len(args) <= 160 else args[:157] + "...",
        })
    hasil.sort(key=lambda p: float(p["cpu"]) if p["cpu"].replace(".", "", 1).isdigit() else 0, reverse=True)
    return hasil[:40]


def pipeline() -> list[dict]:
    data = {}
    if os.path.isfile(LAPORAN):
        try:
            with open(LAPORAN, encoding="utf-8") as f:
                data = json.load(f)
        except Exception:
            data = {}
    try:
        diubah = time.strftime("%Y-%m-%d %H:%M", time.localtime(os.stat(LAPORAN).st_mtime))
    except OSError:
        diubah = None
    hasil = []
    for key, nama, mesin in AGEN:
        r = data.get(key, {}) or {}
        if r.get("mendesak"):
            st = "mendesak"
        elif r.get("menunggu"):
            st = "menunggu"
        elif r.get("ringkasan"):
            st = "ada laporan"
        else:
            st = "belum ada"
        hasil.append({
            "kunci": key, "nama": nama, "mesin": mesin, "status": st,
            "ringkasan": r.get("ringkasan", ""), "arahan": r.get("arahan", []),
            "menunggu": r.get("menunggu", []), "mendesak": r.get("mendesak", []),
            "angka": r.get("angka", []),
        })
    return [{"diubah": diubah}] + hasil


def log_terakhir(n: int = 30) -> list[dict]:
    files = sorted(glob.glob(os.path.join(ROOT, "out", "*.log")), key=os.path.getmtime, reverse=True)[:4]
    hasil = []
    for p in files:
        try:
            with open(p, "rb") as f:
                f.seek(0, os.SEEK_END)
                size = f.tell()
                f.seek(max(0, size - 64 * 1024))
                lines = f.read().decode("utf-8", "replace").splitlines()[-n:]
        except OSError:
            continue
        hasil.append({"file": os.path.relpath(p, ROOT), "baris": lines})
    return hasil


def status() -> dict:
    pl = pipeline()
    return {
        "waktu": time.strftime("%Y-%m-%d %H:%M:%S"),
        "aset": status_aset(),
        "proses": proses_berjalan(),
        "laporan_diubah": pl[0]["diubah"],
        "pipeline": pl[1:],
        "log": log_terakhir(),
    }


HALAMAN = """<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>reditor · monitor</title>
<style>
*{transition:none!important;animation:none!important;box-sizing:border-box}
body{margin:0;background:#0b0d10;color:#d6dbe1;font:13px/1.45 ui-monospace,Menlo,Consolas,"DejaVu Sans Mono",monospace}
header{padding:10px 12px;border-bottom:1px solid #232830;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
h1{font-size:14px;margin:0;color:#E8C27A}
h2{font-size:12px;margin:14px 12px 6px;color:#8b95a1;text-transform:uppercase;letter-spacing:.06em}
section{margin:0 12px 6px;border:1px solid #232830;border-radius:6px;padding:8px;overflow-x:auto}
table{border-collapse:collapse;width:100%}
td,th{padding:3px 6px;text-align:left;vertical-align:top;border-bottom:1px solid #1a1e24;white-space:nowrap}
th{color:#8b95a1;font-weight:normal}
td.cmd{white-space:normal;word-break:break-all;color:#aab3bd}
.ok{color:#6cc28a}.no{color:#e0796b}.wait{color:#E8C27A}.urg{color:#ff6b8b}.dim{color:#6b7480}
pre{margin:0;white-space:pre-wrap;word-break:break-all;color:#aab3bd}
.agen td{white-space:normal}
</style></head><body>
<header><h1>reditor · Process Monitor</h1><span class="dim" id="waktu">memuat…</span></header>
<h2>Status aset</h2><section id="aset"></section>
<h2>Proses berjalan</h2><section id="proses"></section>
<h2>Pipeline agen</h2><section id="pipeline"></section>
<h2>Live log (out/*.log)</h2><section id="log"></section>
<script>
const e=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function aset(a){
  const f=a.folder, b=a.brief, p=a.claude_prompt;
  let h='<table><tr><th>item</th><th>status</th></tr>';
  h+=`<tr><td>naskah/brief-produksi.md</td><td class="${b.ada?'ok':'no'}">${b.ada?'ada · '+e(b.diubah):'belum ada'}</td></tr>`;
  h+=`<tr><td>naskah/claude-prompt.txt</td><td class="${p.ada?'ok':'no'}">${p.ada?'ada · '+e(p.diubah):'belum ada'}</td></tr>`;
  for(const k in f) h+=`<tr><td>${e(k)}/</td><td class="${f[k]?'ok':'dim'}">${f[k]} file</td></tr>`;
  return h+'</table>';
}
function proses(ps){
  if(!ps.length) return '<span class="dim">tidak ada proses yang dipantau</span>';
  let h='<table><tr><th>PID</th><th>%CPU</th><th>%RAM</th><th>durasi</th><th>nama</th><th>perintah</th></tr>';
  for(const p of ps) h+=`<tr><td>${e(p.pid)}</td><td>${e(p.cpu)}</td><td>${e(p.ram)}</td><td>${e(p.durasi)}</td><td>${e(p.nama)}</td><td class="cmd">${e(p.perintah)}</td></tr>`;
  return h+'</table>';
}
function pipeline(pl,diubah){
  const cls={"mendesak":"urg","menunggu":"wait","ada laporan":"ok","belum ada":"dim"};
  let h=`<div class="dim">laporan diperbarui: ${e(diubah||'-')}</div><table class="agen"><tr><th>agen</th><th>mesin</th><th>status</th><th>laporan</th></tr>`;
  for(const a of pl){
    let d=e(a.ringkasan);
    for(const x of a.arahan) d+=`<br><span class="dim">&gt; ${e(x)}</span>`;
    for(const x of a.menunggu) d+=`<br><span class="wait">! ${e(x)}</span>`;
    for(const x of a.mendesak) d+=`<br><span class="urg">!! ${e(x)}</span>`;
    for(const x of a.angka) d+=`<br><span class="dim">${e(x.label)}: ${e(x.nilai)}</span>`;
    h+=`<tr><td>${e(a.nama)}</td><td class="dim">${e(a.mesin)}</td><td class="${cls[a.status]||''}">${e(a.status)}</td><td>${d||'<span class="dim">-</span>'}</td></tr>`;
  }
  return h+'</table>';
}
function log(ls){
  if(!ls.length) return '<span class="dim">belum ada out/*.log</span>';
  return ls.map(l=>`<div class="wait">${e(l.file)}</div><pre>${e(l.baris.join("\\n"))}</pre>`).join('<br>');
}
async function muat(){
  try{
    const r=await fetch('/api/status',{cache:'no-store'}); const s=await r.json();
    document.getElementById('waktu').textContent=s.waktu;
    document.getElementById('aset').innerHTML=aset(s.aset);
    document.getElementById('proses').innerHTML=proses(s.proses);
    document.getElementById('pipeline').innerHTML=pipeline(s.pipeline,s.laporan_diubah);
    document.getElementById('log').innerHTML=log(s.log);
  }catch(err){document.getElementById('waktu').textContent='server tidak menjawab: '+err;}
}
muat(); setInterval(muat,2000);
</script></body></html>
"""


class Handler(BaseHTTPRequestHandler):
    server_version = "reditor-webui/1"

    def _kirim(self, code: int, body: bytes, ctype: str) -> None:
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:  # noqa: N802
        path = self.path.split("?", 1)[0]
        if path == "/api/status":
            self._kirim(200, json.dumps(status(), ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8")
        elif path in ("/", "/index.html"):
            self._kirim(200, HALAMAN.encode("utf-8"), "text/html; charset=utf-8")
        else:
            self._kirim(404, b"tidak ditemukan", "text/plain; charset=utf-8")

    def log_message(self, fmt: str, *args) -> None:  # senyap; tidak memenuhi log
        pass


def main() -> int:
    if "--sekali" in sys.argv:  # cetak status JSON sekali lalu keluar (untuk tes/CLI)
        print(json.dumps(status(), ensure_ascii=False, indent=2))
        return 0
    try:
        srv = ThreadingHTTPServer((HOST, PORT), Handler)
    except OSError as e:
        print(f"Gagal membuka {HOST}:{PORT}: {e} (mungkin WebUI sudah berjalan)", file=sys.stderr)
        return 1
    print(f"WebUI Process Monitor: http://localhost:{PORT}  (bind {HOST}; Ctrl+C untuk berhenti)", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
