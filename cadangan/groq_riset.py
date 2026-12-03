#!/usr/bin/env python3
"""
groq_riset.py — Groq sebagai "penerjemah" antara pengguna dan Claude:
pengguna memberi perintah → Groq (GPT-OSS + browser_search) riset web & menulis prompt → Claude mengeksekusi.

  reditor riset "video soal harga kertas naik" [--agen ide|niche|naskah|...] [--slug harga-kertas]
                                     → naskah/riset/<slug>.md (temuan + URL, BELUM DIVERIFIKASI)
                                     → naskah/riset/<slug>.prompt.txt (prompt siap untuk Claude)
  reditor riset kirim <slug>         buka Claude Code dengan prompt itu (setelah Anda membacanya)
  reditor riset kirim <slug> --cetak cetak prompt saja (untuk disalin ke WebUI/Studio)
  reditor riset daftar               daftar riset yang ada

Groq hanya menyiapkan bahan. Claude tetap wajib memverifikasi klaim ke URL sumber (aturan Sumber Fakta)
dan mengikuti SKILL.md + tim-agen.md. Kunci API & model sama dengan `reditor cadangan`.
"""
import argparse
import json
import os
import re
import shutil
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import groq_cadangan as gc  # noqa: E402
import pemakaian as pm  # noqa: E402

RISET_DIR = os.path.join(gc.ROOT, "naskah", "riset")  # naskah/* sudah di-.gitignore
URL_RE = re.compile(r"https?://[^\s<>\"'\)\]】|,]+")
CITE_RE = re.compile(r"【[^】]*】")

INSTRUKSI = """Kamu PERISET untuk Studio Cetakinds (channel YouTube Cetakinds: ekonomi & teknologi di balik barang sehari-hari,
percetakan, pertanyaan "kok bisa"). Tugasmu: riset web untuk perintah pengguna, lalu menulis prompt untuk Claude Code
yang akan mengerjakan tugasnya. Kamu TIDAK mengerjakan tugasnya sendiri (tidak menulis naskah final).

Aturan:
- Pakai browser search. Hanya tulis fakta dari halaman yang benar-benar kamu buka; tiap fakta WAJIB diakhiri URL lengkap
  sumbernya dalam format [sumber: https://...]. Tanpa URL = masukkan ke bagian "Belum pasti".
- Angka, tanggal, nama: salin persis dari sumber. Jangan mengarang views/tren/volume pencarian.
- Utamakan sumber Indonesia dan sumber primer (situs resmi, BPS, jurnal, berita arus utama).
- Bahasa Indonesia, ringkas.

Tulis jawaban PERSIS dengan struktur ini (judul bagian jangan diubah):

## Ringkasan
2–4 kalimat: apa yang ditemukan dan sudut paling menarik ("ternyata"-nya).

## Temuan
- fakta 1 [sumber: https://...]
- fakta 2 [sumber: https://...]
(5–12 butir)

## Belum pasti
- klaim yang sumbernya lemah/bertentangan/tidak ketemu, atau "-" bila tidak ada

## Prompt untuk Claude
```text
(prompt untuk Claude: tujuan, agen tim yang mengerjakan, format/durasi bila disebut pengguna, sudut yang disarankan,
batasan dari pengguna. Tulis sebagai ARAHAN dan BAHAN, bukan perintah mutlak. Jangan ulang daftar fakta; cukup rujuk
"lihat file riset".)
```
"""


def slugify(teks, maks=40):
    s = re.sub(r"[^a-z0-9]+", "-", teks.lower()).strip("-")
    return (s[:maks].rstrip("-") or "riset")


def kumpulkan_url(*bagian):
    """URL unik (urutan pertama muncul) dari teks/objek apa pun."""
    hasil = []
    for b in bagian:
        teks = b if isinstance(b, str) else json.dumps(b, ensure_ascii=False)
        for u in URL_RE.findall(teks):
            u = u.rstrip(".;:")
            if u not in hasil:
                hasil.append(u)
    return hasil


def bagian(md, judul):
    m = re.search(rf"^## {re.escape(judul)}\s*$(.*?)(?=^## |\Z)", md, re.M | re.S)
    return m.group(1).strip() if m else ""


def ambil_prompt(md):
    isi = bagian(md, "Prompt untuk Claude")
    m = re.search(r"```(?:text)?\s*\n(.*?)```", isi, re.S)
    return (m.group(1) if m else isi).strip()


def bungkus_prompt(prompt_groq, rel_riset, agen):
    agen_baris = f"Mulai sebagai agen {gc.AGEN[agen]} (kunci `{agen}`). " if agen else ""
    return (
        f"{agen_baris}Pakai skill reditor-nethunter dan references/tim-agen.md seperti biasa.\n"
        f"Bahan riset dari Groq ada di `{rel_riset}` (status: BELUM DIVERIFIKASI).\n"
        "Sebelum memakai fakta dari situ: buka URL sumbernya dan cocokkan; yang tidak cocok/tidak bisa dibuka jangan dipakai "
        "(tandai di laporan). Kamu boleh menambah riset sendiri bila bahan kurang. Arahan di bawah adalah usulan; "
        "kemauan pengguna, Aturan Keras skill, dan arahan Kepala Divisi tetap lebih tinggi.\n\n"
        "--- arahan dari Groq ---\n" + prompt_groq.strip() + "\n"
    )


# Urutan percobaan: (1) wajib cari web, (2) model boleh memilih, (3) tanpa alat. GPT-OSS di Groq kadang gagal
# memformat panggilan browser_search ("Parsing failed") atau tidak mau mencari untuk pesan obrolan
# ("Tool choice is required ..."): dua galat 400 itu diulang dengan langkah berikutnya, bukan dihentikan.
PERCOBAAN = [
    {"tools": [{"type": "browser_search"}], "tool_choice": "required"},
    {"tools": [{"type": "browser_search"}], "tool_choice": "auto"},
    {"tools": [{"type": "browser_search"}], "tool_choice": "auto"},
    {},
]
GALAT_ULANG = ("parsing failed", "failed_generation", "did not call a tool", "tool choice is required",
               "tool_use_failed", "output_parse_failed")


def _pesan_galat(e):
    try:
        isi = e.read().decode("utf-8", "ignore")
    except Exception:
        isi = ""
    try:
        err = json.loads(isi).get("error", {})
        return f"{err.get('message', '')} {err.get('code', '')}".strip(), isi
    except ValueError:
        return isi[:300], isi


def groq_web(kunci, pesan, model, effort, catat=print, wajib=True, catatan_tanpa_web="", jenis="riset"):
    """Panggil Groq dengan browser_search + fallback berurutan. Kembalikan (konten, alat, usage, pakai_web)."""
    dasar = {"model": model, "messages": pesan, "reasoning_effort": effort, "max_completion_tokens": 8192,
             "stream": False}
    urutan = PERCOBAAN if wajib else PERCOBAAN[1:]
    pesan_akhir, mulai = "", time.time()
    for i, variasi in enumerate(urutan):
        body = dict(dasar, **variasi)
        if not variasi and catatan_tanpa_web:  # tanpa web: jangan pura-pura punya sumber
            body["messages"] = [dict(pesan[0], content=pesan[0]["content"] + "\n" + catatan_tanpa_web), *pesan[1:]]
        try:
            with urllib.request.urlopen(gc._request(kunci, "/chat/completions", body), timeout=300) as r:  # noqa: S310
                data = json.load(r)
        except urllib.error.HTTPError as e:
            msg_galat, _ = _pesan_galat(e)
            pesan_akhir = f"HTTP {e.code} {msg_galat}"
            if e.code == 400 and any(k in msg_galat.lower() for k in GALAT_ULANG) and i < len(urutan) - 1:
                langkah = "tanpa pencarian web" if not urutan[i + 1] else "mencoba lagi"
                catat(gc._c(33, f"[groq] {msg_galat.split('.')[0]} — {langkah}…"))
                continue
            raise SystemExit(gc._c(31, f"[groq] {pesan_akhir}")) from None
        except (urllib.error.URLError, TimeoutError) as e:
            raise SystemExit(gc._c(31, f"[groq] {gc._galat(e)}")) from None
        msg = (data.get("choices") or [{}])[0].get("message") or {}
        konten = CITE_RE.sub("", msg.get("content") or "").strip()
        if konten:
            pm.catat(pm.dari_groq(jenis, data.get("usage"), time.time() - mulai))
            return konten, msg.get("executed_tools") or [], data.get("usage") or {}, bool(variasi)
        pesan_akhir = "jawaban kosong"
    raise SystemExit(gc._c(31, f"[groq] gagal setelah {len(urutan)} percobaan: {pesan_akhir}"))


def panggil_groq(kunci, perintah, agen, model, effort, catat=print, brief=None):
    konteks = f"\nAgen tim yang akan mengerjakan: {gc.AGEN[agen]}." if agen else ""
    if brief:
        konteks += ("\n\nBRIEF RISET (dari Claude / data channel). Ikuti sudut, kata kunci, sumber prioritas, dan larangannya; "
                    "jawab pertanyaan wajibnya di Temuan atau Belum pasti:\n" + brief.strip())
    pesan = [{"role": "system", "content": INSTRUKSI + konteks}, {"role": "user", "content": perintah}]
    konten, alat, usage, web = groq_web(
        kunci, pesan, model, effort, catat,
        catatan_tanpa_web="CATATAN: pencarian web gagal kali ini. Tulis semua klaim faktual di 'Belum pasti'.")
    if not web:
        konten = "> ⚠ Pencarian web gagal: semua klaim di bawah BELUM BERSUMBER.\n\n" + konten
    return konten, alat, usage


def buat_riset(kunci, perintah, agen=None, model=gc.MODEL, effort="low", slug=None, paksa=False, brief=None,
               asal_brief="Claude"):
    """Riset Groq -> tulis .md + .prompt.txt. Kembalikan dict (slug, md, prompt_path, prompt, konten, sumber)."""
    slug = slugify(slug or perintah)
    os.makedirs(RISET_DIR, exist_ok=True)
    md_path = os.path.join(RISET_DIR, f"{slug}.md")
    if os.path.exists(md_path) and not paksa:
        slug = f"{slug}-{time.strftime('%H%M%S')}"
        md_path = os.path.join(RISET_DIR, f"{slug}.md")

    konten, alat, usage = panggil_groq(kunci, perintah, agen, model, effort, brief=brief)
    if not konten.strip():
        raise SystemExit(gc._c(31, "[riset] Groq tidak mengembalikan jawaban. Coba lagi atau --effort medium."))
    konten = CITE_RE.sub("", konten).strip()
    sumber = kumpulkan_url(konten, alat)

    prompt_groq = ambil_prompt(konten) or f"Kerjakan perintah pengguna: {perintah}"
    rel = os.path.relpath(md_path, gc.ROOT)
    prompt = bungkus_prompt(prompt_groq, rel, agen)

    with open(md_path, "w", encoding="utf-8") as f:
        f.write(f"# Riset Groq: {perintah}\n\n"
                f"> **BELUM DIVERIFIKASI.** Dibuat {gc.AGEN.get(agen, 'riset umum')} oleh Groq `{model}` "
                f"pada {time.strftime('%Y-%m-%d %H:%M')}. Claude wajib mencocokkan tiap fakta ke URL-nya sebelum dipakai.\n\n"
                + (f"## Brief riset ({asal_brief})\n\n{re.sub(r'(?m)^#{1,2} ', '### ', brief.strip())}\n\n" if brief else "")
                + f"{konten}\n\n## Semua URL yang dibuka/dirujuk Groq\n"
                + ("\n".join(f"- {u}" for u in sumber) if sumber
                   else "- (tidak ada URL tercatat — perlakukan semua temuan sebagai belum pasti)")
                + "\n")
        if usage:
            f.write(f"\n<!-- token: {json.dumps(usage)} -->\n")
    prompt_path = os.path.join(RISET_DIR, f"{slug}.prompt.txt")
    with open(prompt_path, "w", encoding="utf-8") as f:
        f.write(prompt)
    return {"slug": slug, "md": md_path, "prompt_path": prompt_path, "prompt": prompt,
            "konten": konten, "sumber": sumber}


def riset(a):
    kunci = gc.baca_kunci()
    print(gc._c(90, f"[riset] Groq ({a.model}) sedang riset web… (effort {a.effort})"), file=sys.stderr)
    r = buat_riset(kunci, a.perintah, a.agen, a.model, a.effort, a.slug, a.paksa)
    print(gc._c(32, f"Riset tersimpan: {os.path.relpath(r['md'], gc.ROOT)}") + f"  ({len(r['sumber'])} URL)")
    print(gc._c(32, f"Prompt Claude : naskah/riset/{r['slug']}.prompt.txt"))
    if not r["sumber"]:
        print(gc._c(33, "Peringatan: tidak ada URL sumber. Periksa file riset sebelum dikirim ke Claude."))
    print(gc._c(90, "\n--- prompt ---"))
    print(r["prompt"])
    print(gc._c(96, f"Baca dulu file risetnya, lalu: reditor riset kirim {r['slug']}"))


def cari_slug(slug):
    p = os.path.join(RISET_DIR, f"{slug}.prompt.txt")
    if not os.path.exists(p):
        raise SystemExit(gc._c(31, f"Tidak ada naskah/riset/{slug}.prompt.txt") + " — lihat: reditor riset daftar")
    return p


def kirim(a):
    with open(cari_slug(a.slug), encoding="utf-8") as f:
        prompt = f.read()
    if a.cetak or not shutil.which("claude"):
        if not a.cetak:
            print(gc._c(33, "Perintah `claude` tidak ditemukan; salin prompt di bawah ke Claude/WebUI Studio."), file=sys.stderr)
        print(prompt)
        return
    os.chdir(gc.ROOT)
    os.execvp("claude", ["claude", prompt])  # noqa: S606 — sesi interaktif, pengguna tetap memegang kendali


def daftar(_a):
    if not os.path.isdir(RISET_DIR):
        print("Belum ada riset. Mulai: reditor riset \"<perintah>\"")
        return
    for nama in sorted(os.listdir(RISET_DIR), key=lambda n: os.path.getmtime(os.path.join(RISET_DIR, n)), reverse=True):
        if nama.endswith(".md"):
            with open(os.path.join(RISET_DIR, nama), encoding="utf-8") as f:
                judul = f.readline().removeprefix("# Riset Groq: ").strip()
            print(f"{nama[:-3]:<40} {judul}")


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    if argv and argv[0] in ("kirim", "daftar"):
        ap = argparse.ArgumentParser(prog=f"reditor riset {argv[0]}")
        if argv[0] == "kirim":
            ap.add_argument("slug")
            ap.add_argument("--cetak", action="store_true", help="cetak prompt saja, jangan buka Claude")
        a = ap.parse_args(argv[1:])
        return kirim(a) if argv[0] == "kirim" else daftar(a)

    ap = argparse.ArgumentParser(prog="reditor riset",
                                 description="Groq riset web + tulis prompt; Claude yang mengeksekusi (reditor riset kirim).")
    ap.add_argument("perintah", help='perintah Anda, mis. "ide video soal harga kertas naik"')
    ap.add_argument("--agen", choices=sorted(gc.AGEN), help="agen Claude yang akan mengerjakan")
    ap.add_argument("--slug", help="nama file (bawaan: dari perintah)")
    ap.add_argument("--model", default=gc.MODEL)
    ap.add_argument("--effort", choices=["low", "medium", "high"], default="low",
                    help="low disarankan Groq untuk browser search (lebih hemat token)")
    ap.add_argument("--paksa", action="store_true", help="timpa riset dengan slug yang sama")
    riset(ap.parse_args(argv))


if __name__ == "__main__":
    main()
