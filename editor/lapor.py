#!/usr/bin/env python3
"""Tulis laporan satu agen ke kantor/laporan.json .

Contoh:
  reditor lapor naskah "Naskah 'Kok bisa es puter pakai garam' selesai, 2 sumber/angka." \
      --menunggu "Rekam voiceover" --angka "Naskah siap=1 naskah"
  reditor lapor sfx --kosongkan          # hapus semua butir agen sfx
  reditor lapor --lihat                  # tampilkan laporan semua agen

Kunci agen: kepala, ide, niche, naskah, editor, vfx, sfx.
Arahan Kepala Divisi untuk semua agen (menggantikan arahan lama):
  reditor lapor kepala "Episode es puter, Shorts 60 dtk" --arahan "Gaya stick-figure" --arahan "Tanpa musik ber-lirik"
  reditor lapor --lihat-arahan    # tampilkan arahan aktif saja (dibaca tiap agen sebelum mulai)
"menunggu" = butuh keputusan pengguna ; "mendesak" = perlu segera.
Jangan tulis nominal uang, nomor rekening, atau data pribadi (file ini dibaca alat lain dan bisa terbawa saat dibagikan).
"""
import argparse
import json
import os
import sys
import time

AGEN = ["kepala", "ide", "niche", "naskah", "editor", "vfx", "sfx"]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILE = os.path.join(ROOT, "kantor", "laporan.json")


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("agen", nargs="?", choices=AGEN)
    ap.add_argument("ringkasan", nargs="?", help="satu kalimat ringkasan hari ini")
    ap.add_argument("--menunggu", action="append", default=None, help="butir yang menunggu keputusan (boleh berulang)")
    ap.add_argument("--mendesak", action="append", default=None, help="butir mendesak (boleh berulang)")
    ap.add_argument("--angka", action="append", default=None, help='"Label=nilai", mis. "Ide baru=5 ide"')
    ap.add_argument("--arahan", action="append", default=None, help="arahan Kepala Divisi untuk semua agen (boleh berulang; hanya untuk kepala)")
    ap.add_argument("--lihat-arahan", action="store_true", help="tampilkan arahan aktif Kepala Divisi")
    ap.add_argument("--status", choices=["jalan", "selesai", "gagal"], default="selesai",
                    help="jalan = tahap dimulai (catat waktu mulai); selesai/gagal = tahap berakhir (durasi dihitung)")
    ap.add_argument("--kosongkan", action="store_true", help="hapus laporan agen ini")
    ap.add_argument("--lihat", action="store_true", help="tampilkan laporan semua agen")
    a = ap.parse_args()

    data = {}
    if os.path.exists(FILE):
        with open(FILE, encoding="utf-8") as f:
            data = json.load(f)

    if a.lihat_arahan:
        arahan = data.get("kepala", {}).get("arahan", [])
        print("\n".join(f"{i}. {x}" for i, x in enumerate(arahan, 1)) if arahan else "(belum ada arahan Kepala Divisi)")
        return 0
    if a.arahan is not None and a.agen != "kepala":
        print("--arahan hanya untuk agen kepala", file=sys.stderr)
        return 2

    if a.lihat or not a.agen:
        for k in AGEN:
            r = data.get(k, {})
            print(f"[{k}] {r.get('status', '-')}: {r.get('ringkasan', '-')}")
            for m in r.get("arahan", []):
                print(f"   > {m}")
            for m in r.get("menunggu", []):
                print(f"   ! {m}")
            for m in r.get("mendesak", []):
                print(f"   !! {m}")
        return 0

    if a.kosongkan:
        data[a.agen] = {}
    else:
        r = data.get(a.agen, {})
        now = time.time()
        if a.ringkasan is not None:
            r["ringkasan"] = a.ringkasan.strip()
        if a.status == "jalan" or "mulai" not in r:
            r["mulai"] = now
        r["status"] = a.status
        r["waktu"] = now
        r["durasi_dtk"] = None if a.status == "jalan" else round(now - r["mulai"], 1)
        if a.menunggu is not None:
            r["menunggu"] = [m for m in a.menunggu if m.strip()]
        if a.mendesak is not None:
            r["mendesak"] = [m for m in a.mendesak if m.strip()]
        if a.arahan is not None:
            r["arahan"] = [m.strip() for m in a.arahan if m.strip()]
        if a.angka is not None:
            ang = []
            for item in a.angka:
                if "=" not in item:
                    print(f"format --angka salah: {item!r} (pakai Label=nilai)", file=sys.stderr)
                    return 2
                lab, nil = item.split("=", 1)
                ang.append({"label": lab.strip(), "nilai": nil.strip()})
            r["angka"] = ang
        data[a.agen] = r

    tmp = FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")
    os.replace(tmp, FILE)
    print(f"laporan {a.agen} diperbarui -> kantor/laporan.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
