#!/usr/bin/env python3
"""
pemakaian.py — meteran pemakaian Claude & Groq di duet, supaya kelihatan bagian mana yang boros.

  /pemakaian  (di duet)        ringkasan sesi ini
  reditor pemakaian [--hari 7] rekap dari .reditor-work/pemakaian.jsonl

Dicatat per panggilan: jenis (briefing, eksekusi, diskusi, penutup, riset, op, chat), durasi, token
(masukan, cache baca, keluaran) dan biaya bila Claude Code melaporkannya. Tidak ada isi percakapan yang disimpan.
"""
import argparse
import json
import os
import sys
import time
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOG = os.path.join(ROOT, ".reditor-work", "pemakaian.jsonl")
SESI_BESAR = 60_000  # token masukan per panggilan eksekusi -> sarankan /baru
TTY = sys.stdout.isatty()


def _c(kode, s):
    return f"\033[{kode}m{s}\033[0m" if TTY else s


def _int(x):
    try:
        return int(x or 0)
    except (TypeError, ValueError):
        return 0


def dari_claude(jenis, hasil, status):
    """Entri dari pesan 'result' stream-json Claude Code (boleh None)."""
    hasil = hasil or {}
    u = hasil.get("usage") or {}
    return {"t": time.time(), "model": "claude", "jenis": jenis, "status": status,
            "dtk": round((hasil.get("duration_ms") or 0) / 1000, 1),
            "masuk": _int(u.get("input_tokens")) + _int(u.get("cache_creation_input_tokens")),
            "cache": _int(u.get("cache_read_input_tokens")), "keluar": _int(u.get("output_tokens")),
            "usd": float(hasil.get("total_cost_usd") or 0), "giliran": _int(hasil.get("num_turns"))}


def dari_groq(jenis, usage, dtk=0.0):
    u = usage or {}
    return {"t": time.time(), "model": "groq", "jenis": jenis, "status": "ok", "dtk": round(dtk, 1),
            "masuk": _int(u.get("prompt_tokens")), "cache": 0, "keluar": _int(u.get("completion_tokens")),
            "usd": 0.0, "giliran": 1}


class Meter:
    def __init__(self, path=LOG):
        self.path, self.sesi = path, []

    def catat(self, entri):
        self.sesi.append(entri)
        try:
            os.makedirs(os.path.dirname(self.path), exist_ok=True)
            with open(self.path, "a", encoding="utf-8") as f:
                f.write(json.dumps(entri) + "\n")
        except OSError:
            pass

    def ringkasan(self, judul="Pemakaian sesi ini"):
        return ringkas(self.sesi, judul)


METER = Meter()


def catat(entri):
    METER.catat(entri)


def ringkas(entri, judul):
    if not entri:
        return _c(90, f"{judul}: belum ada panggilan.")
    per = defaultdict(lambda: {"n": 0, "masuk": 0, "cache": 0, "keluar": 0, "dtk": 0.0, "usd": 0.0, "kuota": 0})
    for e in entri:
        k = per[(e["model"], e["jenis"])]
        k["n"] += 1
        for f in ("masuk", "cache", "keluar", "dtk", "usd"):
            k[f] += e.get(f) or 0
        k["kuota"] += e.get("status") == "kuota"
    baris = [_c(96, judul + ":"), f"{'model/jenis':<20}{'panggil':>8}{'token masuk':>13}{'cache':>10}{'keluar':>9}{'dtk':>7}"]
    tot_claude = sum(v["masuk"] + v["keluar"] for (m, _), v in per.items() if m == "claude") or 1
    for (m, j), v in sorted(per.items(), key=lambda kv: (kv[0][0], -kv[1]["masuk"])):
        porsi = f"  {100 * (v['masuk'] + v['keluar']) / tot_claude:.0f}%" if m == "claude" else ""
        baris.append(f"{m + '/' + j:<20}{v['n']:>8}{v['masuk']:>13,}{v['cache']:>10,}{v['keluar']:>9,}{v['dtk']:>7.0f}{porsi}")
    usd = sum(v["usd"] for v in per.values())
    n_claude = sum(v["n"] for (m, _), v in per.items() if m == "claude")
    n_groq = sum(v["n"] for (m, _), v in per.items() if m == "groq")
    baris.append(f"Claude {n_claude}× · Groq {n_groq}×" + (f" · biaya Claude dilaporkan ${usd:.3f}" if usd else ""))
    baris += [_c(33, "Saran: " + s) for s in saran(entri, per)]
    return "\n".join(baris)


def saran(entri, per):
    out = []
    eks = [e for e in entri if e["model"] == "claude" and e["jenis"] == "eksekusi"]
    if eks and eks[-1]["masuk"] + eks[-1]["cache"] > SESI_BESAR:
        out.append(f"sesi Claude utama sudah besar (±{(eks[-1]['masuk'] + eks[-1]['cache']) // 1000}k token/panggilan): "
                   "ketik /baru untuk topik baru.")
    b = per.get(("claude", "briefing"))
    if b and b["n"] >= 3 and per.get(("claude", "eksekusi"), {}).get("n", 0) < b["n"] / 2:
        out.append("banyak briefing tapi jarang dikirim ke Claude: riset kecil/coba-coba lebih hemat lewat `reditor riset`.")
    d = per.get(("claude", "diskusi"))
    if d and d["n"] >= 6:
        out.append("diskusi memakan banyak panggilan Claude: 2 ronde biasanya cukup (`/diskusi 2 ...`).")
    if any(e.get("status") == "kuota" for e in entri):
        out.append("kuota sempat habis: perintah kecil pakai /op, ide/draf pakai /groq.")
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(prog="reditor pemakaian", description="Rekap pemakaian Claude & Groq dari duet.")
    ap.add_argument("--hari", type=float, default=7)
    a = ap.parse_args(argv)
    batas = time.time() - a.hari * 86400
    entri = []
    if os.path.exists(LOG):
        with open(LOG, encoding="utf-8") as f:
            for ln in f:
                try:
                    e = json.loads(ln)
                except ValueError:
                    continue
                if e.get("t", 0) >= batas:
                    entri.append(e)
    print(ringkas(entri, f"Pemakaian {a.hari:g} hari terakhir"))


if __name__ == "__main__":
    main()
