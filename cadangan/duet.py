#!/usr/bin/env python3
"""
duet.py — Groq + Claude bekerja bersama dalam SATU terminal (`reditor duet`).

Tiap pesan Anda:
  1. Groq (GPT-OSS + browser_search) riset web + menyusun prompt  -> naskah/riset/<slug>.md + .prompt.txt
  2. Jeda: [1] kirim ke Claude  [2] riset ulang  [3] edit prompt  [4] batal   (lewati dengan --langsung)
  3. Claude Code (`claude -p`, sesi berlanjut) mengerjakan di folder reditor -> naskah/riset/<slug>.claude.md
  4. Kuota Claude habis -> Groq melanjutkan sebagai draf, berlabel [CADANGAN GROQ] -> naskah/cadangan/

Perintah di dalam duet:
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
import groq_riset as gr  # noqa: E402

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
  <perintah biasa>   Groq riset web + susun prompt -> Anda pilih [1] kirim ke Claude ...
                     cocok untuk: "ide video soal harga kertas", "naskah 60 dtk kenapa tinta mahal"
  /claude <teks>     ngobrol LANGSUNG dengan Claude (tanpa riset), mis. diskusi ide channel, jawab pilihan bernomor
  /groq <teks>       ngobrol dengan Groq saja
  /langsung on|off   tanpa/dengan jeda sebelum kirim ke Claude
  /agen <kunci>      kepala ide niche naskah editor vfx sfx   ( - = umum )
  /baru              sesi Claude baru          /keluar   selesai"""


def kena_kuota(teks):
    t = (teks or "").lower()
    return any(k in t for k in KUOTA)


def ringkas_tool(name, inp):
    inp = inp or {}
    for k in ("command", "file_path", "pattern", "url", "query", "description"):
        if inp.get(k):
            return f"{name}: {str(inp[k]).replace(chr(10), ' ')[:120]}"
    return name


def baca_sesi():
    try:
        with open(SESSION_FILE, encoding="utf-8") as f:
            return f.read().strip() or None
    except OSError:
        return None


def tulis_sesi(sid):
    os.makedirs(os.path.dirname(SESSION_FILE), exist_ok=True)
    with open(SESSION_FILE, "w", encoding="utf-8") as f:
        f.write(sid or "")


def jalankan_claude(prompt, mode):
    """Jalankan claude -p (stream-json), tampilkan progres. Kembalikan (status, teks) status: ok|kuota|gagal."""
    if not os.path.exists(CLAUDE_BIN):
        return "gagal", "perintah `claude` tidak ditemukan (pasang Claude Code dulu)"
    argv = [CLAUDE_BIN, "-p", prompt, "--output-format", "stream-json", "--verbose",
            "--permission-mode", mode, "--append-system-prompt", CLAUDE_SYS]
    sid = baca_sesi()
    if sid:
        argv += ["--resume", sid]
    teks, hasil, galat = [], None, False
    print(c(95, "▸ Claude bekerja…"))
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
            if m.get("session_id") and t in ("system", "result"):
                tulis_sesi(m["session_id"])
            if t == "assistant":
                for blok in (m.get("message") or {}).get("content") or []:
                    if blok.get("type") == "text" and blok.get("text", "").strip():
                        teks.append(blok["text"])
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
        return "kuota", pesan.strip()
    if hasil is None or galat or kode != 0:
        return "gagal", (pesan.strip() or f"claude keluar dengan kode {kode}")[-800:]
    dur = (hasil.get("duration_ms") or 0) / 1000
    print(c(90, f"  ✓ Claude selesai {dur:.0f} dtk"))
    return "ok", "\n\n".join(teks) or (hasil.get("result") or "")


def cadangan_groq(kunci, agen, model, prompt, riset_md=None):
    """Kuota Claude habis: Groq melanjutkan sebagai draf."""
    print(c(33, "\n[CADANGAN GROQ] Kuota Claude habis — Groq melanjutkan sebagai DRAF (tanpa akses file/perintah)."))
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
    while True:
        print(c(95, f"▸ Groq riset web… (agen {gc.AGEN.get(st['agen'], 'umum')})"))
        try:
            r = gr.buat_riset(kunci, perintah, st["agen"], st["model"], st["effort"])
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
    a = ap.parse_args(argv)

    kunci = gc.baca_kunci()
    if a.baru:
        tulis_sesi("")
    st = {"agen": a.agen, "langsung": a.langsung, "mode": a.mode, "model": a.model, "effort": a.effort}
    if not os.path.exists(CLAUDE_BIN):
        print(c(33, "Perintah `claude` tidak ditemukan: duet hanya bisa riset (Groq) + cadangan."))
    print(c(90, f"[DUET] Groq {st['model']} → Claude ({st['mode']}) · jeda {'mati' if st['langsung'] else 'nyala'} · "
                "/claude /groq /langsung /agen /baru /keluar"))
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
        elif cmd == "/groq":
            if arg:
                print(c(92, "Groq > "), end="", flush=True)
                gc.tanya(kunci, [{"role": "system", "content": gc.system_prompt(st["agen"])},
                                 {"role": "user", "content": arg}], st["model"], "medium")
        elif cmd.startswith("/"):
            print(BANTUAN)
        else:
            putaran(kunci, st, masuk)


if __name__ == "__main__":
    main()
