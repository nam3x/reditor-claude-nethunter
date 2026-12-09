#!/usr/bin/env python3
"""reditor agen — pintu Hermes Agent untuk channel Cetakinds (satu-satunya jalur AI reditor).

  reditor hermes [prompt]                 buka Hermes interaktif di folder reditor (skill reditor-nethunter dimuat)
  reditor tanya "<prompt>" [--model M]    satu pertanyaan/perintah sekali jalan, jawaban ke layar
  reditor riset "<topik>" [--model M]     riset bersumber -> naskah/riset/<slug>.md (bahan; fakta tetap dicek ke sumber)
  reditor riset daftar                    daftar file riset

Model diatur di Hermes (`hermes model`, provider 9Router: combo-gratis / combo-bayar); --model menimpa sekali jalan.
"""
import argparse
import datetime
import glob
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hermes  # noqa: E402

ROOT = hermes.ROOT
RISET = os.path.join(ROOT, "naskah", "riset")

PROMPT_RISET = """Riset untuk video channel Cetakinds. Topik: {topik}

Ikuti skill reditor-nethunter (references/tim-agen.md, peran Ide/Niche). Pakai pencarian web. Untuk setiap fakta (angka,
tanggal, nama, sebab-akibat) cantumkan sumber yang benar-benar kamu buka: judul, penerbit, tahun, URL. Klaim yang tidak bisa
diverifikasi tandai "(belum terverifikasi)". Jangan mengarang URL.
Tulis hasilnya ke file {path} dengan bagian: Ringkasan, Fakta Kunci (bernomor + sumber), Sudut Cerita/Hook (3 usulan),
Target Penonton, Sumber. Jangan menulis naskah voiceover, jangan render, jangan mengubah file lain.
Setelah selesai, balas satu baris: "OK {path}"."""


def slug(s, n=48):
    return re.sub(r"[^a-z0-9]+", "-", s.lower())[:n].strip("-") or "riset"


def wajib_hermes():
    if not hermes.bin_hermes():
        sys.exit("Hermes Agent belum terpasang: curl -fsSL https://hermes-agent.nousresearch.com/install.sh | bash")


def cmd_hermes(a):
    wajib_hermes()
    sys.exit(hermes.interaktif(" ".join(a.prompt) or None, skill=hermes.SKILL_UTAMA, model=a.model))


def cmd_tanya(a):
    wajib_hermes()
    kode, out = hermes.jalankan(" ".join(a.prompt), skill=hermes.SKILL_UTAMA, model=a.model, timeout=a.batas)
    print(hermes.bersihkan(out))
    sys.exit(kode)


def cmd_riset(a):
    if a.topik == ["daftar"]:
        for f in sorted(glob.glob(os.path.join(RISET, "*.md"))):
            print(os.path.relpath(f, ROOT))
        return
    wajib_hermes()
    topik = " ".join(a.topik).strip()
    if not topik:
        sys.exit('reditor riset "<topik>"')
    os.makedirs(RISET, exist_ok=True)
    path = os.path.join(RISET, f"{datetime.date.today():%Y%m%d}-{slug(topik)}.md")
    rel = os.path.relpath(path, ROOT)
    print(f"Hermes meriset: {topik}\n-> {rel}", flush=True)
    kode, out = hermes.jalankan(PROMPT_RISET.format(topik=topik, path=rel), skill=hermes.SKILL_UTAMA, model=a.model,
                                timeout=a.batas, max_turns=40)
    if kode == 0 and os.path.exists(path):
        print(f"OK {rel} — bahan belum diverifikasi: cocokkan tiap fakta ke sumbernya sebelum masuk video.")
        return
    print(hermes.bersihkan(out)[-1500:])
    sys.exit(f"riset gagal (kode {kode}); file {rel} {'ada' if os.path.exists(path) else 'tidak dibuat'}")


def main(argv=None):
    ap = argparse.ArgumentParser(prog="reditor", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    for nama, fn in (("hermes", cmd_hermes), ("tanya", cmd_tanya)):
        p = sp.add_parser(nama)
        p.add_argument("prompt", nargs="*")
        p.add_argument("--model")
        p.add_argument("--batas", type=int, default=900)
        p.set_defaults(fn=fn)
    p = sp.add_parser("riset")
    p.add_argument("topik", nargs="*")
    p.add_argument("--model")
    p.add_argument("--batas", type=int, default=1800)
    p.set_defaults(fn=cmd_riset)
    a = ap.parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()
