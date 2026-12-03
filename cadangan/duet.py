#!/usr/bin/env python3
"""
duet.py — Groq + Claude bekerja bersama dalam SATU terminal (`reditor duet`).

Tiap pesan Anda:
  0. Briefing (selalu): Claude membaca data channel + arahan Kepala Divisi dan menulis brief riset (tanpa web,
     hanya baca file). Kuota habis/gagal -> Groq diberi data channel mentah.
  1. Groq (GPT-OSS + browser_search) riset web + menyusun prompt  -> naskah/riset/<slug>.md + .prompt.txt
  2. Jeda: [1] kirim ke Claude  [2] riset ulang  [3] edit prompt  [4] batal   (lewati dengan --langsung)
  3. Claude Code (`claude -p`, sesi berlanjut) mengerjakan di folder reditor -> naskah/riset/<slug>.claude.md
  4. Kuota Claude habis -> Groq melanjutkan sebagai draf, berlabel [CADANGAN GROQ] -> naskah/cadangan/

Perintah di dalam duet:
  /op <permintaan>  Groq menjalankan perintah kecil reditor (daftar putih, konfirmasi [y/N]); lihat operator_groq.py
  /diskusi [n] <topik>  Groq & Claude berdiskusi n ronde (bawaan 3), Anda boleh menyela; lihat diskusi.py
  /claude <teks>    langsung ke Claude tanpa riset Groq (mis. "lanjutkan", jawab pilihan bernomor Claude)
  /groq <teks>      tanya Groq saja (tanpa riset web, tanpa Claude)
  /langsung on|off  matikan/nyalakan jeda sebelum kirim ke Claude
  /agen <kunci>     ganti agen (kepala ide niche naskah editor vfx sfx) atau "-" untuk umum
  /baru             mulai sesi Claude baru        /keluar   selesai

Claude tidak bisa menjawab prompt izin/AskUserQuestion dalam mode ini: ia menulis pilihan bernomor,
Anda membalas dengan /claude <jawaban>. Pekerjaan berat (render, ubah banyak file) lebih aman lewat
`reditor riset kirim <slug>` (Claude interaktif).
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import groq_cadangan as gc  # noqa: E402
import diskusi as dk  # noqa: E402
import groq_riset as gr  # noqa: E402
import operator_groq as og  # noqa: E402
import pemakaian as pm  # noqa: E402

c = gc._c
CLAUDE_BIN = shutil.which("claude") or os.path.expanduser("~/.local/bin/claude")
SESSION_FILE = os.path.join(gc.ROOT, ".reditor-work", "duet_session")
MODES = ["auto", "acceptEdits", "plan", "bypassPermissions", "default"]
CLAUDE_SYS = (
    "Kamu bekerja dalam mode duet reditor: Groq menyiapkan riset web + prompt, kamu mengeksekusi. Pengguna di terminal "
    "HP dan TIDAK bisa menjawab prompt izin atau AskUserQuestion: bila butuh keputusan, tulis pertanyaan singkat dengan "
    "pilihan bernomor lalu berhenti (pengguna membalas lewat /claude). Fakta dari file naskah/riset/ wajib dicocokkan ke "
    "URL sumbernya sebelum dipakai. Render panjang jalankan di latar (nohup ... &) dan sebutkan file log-nya. "
    "Jawab ringkas dalam Bahasa Indonesia.")
KUOTA = ("usage limit", "limit reached", "rate limit", "rate_limit", "quota", "credit balance", "out of credits",
         "overloaded", "5-hour limit", "weekly limit", "limit will reset")


BANTUAN = """Cara pakai duet:
  <perintah biasa>   Claude briefing -> Groq riset web sesuai brief + susun prompt -> Anda pilih [1] kirim ke Claude ...
                     cocok untuk: "ide video soal harga kertas", "naskah 60 dtk kenapa tinta mahal"
  /claude <teks>     ngobrol LANGSUNG dengan Claude (tanpa riset), mis. diskusi ide channel, jawab pilihan bernomor
  /groq <teks>       ngobrol dengan Groq saja
  /op <permintaan>   Groq sebagai OPERATOR perintah kecil: render ulang, still, cek status/laporan, ganti 1 nilai manifest
                     (daftar putih, aksi pengubah minta [y/N]). Menulis kode/naskah/adegan = /claude
  /diskusi [n] <topik>  Groq (penantang, cari web) dan Claude (editor channel) berdiskusi n ronde (bawaan 3);
                     Enter=lanjut, ketik=menyela, /stop. Hasil naskah/diskusi/, pelajaran ke kantor/pelajaran-duet.md
  /langsung on|off   tanpa/dengan jeda sebelum kirim ke Claude
  /agen <kunci>      kepala ide niche naskah editor vfx sfx   ( - = umum )
  /pemakaian         ringkasan pemakaian Claude & Groq sesi ini (+ saran hemat); rekap: reditor pemakaian
  /baru              sesi Claude baru          /keluar   selesai (ringkasan pemakaian tampil otomatis)"""


def kena_kuota(teks):
    t = (teks or "").lower()
    return any(k in t for k in KUOTA)


def ringkas_tool(name, inp):
    inp = inp or {}
    for k in ("command", "file_path", "pattern", "url", "query", "description"):
        if inp.get(k):
            return f"{name}: {str(inp[k]).replace(chr(10), ' ')[:120]}"
    return name


def baca_sesi(path=None):
    try:
        with open(path or SESSION_FILE, encoding="utf-8") as f:
            return f.read().strip() or None
    except OSError:
        return None


def tulis_sesi(sid, path=None):
    path = path or SESSION_FILE
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.write(sid or "")


MODEL_RINGAN = os.environ.get("REDITOR_CLAUDE_RINGAN", "haiku")  # briefing & diskusi; "" = model bawaan


def jalankan_claude(prompt, mode, ekstra=(), label="▸ Claude bekerja…", tampil_teks=True, jenis="eksekusi",
                    sesi=None, model=None):
    """Jalankan claude -p (stream-json). Kembalikan (status, teks), status ok|kuota|gagal.

    sesi: None = sesi duet utama (berlanjut); "baru" = konteks kosong, tidak disimpan (murah);
          path file = sesi terpisah (mis. satu diskusi). model: alias Claude Code (haiku/sonnet/opus) atau None.
    Model ringan gagal (mis. tidak tersedia) -> diulang sekali dengan model bawaan.
    """
    hasil_ = _jalankan_claude(prompt, mode, ekstra, label, tampil_teks, jenis, sesi, model)
    if hasil_[0] == "gagal" and model and "dihentikan" not in hasil_[1]:
        print(c(33, f"  model '{model}' gagal, diulang dengan model bawaan…"))
        hasil_ = _jalankan_claude(prompt, mode, ekstra, label, tampil_teks, jenis, sesi, None)
    return hasil_


def _jalankan_claude(prompt, mode, ekstra, label, tampil_teks, jenis, sesi, model):
    if not os.path.exists(CLAUDE_BIN):
        return "gagal", "perintah `claude` tidak ditemukan (pasang Claude Code dulu)"
    argv = [CLAUDE_BIN, "-p", prompt, "--output-format", "stream-json", "--verbose",
            "--permission-mode", mode, "--append-system-prompt", CLAUDE_SYS, *ekstra]
    if model:
        argv += ["--model", model]
    file_sesi = None if sesi == "baru" else (sesi or SESSION_FILE)
    sid = baca_sesi(file_sesi) if file_sesi else None
    if sid:
        argv += ["--resume", sid]
    teks, hasil, galat = [], None, False
    print(c(95, label))
    try:
        proc = subprocess.Popen(argv, cwd=gc.ROOT, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                stdin=subprocess.DEVNULL, text=True, bufsize=1)
    except OSError as e:
        return "gagal", str(e)
    try:
        for line in proc.stdout:
            try:
                m = json.loads(line)
            except ValueError:
                continue
            t = m.get("type")
            if file_sesi and m.get("session_id") and t in ("system", "result"):
                tulis_sesi(m["session_id"], file_sesi)
            if t == "assistant":
                for blok in (m.get("message") or {}).get("content") or []:
                    if blok.get("type") == "text" and blok.get("text", "").strip():
                        teks.append(blok["text"])
                        if tampil_teks:
                            print(blok["text"])
                    elif blok.get("type") == "tool_use":
                        print(c(90, "  · " + ringkas_tool(blok.get("name", "?"), blok.get("input"))))
            elif t == "result":
                hasil = m
                galat = bool(m.get("is_error")) or m.get("subtype") not in (None, "success")
    except KeyboardInterrupt:
        proc.terminate()
        print(c(33, "\n[dihentikan]"))
        return "gagal", "dihentikan pengguna"
    err = proc.stderr.read()
    kode = proc.wait()
    pesan = ((hasil or {}).get("result") or "") + "\n" + err
    if kena_kuota(pesan) and (galat or kode != 0 or hasil is None):
        pm.catat(pm.dari_claude(jenis, hasil, "kuota"))
        return "kuota", pesan.strip()
    if hasil is None or galat or kode != 0:
        pm.catat(pm.dari_claude(jenis, hasil, "gagal"))
        return "gagal", (pesan.strip() or f"claude keluar dengan kode {kode}")[-800:]
    e = pm.dari_claude(jenis, hasil, "ok")
    pm.catat(e)
    token = f" · {e['masuk'] + e['cache']:,} masuk / {e['keluar']:,} keluar" if e["masuk"] or e["keluar"] else ""
    print(c(90, f"  ✓ Claude selesai {e['dtk']:.0f} dtk{token}"))
    return "ok", (hasil.get("result") or "").strip() or "\n\n".join(teks)


BRIEF_ALAT = ["--allowedTools", "Read,Glob,Grep", "--disallowedTools", "WebSearch,WebFetch,Bash,Edit,Write,NotebookEdit",
              "--max-turns", "8"]
BRIEF_PROMPT = """MODE BRIEFING duet reditor. Groq (GPT-OSS, bisa cari web tapi tidak tahu apa pun soal channel ini) akan riset
topik di bawah. Tugasmu HANYA menulis brief riset untuk Groq, berdasarkan data channel. Jangan riset web, jangan ubah file,
jangan tulis naskah, jangan bertanya balik (tulis asumsi di brief bila perlu).

Baca seperlunya (lewati yang tidak ada): kantor/yt-channel-brief.md, referensi/active-style.json dan profil yang ditunjuknya,
referensi/cetakinds-base-style.md, kantor/pelajaran-duet.md (pelajaran diskusi sebelumnya). Arahan Kepala Divisi aktif:
{arahan}

Topik/perintah pengguna: {perintah}
Agen yang nanti mengerjakan: {agen}

Tulis brief maksimal 220 kata, pakai label tebal persis ini (tanpa judul #):
**Tujuan:** ...
**Sudut yang dicari:** 2–3 sudut, dikaitkan ke pola yang menang di channel
**Kata kunci pencarian:** 5–8 frasa (Indonesia dan Inggris)
**Sumber prioritas:** jenis/nama sumber
**Pertanyaan wajib dijawab:** 3–5 butir
**Hindari:** sudut jenuh, klaim yang sering keliru, larangan dari arahan
Jawab HANYA brief-nya."""
KONTEKS_FILE = [("kantor/yt-channel-brief.md", 3500), ("referensi/active-style.json", 1500),
                ("referensi/cetakinds-base-style.md", 1500), ("kantor/pelajaran-duet.md", 2000)]


def arahan_kepala():
    try:
        with open(os.path.join(gc.ROOT, "kantor", "laporan.json"), encoding="utf-8") as f:
            arahan = json.load(f).get("kepala", {}).get("arahan", [])
    except (OSError, ValueError, AttributeError):
        arahan = []
    return "\n".join(f"{i}. {x}" for i, x in enumerate(arahan, 1)) or "(belum ada arahan Kepala Divisi)"


def konteks_lokal():
    """Cadangan saat briefing Claude tidak bisa: bahan mentah data channel untuk Groq (tanpa kuota Claude)."""
    bagian_ = [f"Arahan Kepala Divisi:\n{arahan_kepala()}"]
    for rel, maks in KONTEKS_FILE:
        try:
            with open(os.path.join(gc.ROOT, rel), encoding="utf-8") as f:
                isi = f.read(maks + 1)
        except OSError:
            continue
        bagian_.append(f"Isi {rel}{' (dipotong)' if len(isi) > maks else ''}:\n{isi[:maks]}")
    return "\n\n".join(bagian_)


def briefing(st, perintah):
    """Claude menulis brief riset (selalu jalan). Kembalikan (brief, asal). Gagal/kuota -> data channel mentah."""
    prompt = BRIEF_PROMPT.format(arahan=arahan_kepala(), perintah=perintah, agen=gc.AGEN.get(st["agen"], "belum ditentukan"))
    status, teks = jalankan_claude(prompt, "default", BRIEF_ALAT, "▸ Briefing: Claude menyusun brief riset untuk Groq…",
                                   tampil_teks=False, jenis="briefing", sesi="baru", model=st.get("ringan"))
    if status == "ok" and teks.strip():
        print(c(96, "\nBrief dari Claude:") + f"\n{teks.strip()}")
        return teks.strip(), "Claude"
    alasan = "kuota Claude habis" if status == "kuota" else f"briefing gagal ({teks[:120]})"
    print(c(33, f"[briefing] {alasan} — Groq diberi data channel mentah saja."))
    return konteks_lokal(), "data channel mentah, tanpa briefing Claude"


def cadangan_groq(kunci, agen, model, prompt, riset_md=None):
    """Kuota Claude habis: Groq melanjutkan sebagai draf."""
    print(c(33, "\n[CADANGAN GROQ] Kuota Claude habis — Groq melanjutkan sebagai DRAF (tanpa akses file/perintah). "
                "Perintah kecil (render, still, status) tetap bisa lewat /op."))
    isi = prompt
    if riset_md and os.path.exists(riset_md):
        with open(riset_md, encoding="utf-8") as f:
            isi = f"Bahan riset:\n{f.read()}\n\n---\n{prompt}"
    pesan = [{"role": "system", "content": gc.system_prompt(agen)}, {"role": "user", "content": isi}]
    print(c(92, "Groq > "), end="", flush=True)
    jawab = gc.tanya(kunci, pesan, model, "medium")
    if jawab:
        pesan.append({"role": "assistant", "content": jawab})
        path = gc.simpan(pesan, agen, model)
        print(c(90, f"Draf disimpan: {os.path.relpath(path, gc.ROOT)} — lanjutkan dengan Claude saat kuota kembali."))


def tampil_riset(r):
    for judul in ("Ringkasan", "Belum pasti"):
        isi = gr.bagian(r["konten"], judul)
        if isi and isi.strip("- \n"):
            print(c(96, f"\n{judul}:") + f"\n{isi}")
    n = len(r["sumber"])
    print(c(32 if n else 33, f"\n{n} URL sumber") + c(90, f" · {os.path.relpath(r['md'], gc.ROOT)}"))
    print(c(90, "\n--- prompt untuk Claude ---"))
    print(r["prompt"])


def edit_prompt(path):
    editor = os.environ.get("EDITOR") or shutil.which("nano") or shutil.which("vi")
    if editor:
        subprocess.call([editor, path])
    else:
        tambah = input("Tambahan arahan (satu baris): ").strip()
        if tambah:
            with open(path, "a", encoding="utf-8") as f:
                f.write(f"\nTambahan dari pengguna: {tambah}\n")
    with open(path, encoding="utf-8") as f:
        return f.read()


def simpan_hasil_claude(slug, teks):
    path = os.path.join(gr.RISET_DIR, f"{slug}.claude.md")
    with open(path, "a", encoding="utf-8") as f:
        f.write(f"\n## Claude · {time.strftime('%Y-%m-%d %H:%M')}\n\n{teks}\n")
    return path


def kirim_claude(kunci, st, prompt, slug=None, riset_md=None):
    status, teks = jalankan_claude(prompt, st["mode"])
    if status == "ok":
        if slug:
            print(c(90, f"  hasil: {os.path.relpath(simpan_hasil_claude(slug, teks), gc.ROOT)}"))
    elif status == "kuota":
        cadangan_groq(kunci, st["agen"], st["model"], prompt, riset_md)
    else:
        print(c(31, f"[Claude gagal] {teks}"))


def putaran(kunci, st, perintah):
    brief, asal = briefing(st, perintah)
    while True:
        print(c(95, f"▸ Groq riset web sesuai brief… (agen {gc.AGEN.get(st['agen'], 'umum')})"))
        try:
            r = gr.buat_riset(kunci, perintah, st["agen"], st["model"], st["effort"], brief=brief, asal_brief=asal)
        except SystemExit as e:
            print(e)
            return
        tampil_riset(r)
        prompt = r["prompt"]
        if st["langsung"]:
            return kirim_claude(kunci, st, prompt, r["slug"], r["md"])
        while True:
            pilih = input(c(96, "\n[1] kirim ke Claude  [2] riset ulang  [3] edit prompt  [4] batal > ")).strip()
            if pilih == "1":
                return kirim_claude(kunci, st, prompt, r["slug"], r["md"])
            if pilih == "2":
                tambah = input("Arahan tambahan untuk riset ulang (Enter = sama): ").strip()
                if tambah:
                    perintah = f"{perintah}\nArahan tambahan: {tambah}"
                break
            if pilih == "3":
                prompt = edit_prompt(r["prompt_path"])
                print(c(90, "Prompt diperbarui."))
            elif pilih in ("4", ""):
                print(c(90, f"Dibatalkan. Riset tetap tersimpan: naskah/riset/{r['slug']}.md"))
                return


def main(argv=None):
    ap = argparse.ArgumentParser(prog="reditor duet", description="Groq + Claude bekerja bersama dalam satu terminal.")
    ap.add_argument("--agen", choices=sorted(gc.AGEN))
    ap.add_argument("--langsung", action="store_true", help="tanpa jeda: hasil Groq langsung dikirim ke Claude")
    ap.add_argument("--mode", choices=MODES, default="auto", help="permission mode Claude (bawaan auto, sama dengan Studio)")
    ap.add_argument("--model", default=gc.MODEL)
    ap.add_argument("--effort", choices=["low", "medium", "high"], default="low", help="effort riset Groq")
    ap.add_argument("--baru", action="store_true", help="mulai sesi Claude baru")
    ap.add_argument("--claude-ringan", default=MODEL_RINGAN, metavar="MODEL",
                    help="model Claude untuk briefing & diskusi (bawaan haiku; '' = model bawaan). Eksekusi tetap model bawaan")
    a = ap.parse_args(argv)

    kunci = gc.baca_kunci()
    if a.baru:
        tulis_sesi("")
    st = {"agen": a.agen, "langsung": a.langsung, "mode": a.mode, "model": a.model, "effort": a.effort,
          "ringan": a.claude_ringan or None}
    if not os.path.exists(CLAUDE_BIN):
        print(c(33, "Perintah `claude` tidak ditemukan: duet hanya bisa riset (Groq) + cadangan."))
    print(c(90, f"[DUET] briefing Claude → Groq {st['model']} → Claude ({st['mode']}) · jeda {'mati' if st['langsung'] else 'nyala'} · "
                "/op /diskusi /claude /groq /pemakaian /baru /keluar · help"))
    while True:
        try:
            masuk = input(c(96, "\nKamu > ")).strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if not masuk:
            continue
        cmd, _, arg = masuk.partition(" ")
        arg = arg.strip()
        if cmd in ("/keluar", "/exit", "keluar", "exit"):
            break
        if cmd in ("/pemakaian", "/hemat"):
            print(pm.METER.ringkasan())
            continue
        if cmd.lower() in ("help", "/help", "bantuan", "/bantuan", "?"):
            print(BANTUAN)
            continue
        if cmd == "/baru":
            tulis_sesi("")
            print(c(90, "Sesi Claude baru dimulai pada pesan berikutnya."))
        elif cmd == "/langsung":
            st["langsung"] = arg.lower() in ("on", "nyala", "ya", "1")
            print(c(90, f"Jeda {'mati' if st['langsung'] else 'nyala'}."))
        elif cmd == "/agen":
            if arg in gc.AGEN or arg == "-":
                st["agen"] = None if arg == "-" else arg
                print(c(90, f"Agen: {gc.AGEN.get(st['agen'], 'umum')}"))
            else:
                print(c(90, "Pilih: " + " ".join(sorted(gc.AGEN)) + "  atau -"))
        elif cmd == "/claude":
            if arg:
                kirim_claude(kunci, st, arg)
        elif cmd == "/op":
            if arg:
                try:
                    og.Operator(kunci, st["model"]).kerjakan(arg)
                except SystemExit as e:
                    print(e)
            else:
                print(c(90, 'Pakai: /op <permintaan>   mis. /op buat still stick hp128'))
        elif cmd == "/diskusi":
            dk.diskusi(kunci, st, arg, jalankan_claude, kirim_claude)
        elif cmd == "/groq":
            if arg:
                print(c(92, "Groq > "), end="", flush=True)
                gc.tanya(kunci, [{"role": "system", "content": gc.system_prompt(st["agen"])},
                                 {"role": "user", "content": arg}], st["model"], "medium")
        elif cmd.startswith("/"):
            print(BANTUAN)
        else:
            putaran(kunci, st, masuk)
    if pm.METER.sesi:
        print(pm.METER.ringkasan())


if __name__ == "__main__":
    main()
