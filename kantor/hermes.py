#!/usr/bin/env python3
"""Adaptor Hermes Agent untuk reditor — satu-satunya jalur AI di repo ini (Hermes -> 9Router).

Semua bagian reditor yang butuh AI (kru Studio Film, chat Studio WebUI, terminal `reditor multi`, `reditor riset`,
skill gaya animasi di `reditor belajar`, uji pemicu skill) memanggil Hermes lewat modul ini:

  perintah(prompt, ...)   -> argv `hermes chat ...` (dipakai juga oleh skrip shell)
  jalankan(prompt, ...)   -> (kode_keluar, teks) satu kali jalan non-interaktif (`-Q`, jawaban akhir saja)
  interaktif(prompt, ...) -> buka sesi Hermes di terminal dengan prompt pertama

Hermes membaca AGENTS.md di akar repo sebagai konteks proyek dan skill dari .agents/skills (via skills.external_dirs)
atau ~/.hermes/skills (ditautkan installer). Model & provider diatur di Hermes sendiri (`hermes model`, mis. 9Router
dengan combo-gratis / combo-bayar); `model=` di sini hanya menimpa untuk satu panggilan.

Lingkungan: REDITOR_HERMES (bawaan: hermes), HERMES_HOME (bawaan: ~/.hermes).
"""
import json
import os
import re
import shutil
import subprocess

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SKILL_UTAMA = "reditor-nethunter"


def bin_hermes():
    """Path perintah hermes, atau None bila belum terpasang."""
    nama = os.environ.get("REDITOR_HERMES", "hermes")
    if os.path.sep in nama:
        return nama if os.path.exists(nama) else None
    return shutil.which(nama) or next((p for p in (os.path.expanduser("~/.local/bin/hermes"),) if os.path.exists(p)), None)


def perintah(prompt=None, *, skill=None, model=None, gambar=None, lanjut=False, sesi=None, diam=True,
             max_turns=None, toolsets=None, format_json=False, sumber="tool"):
    """Susun argv `hermes chat`. prompt=None -> sesi interaktif tanpa pesan awal."""
    h = bin_hermes() or os.environ.get("REDITOR_HERMES", "hermes")
    cmd = [h, "chat"]
    if diam:
        cmd.append("-Q")
    for s in ([skill] if isinstance(skill, str) else (skill or [])):
        cmd += ["-s", s]
    if model:
        cmd += ["-m", model]
    if toolsets:
        cmd += ["--toolsets", toolsets if isinstance(toolsets, str) else ",".join(toolsets)]
    if max_turns:
        cmd += ["--max-turns", str(max_turns)]
    if sesi:
        cmd += ["--resume", sesi]
    elif lanjut:
        cmd.append("--continue")
    if gambar:
        cmd += ["--image", gambar]
    if format_json:
        cmd += ["--format", "stream-json"]
    if sumber and diam:
        cmd += ["--source", sumber]
    if prompt is not None:
        cmd += ["-q", prompt]
    return cmd


class HermesTidakAda(RuntimeError):
    pass


def jalankan(prompt, *, timeout=900, cwd=None, env=None, **kw):
    """Satu kali jalan non-interaktif. Kembalikan (kode, stdout+stderr)."""
    if not bin_hermes():
        raise HermesTidakAda("Hermes Agent belum terpasang (curl -fsSL https://hermes-agent.nousresearch.com/install.sh | bash)")
    try:
        r = subprocess.run(perintah(prompt, **kw), capture_output=True, text=True, timeout=timeout, cwd=cwd or ROOT,
                           env={**os.environ, **(env or {})})
    except subprocess.TimeoutExpired:
        return 124, f"Hermes melewati batas waktu {timeout} dtk"
    return r.returncode, (r.stdout or "") + ("\n" + r.stderr if r.stderr and r.stderr.strip() else "")


def interaktif(prompt=None, *, cwd=None, **kw):
    """Buka sesi Hermes di terminal (pengguna bisa menjawab langsung)."""
    if not bin_hermes():
        raise HermesTidakAda("Hermes Agent belum terpasang")
    return subprocess.run(perintah(prompt, diam=False, sumber=None, **kw), cwd=cwd or ROOT).returncode


_ID_SESI = re.compile(r"(?:session(?:_id)?|sesi)\s*[:=]?\s*`?([0-9]{8}_[0-9]{6}_[0-9a-f]{4,}|[0-9a-f]{8}-[0-9a-f-]{27,})", re.I)


def id_sesi(teks):
    """Ambil ID sesi Hermes dari keluaran -Q (baris info sesi), untuk melanjutkan dengan --resume."""
    m = _ID_SESI.findall(teks or "")
    return m[-1] if m else None


def bersihkan(teks):
    """Buang baris info sesi Hermes dari jawaban akhir."""
    baris = [b for b in (teks or "").splitlines() if not re.match(r"^\s*(session(?:_id)?|sesi)\b", b, re.I)]
    return "\n".join(baris).strip()


def model_aktif():
    """Model/provider Hermes saat ini (untuk `reditor doctor`)."""
    if not bin_hermes():
        return ""
    for k in ("model.default", "model"):
        try:
            r = subprocess.run([bin_hermes(), "config", "get", k], capture_output=True, text=True, timeout=20)
            if r.returncode == 0 and r.stdout.strip():
                return r.stdout.strip().splitlines()[0]
        except (OSError, subprocess.TimeoutExpired):
            return ""
    return ""


# ---------------------------------------------------------------- keluaran --format stream-json
# Skema JSONL Hermes belum dibakukan di sini, jadi pengurainya longgar: kenali pemanggilan alat, galat, potongan teks
# (delta), dan hasil akhir; baris non-JSON dianggap teks biasa (Hermes lama tanpa stream-json tetap terbaca).

def ringkas_alat(nama, arg):
    arg = arg if isinstance(arg, dict) else {}
    for k in ("command", "cmd", "path", "file_path", "pattern", "url", "query", "name", "description", "prompt"):
        if arg.get(k):
            return f"{nama}: {str(arg[k]).replace(chr(10), ' ')[:160]}"
    return str(nama)


def teks_event(m):
    """Ambil teks dari satu event (text/delta/content/message/...)."""
    for k in ("text", "delta", "content", "message", "response", "final", "output_text"):
        v = m.get(k)
        if isinstance(v, str) and v.strip():
            return v
        if isinstance(v, dict):
            t = teks_event(v)
            if t:
                return t
        if isinstance(v, list):
            t = "".join(x.get("text", "") for x in v if isinstance(x, dict) and isinstance(x.get("text"), str))
            if t.strip():
                return t
    return ""


def _alat_dari(m):
    tc = m.get("tool_call") or m.get("function") or {}
    nama = m.get("name") or m.get("tool") or m.get("tool_name") or tc.get("name") or "alat"
    arg = m.get("arguments") or m.get("args") or m.get("input") or tc.get("arguments") or {}
    if isinstance(arg, str):
        try:
            arg = json.loads(arg)
        except ValueError:
            arg = {"command": arg}
    return str(nama), arg


def urai_baris(line):
    """Satu baris keluaran Hermes -> (daftar event, id_sesi|None).

    Event: {"kind": "text"|"delta"|"tool"|"error"|"result", "text": ...}. "delta" = potongan yang disambung tanpa baris baru;
    "result" membawa teks jawaban akhir (bisa kosong) dan menandai selesai.
    """
    line = line.rstrip("\n")
    if not line.strip():
        return [], None
    try:
        m = json.loads(line)
    except ValueError:
        return [{"kind": "text", "text": line}], id_sesi(line)
    if not isinstance(m, dict):
        return [{"kind": "text", "text": line}], None
    sid = m.get("session_id") or m.get("session")
    sid = sid if isinstance(sid, str) else None
    t = str(m.get("type") or m.get("event") or "").lower()
    if "tool" in t and any(x in t for x in ("call", "start", "use", "progress")):
        nama, arg = _alat_dari(m)
        return [{"kind": "tool", "text": ringkas_alat(nama, arg)}], sid
    if "error" in t or m.get("is_error"):
        return [{"kind": "error", "text": (teks_event(m) or line)[:600]}], sid
    if "tool" in t:            # hasil alat: tidak ditampilkan
        return [], sid
    if any(x in t for x in ("delta", "chunk", "token", "partial")):
        txt = teks_event(m)
        return ([{"kind": "delta", "text": txt}] if txt else []), sid
    if any(x in t for x in ("result", "final", "done", "complete", "end")):
        return [{"kind": "result", "text": teks_event(m)}], sid
    if t in ("session", "session_start", "start", "init", "system", "usage", "status", "thinking", "reasoning"):
        return [], sid
    txt = teks_event(m)
    return ([{"kind": "text", "text": txt}] if txt else []), sid


class Rakit:
    """Rakit event menjadi satu jawaban utuh tanpa dobel (pesan per pesan + hasil akhir yang mengulang isinya)."""

    def __init__(self):
        self.teks = ""
        self.alat = []
        self.galat = []
        self.selesai = False
        self._delta = False

    def tambah(self, ev):
        """Kembalikan event yang perlu diteruskan ke UI (None bila duplikat)."""
        k, x = ev["kind"], ev.get("text") or ""
        if k == "tool":
            self.alat.append(x)
            return ev
        if k == "error":
            self.galat.append(x)
            return ev
        if k == "delta":
            self._delta = True
            self.teks += x
            return ev
        if k == "text":
            if self._delta:            # teks utuh setelah delta = pengulangan
                if x.strip() and x.strip() in self.teks:
                    return None
            if x.strip() and self.teks.strip().endswith(x.strip()):
                return None
            tambahan = ("\n\n" if self.teks and not self._delta else "") + x
            if self._delta and self.teks:
                tambahan = "\n\n" + x
            self._delta = False
            self.teks += tambahan
            return {"kind": "delta", "text": tambahan}
        if k == "result":
            self.selesai = True
            x = x.strip()
            if x and x not in self.teks:
                tambahan = ("\n\n" if self.teks else "") + x
                self.teks += tambahan
                return {"kind": "delta", "text": tambahan}
            return None
        return ev
