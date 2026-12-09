#!/usr/bin/env python3
"""reditor skill — periksa & uji skill Hermes Agent di .agents/skills (pedoman "production-ready skill").

  reditor skill cek [nama]                 pemeriksaan statis: frontmatter (name <=64, description <=1024, version semver),
                                           SKILL.md <=500 baris, semua references/* disebut di SKILL.md, evals/pemicu.json valid,
                                           tidak ada kunci API tertanam
  reditor skill uji <nama> [--model M] [--batas N] [--kasus i,j]
                                           uji pemicu sungguhan: tiap prompt di evals/pemicu.json dijalankan lewat Hermes
                                           (`hermes chat --format stream-json`, skill TIDAK dipramuat, maks 3 giliran) dan dicatat
                                           skill mana yang dimuat (skill_view) -> out/skill-uji-<nama>.json
                                           MEMAKAI KUOTA model (satu panggilan per kasus); jalankan di latar.

Siklus: kasus gagal -> perbaiki description/SKILL.md -> naikkan version -> uji lagi. Laporan "skill tidak jalan" dari
pemakaian nyata ditambahkan sebagai kasus baru di evals/pemicu.json.
"""
import argparse
import glob
import json
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SKILLS = os.path.join(ROOT, ".agents", "skills")
sys.path.insert(0, os.path.join(ROOT, "kantor"))
import hermes  # noqa: E402
OUT = os.path.join(ROOT, "out")
SEMVER = re.compile(r"^\d+\.\d+\.\d+$")
RAHASIA = re.compile(r"(sk-ant-[A-Za-z0-9_-]{20,}|gsk_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|AIza[0-9A-Za-z_-]{30,})")


def _nilai(v):
    v = v.strip()
    if v.startswith("'") and v.endswith("'") and len(v) >= 2:
        return v[1:-1].replace("''", "'")
    if v.startswith('"') and v.endswith('"') and len(v) >= 2:
        return json.loads(v)
    if ": " in v or v.startswith(("'", '"')):
        raise ValueError(f"nilai tanpa kutip mengandung ': ' atau kutip tak seimbang: {v[:60]}...")
    return v


def frontmatter(path):
    """Frontmatter sederhana `kunci: nilai` (satu baris per kunci). Dicocokkan juga dengan PyYAML bila terpasang."""
    teks = open(path, encoding="utf-8").read()
    if not teks.startswith("---"):
        return None, teks
    _, fm, isi = teks.split("---", 2)
    d = {}
    for b in fm.strip().splitlines():
        m = re.match(r"^([A-Za-z_][\w-]*):\s*(.*)$", b)
        if not m:
            raise ValueError(f"baris frontmatter tidak dikenali: {b[:60]}")
        d[m.group(1)] = _nilai(m.group(2))
    try:
        import yaml
        y = yaml.safe_load(fm) or {}
        if str(y.get("description")) != str(d.get("description")):
            raise ValueError("PyYAML membaca description berbeda (kutip/escape salah)")
    except ImportError:
        pass
    return d, isi


def cek_skill(folder):
    """Kembalikan daftar masalah (kosong = lulus) untuk satu folder skill."""
    masalah = []
    nama_folder = os.path.basename(folder.rstrip("/"))
    sk = os.path.join(folder, "SKILL.md")
    if not os.path.exists(sk):
        return [f"{nama_folder}: SKILL.md tidak ada"]
    try:
        fm, _ = frontmatter(sk)
    except Exception as e:  # YAML rusak
        return [f"{nama_folder}: frontmatter bukan YAML valid ({e})"]
    if fm is None:
        return [f"{nama_folder}: SKILL.md tanpa frontmatter ---"]
    nama, desk, ver = fm.get("name"), fm.get("description"), str(fm.get("version", ""))
    if not nama or len(nama) > 64:
        masalah.append(f"{nama_folder}: name kosong / > 64 karakter")
    if nama and nama != nama_folder:
        masalah.append(f"{nama_folder}: name '{nama}' berbeda dengan nama folder")
    if not desk:
        masalah.append(f"{nama_folder}: description kosong")
    elif len(desk) > 1024:
        masalah.append(f"{nama_folder}: description {len(desk)} karakter (> 1024)")
    if not SEMVER.match(ver):
        masalah.append(f"{nama_folder}: version '{ver}' bukan semver (mis. 1.0.0); naikkan tiap update")
    teks = open(sk, encoding="utf-8").read()
    baris = teks.count("\n") + 1
    if baris > 500:
        masalah.append(f"{nama_folder}: SKILL.md {baris} baris (> 500) — pindahkan rincian ke references/")
    for ref in sorted(glob.glob(os.path.join(folder, "references", "*"))):
        if os.path.basename(ref) not in teks:
            masalah.append(f"{nama_folder}: references/{os.path.basename(ref)} tidak disebut di SKILL.md (agen tidak akan membacanya)")
    ev = os.path.join(folder, "evals", "pemicu.json")
    if not os.path.exists(ev):
        masalah.append(f"{nama_folder}: evals/pemicu.json belum ada")
    else:
        try:
            kasus = json.load(open(ev, encoding="utf-8")).get("kasus", [])
            pos = sum(1 for k in kasus if k.get("harus_memicu"))
            neg = sum(1 for k in kasus if not k.get("harus_memicu"))
            if pos < 8 or neg < 4:
                masalah.append(f"{nama_folder}: evals/pemicu.json perlu >= 8 kasus memicu dan >= 4 tidak memicu (sekarang {pos}/{neg})")
            if any(not k.get("prompt") for k in kasus):
                masalah.append(f"{nama_folder}: ada kasus tanpa prompt")
        except ValueError as e:
            masalah.append(f"{nama_folder}: evals/pemicu.json bukan JSON valid ({e})")
    for f in glob.glob(os.path.join(folder, "**", "*"), recursive=True):
        if os.path.isfile(f) and os.path.getsize(f) < 2_000_000:
            try:
                if RAHASIA.search(open(f, encoding="utf-8", errors="ignore").read()):
                    masalah.append(f"{nama_folder}: kemungkinan kunci API tertanam di {os.path.relpath(f, folder)}")
            except OSError:
                pass
    return masalah


def daftar_skill(nama=None):
    if nama:
        return [os.path.join(SKILLS, nama)]
    return sorted(d for d in glob.glob(os.path.join(SKILLS, "*")) if os.path.isdir(d))


def cmd_cek(a):
    total = []
    for d in daftar_skill(a.nama):
        m = cek_skill(d)
        print(("LULUS " if not m else "GAGAL ") + os.path.basename(d))
        for x in m:
            print("  - " + x)
        total += m
    sys.exit(1 if total else 0)


def _jelajah(o, hasil):
    """Cari pemanggilan skill_view (Hermes) di objek JSON apa pun: {"name": "skill_view", "arguments": {"name": "<skill>"}}."""
    if isinstance(o, dict):
        nama = o.get("name") or o.get("tool") or o.get("tool_name")
        if nama in ("skill_view", "skills_view", "load_skill"):
            arg = o.get("arguments") or o.get("args") or o.get("input") or {}
            if isinstance(arg, str):
                try:
                    arg = json.loads(arg)
                except ValueError:
                    m = re.search(r"name['\"]?\s*[:=]\s*['\"]([\w:.-]+)", arg)
                    arg = {"name": m.group(1)} if m else {}
            if isinstance(arg, dict) and arg.get("name"):
                hasil.append(str(arg["name"]).split(":")[-1])
        for v in o.values():
            _jelajah(v, hasil)
    elif isinstance(o, list):
        for v in o:
            _jelajah(v, hasil)


def skill_dimuat(baris):
    """Skill yang dimuat Hermes dalam satu jalan: dari event JSON (skill_view) atau teks `skill_view(name='x')`."""
    dimuat = []
    for b in baris:
        try:
            _jelajah(json.loads(b), dimuat)
        except ValueError:
            dimuat += [m.split(":")[-1] for m in re.findall(r"skill_view\(\s*(?:name\s*=\s*)?['\"]([\w:.-]+)['\"]", b)]
    out = []
    for d in dimuat:
        if d not in out:
            out.append(d)
    return out


def hasil_akhir(baris):
    """Teks terakhir keluaran Hermes (untuk mendeteksi galat provider/kunci)."""
    teks = ""
    for b in baris:
        try:
            ev = json.loads(b)
        except ValueError:
            if b.strip():
                teks = b.strip()
            continue
        if isinstance(ev, dict) and str(ev.get("type", "")).lower() in ("result", "final", "error", "done"):
            teks = str(ev.get("text") or ev.get("result") or ev.get("message") or ev.get("error") or ev.get("type"))
    return teks


def cmd_uji(a):
    ev = os.path.join(SKILLS, a.nama, "evals", "pemicu.json")
    if not os.path.exists(ev):
        sys.exit(f"tidak ada {ev}")
    kasus = json.load(open(ev, encoding="utf-8"))["kasus"]
    pilih = [int(x) for x in a.kasus.split(",")] if a.kasus else range(len(kasus))
    hasil = []
    for i in pilih:
        if a.batas and len(hasil) >= a.batas:
            break
        k = kasus[i]
        if not hermes.bin_hermes():
            sys.exit("Hermes Agent belum terpasang: curl -fsSL https://hermes-agent.nousresearch.com/install.sh | bash")
        cmd = hermes.perintah(k["prompt"], model=a.model, diam=False, format_json=True, max_turns=3, sumber="tool")
        try:
            r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=300)
            baris = (r.stdout + "\n" + r.stderr).splitlines()
            dimuat = skill_dimuat(baris)
            akhir = hasil_akhir(baris)
            if re.search(r"(401|unauthori[sz]ed|invalid api key|no provider configured)", akhir, re.I):
                sys.exit(f"Hermes belum bisa memanggil model ({akhir[:160]}). Cek `hermes model` dan kunci 9Router.")
            # keluar karena batas giliran itu wajar: yang dinilai hanya skill yang dimuat
            err = None if r.returncode == 0 or dimuat else (akhir[:200] or f"exit {r.returncode}")
        except subprocess.TimeoutExpired as e:
            dimuat, err = [], str(e)
        benar = (a.nama in dimuat) == bool(k.get("harus_memicu"))
        hasil.append({"i": i, "prompt": k["prompt"], "harus_memicu": bool(k.get("harus_memicu")), "dimuat": dimuat, "benar": benar, "error": err})
        print(f"[{'OK' if benar else 'XX'}] #{i} {k['prompt'][:60]!r} -> {dimuat or '-'}" + (f"  ({err})" if err else ""), flush=True)
    pos = [h for h in hasil if h["harus_memicu"]]
    neg = [h for h in hasil if not h["harus_memicu"]]
    ring = {
        "skill": a.nama, "model": a.model, "kasus": len(hasil),
        "tingkat_pemicu": round(sum(h["benar"] for h in pos) / len(pos), 3) if pos else None,
        "salah_picu": sum(1 for h in neg if not h["benar"]),
        "gagal": [h for h in hasil if not h["benar"]],
        "hasil": hasil,
    }
    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, f"skill-uji-{a.nama}.json")
    json.dump(ring, open(p, "w", encoding="utf-8"), indent=2, ensure_ascii=False)
    print(f"tingkat pemicu {ring['tingkat_pemicu']}  salah picu {ring['salah_picu']}  -> {p}")


def main(argv=None):
    ap = argparse.ArgumentParser(prog="reditor skill", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("cek"); p.add_argument("nama", nargs="?"); p.set_defaults(fn=cmd_cek)
    p = sp.add_parser("uji"); p.add_argument("nama"); p.add_argument("--model"); p.add_argument("--batas", type=int)
    p.add_argument("--kasus"); p.set_defaults(fn=cmd_uji)
    a = ap.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()
