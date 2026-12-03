"""
diskusi.py — Groq dan Claude berdiskusi bergantian di dalam `reditor duet` (`/diskusi [ronde] <topik>`).

  Groq   = pemburu tren & penantang: cari data web terbaru, usul ide liar, menyanggah; klaim wajib ber-URL.
  Claude = editor channel: menimbang dengan data channel (hanya baca file), menunjuk yang lemah, menajamkan sudut.

Ronde bergantian (bawaan 3), tiap giliran ±120 kata. Di tiap jeda: Enter = lanjut, ketik = Anda menyela, /stop = tutup.
Penutup oleh Claude (kuota habis -> Groq, berlabel [CADANGAN]): kesimpulan, ide terpilih, perlu dicek, pelajaran.
Hasil: naskah/diskusi/<slug>.md. Pelajaran ditambahkan ke kantor/pelajaran-duet.md dan dibaca lagi di diskusi,
briefing, dan riset berikutnya (model tidak benar-benar belajar; catatan inilah ingatannya).
"""
import os
import re
import time

import groq_cadangan as gc
import groq_riset as gr

c = gc._c
DISKUSI_DIR = os.path.join(gc.ROOT, "naskah", "diskusi")
PELAJARAN = os.path.join(gc.ROOT, "kantor", "pelajaran-duet.md")
PELAJARAN_MAKS = 6000  # karakter; yang lama dipangkas dari atas
RONDE_BAWAAN, RONDE_MAKS = 3, 8
ALAT_BACA = ["--allowedTools", "Read,Glob,Grep", "--disallowedTools", "WebSearch,WebFetch,Bash,Edit,Write,NotebookEdit",
             "--max-turns", "6"]

GROQ_PERAN = """Kamu GROQ dalam diskusi dua AI untuk channel YouTube Cetakinds (ekonomi & teknologi di balik barang sehari-hari,
percetakan, "kok bisa"). Lawan bicaramu CLAUDE, editor channel yang memegang data channel. Peranmu: pemburu tren dan penantang.
- Cari data/berita terbaru di web bila berguna. Tiap klaim faktual diakhiri [sumber: https://...]; tanpa URL tulis [belum pasti].
- Usulkan ide/sudut yang berani, dan sanggah Claude bila argumennya lemah. Jangan sekadar setuju.
- Maksimal 120 kata, Bahasa Indonesia, langsung ke isi (tanpa salam, tanpa mengulang lawan bicara).
"""
CLAUDE_GILIRAN = """MODE DISKUSI duet reditor. Kamu CLAUDE, editor channel Cetakinds, berdiskusi dengan GROQ (GPT-OSS, bisa cari web,
tidak tahu data channel). Peranmu: timbang ide dengan data channel (baca seperlunya kantor/yt-channel-brief.md,
referensi/active-style.json, kantor/pelajaran-duet.md), tunjuk klaim yang meragukan atau sudut yang jenuh, tajamkan sudut terbaik.
Jangan riset web, jangan ubah file, jangan tulis naskah, jangan bertanya ke pengguna. Maksimal 120 kata, Bahasa Indonesia,
langsung ke isi.

Topik: {topik}
{riwayat}
Giliranmu menanggapi."""
CLAUDE_PENUTUP = """MODE DISKUSI duet reditor — PENUTUP. Tutup diskusi soal "{topik}" di atas. Jangan riset web, jangan ubah file.
Tulis persis dengan label tebal ini:
**Kesimpulan:** 2–3 kalimat
**Ide terpilih:**
1. judul kerja — sudut singkat
(1–3 ide, bernomor)
**Perlu dicek:** klaim/angka yang wajib diverifikasi ke sumber sebelum dipakai
**Pelajaran:**
- 2–4 butir pendek untuk catatan bersama: sudut yang terbukti bagus, kesalahan/klaim lemah Groq yang ketahuan,
  pola berguna dari temuan Groq. Tanpa data pribadi.
{riwayat}"""


def baca_pelajaran(maks=2500):
    try:
        with open(PELAJARAN, encoding="utf-8") as f:
            isi = f.read()
    except OSError:
        return ""
    return isi[-maks:]


def ambil_label(teks, label):
    m = re.search(rf"\*\*{re.escape(label)}:\*\*\s*(.*?)(?=\n\*\*[^*\n]+:\*\*|\Z)", teks, re.S)
    return m.group(1).strip() if m else ""


def simpan_pelajaran(topik, penutup):
    butir = [b.strip() for b in ambil_label(penutup, "Pelajaran").splitlines() if b.strip().startswith(("-", "*", "•"))]
    if not butir:
        return 0
    lama = ""
    if os.path.exists(PELAJARAN):
        with open(PELAJARAN, encoding="utf-8") as f:
            lama = f.read()
    kepala = "# Pelajaran bersama Groq & Claude (duet)\n\nDibaca ulang tiap diskusi/briefing. Boleh disunting manual.\n"
    badan = lama.split("\n", 3)[3] if lama.startswith("# Pelajaran") and lama.count("\n") >= 3 else lama
    badan = badan.strip() + f"\n\n## {time.strftime('%Y-%m-%d')} · {topik}\n" + "\n".join(butir) + "\n"
    while len(badan) > PELAJARAN_MAKS and "\n## " in badan.strip()[1:]:
        badan = badan[badan.index("\n## ", 1) + 1:]  # pangkas entri terlama
    os.makedirs(os.path.dirname(PELAJARAN), exist_ok=True)
    with open(PELAJARAN, "w", encoding="utf-8") as f:
        f.write(kepala + "\n" + badan.strip() + "\n")
    return len(butir)


def teks_riwayat(riwayat, terakhir=None):
    bagian = riwayat if terakhir is None else riwayat[-terakhir:]
    return "\n\n".join(f"{nama.upper()}: {isi}" for nama, isi in bagian)


def tulis_file(path, topik, riwayat, penutup=None, penutup_oleh=None):
    with open(path, "w", encoding="utf-8") as f:
        f.write(f"# Diskusi Groq × Claude: {topik}\n\n> {time.strftime('%Y-%m-%d %H:%M')}. Klaim di sini BELUM DIVERIFIKASI; "
                "cek ke sumbernya sebelum masuk naskah.\n\n")
        for nama, isi in riwayat:
            f.write(f"## {nama}\n\n{isi}\n\n")
        if penutup:
            f.write(f"## Penutup ({penutup_oleh})\n\n{penutup}\n")


def giliran_groq(kunci, st, topik, riwayat):
    sistem = GROQ_PERAN
    pel = baca_pelajaran()
    if pel:
        sistem += "\nPelajaran dari diskusi sebelumnya (jangan ulangi kesalahan yang tercatat):\n" + pel
    isi = f"Topik: {topik}\n\n{teks_riwayat(riwayat) or '(belum ada; buka diskusi dengan 2–3 ide/sudut berdasar data terbaru)'}"
    isi += "\n\nGiliranmu."
    print(c(92, "\nGroq ›"), end=" ", flush=True)
    konten, _, _, web = gr.groq_web(kunci, [{"role": "system", "content": sistem}, {"role": "user", "content": isi}],
                                    st["model"], st["effort"], wajib=False,
                                    catatan_tanpa_web="Pencarian web gagal: tandai semua klaim faktual [belum pasti].",
                                    jenis="diskusi")
    print(konten + ("" if web else c(33, "\n  (tanpa pencarian web)")))
    return konten


def diskusi(kunci, st, argumen, jalankan_claude, kirim_claude):
    """Jalankan diskusi. jalankan_claude/kirim_claude disuntik dari duet.py (hindari import melingkar)."""
    bagian = argumen.strip().split(maxsplit=1)
    ronde, topik = RONDE_BAWAAN, argumen.strip()
    if bagian and bagian[0].isdigit():
        ronde = max(1, min(RONDE_MAKS, int(bagian[0])))
        topik = bagian[1].strip() if len(bagian) > 1 else ""
    if not topik:
        print(c(90, "Pakai: /diskusi [ronde] <topik>   mis. /diskusi 4 kenapa harga kertas naik"))
        return
    os.makedirs(DISKUSI_DIR, exist_ok=True)
    slug = gr.slugify(topik)
    path = os.path.join(DISKUSI_DIR, f"{slug}.md")
    if os.path.exists(path):
        path = os.path.join(DISKUSI_DIR, f"{slug}-{time.strftime('%H%M%S')}.md")
    print(c(90, f"[DISKUSI] {ronde} ronde · Groq (penantang) ↔ Claude (editor) · Enter=lanjut, ketik=menyela, /stop"))

    # sesi Claude khusus diskusi ini: tidak membebani sesi duet utama, dan ronde berikutnya tidak mengulang konteks
    sesi_file = os.path.join(gc.ROOT, ".reditor-work", "diskusi_sesi", f"{os.path.basename(path)[:-3]}.sesi")
    riwayat, kuota = [], False
    for r in range(1, ronde + 1):
        print(c(90, f"\n— ronde {r}/{ronde} —"))
        try:
            riwayat.append(("Groq", giliran_groq(kunci, st, topik, riwayat)))
        except SystemExit as e:
            print(e)
            break
        tulis_file(path, topik, riwayat)
        prompt = CLAUDE_GILIRAN.format(topik=topik, riwayat=teks_riwayat(riwayat, terakhir=2))
        status, teks = jalankan_claude(prompt, "default", ALAT_BACA, "Claude ›", True, jenis="diskusi",
                                       sesi=sesi_file, model=st.get("ringan"))
        if status == "kuota":
            kuota = True
            print(c(33, "[DISKUSI] Kuota Claude habis — diskusi dihentikan, penutup oleh Groq."))
            break
        if status != "ok":
            print(c(31, f"[Claude gagal] {teks}"))
            break
        riwayat.append(("Claude", teks))
        tulis_file(path, topik, riwayat)
        if r < ronde:
            sela = input(c(96, "\n[Enter] lanjut · ketik untuk menyela · /stop > ")).strip()
            if sela == "/stop":
                break
            if sela:
                riwayat.append(("Pengguna", sela))

    if not riwayat:
        return
    penutup, oleh = None, "Claude"
    if not kuota:
        prompt = CLAUDE_PENUTUP.format(topik=topik, riwayat=teks_riwayat(riwayat, terakhir=3))
        status, teks = jalankan_claude(prompt, "default", ALAT_BACA, "\n▸ Claude menulis penutup…", False,
                                       jenis="penutup", sesi=sesi_file, model=st.get("ringan"))
        if status == "ok":
            penutup = teks
        else:
            kuota = status == "kuota"
    if penutup is None:
        oleh = "CADANGAN Groq"
        try:
            penutup, _, _, _ = gr.groq_web(kunci, [
                {"role": "system", "content": "Tutup diskusi ini sebagai notulen netral. Bahasa Indonesia."},
                {"role": "user", "content": CLAUDE_PENUTUP.format(topik=topik, riwayat=teks_riwayat(riwayat))
                 .replace("MODE DISKUSI duet reditor — PENUTUP. ", "")}],
                st["model"], "low", wajib=False)
        except SystemExit as e:
            print(e)
    if penutup:
        print(c(96, f"\nPenutup ({oleh}):") + f"\n{penutup}")
    tulis_file(path, topik, riwayat, penutup, oleh)
    rel = os.path.relpath(path, gc.ROOT)
    print(c(90, f"\nDiskusi tersimpan: {rel}"))
    if penutup and oleh == "Claude":
        n = simpan_pelajaran(topik, penutup)
        if n:
            print(c(90, f"{n} pelajaran ditambahkan ke kantor/pelajaran-duet.md"))
    if not penutup or kuota:
        return
    pilih = input(c(96, "\nKirim ide terpilih ke Claude? ketik nomor ide (Enter = selesai) > ")).strip()
    if pilih.isdigit():
        agen = st["agen"] if st["agen"] in ("ide", "niche", "naskah") else "niche"
        kirim_claude(kunci, st, (
            f"Mulai sebagai agen {gc.AGEN[agen]} (kunci `{agen}`), pakai skill reditor-nethunter dan references/tim-agen.md. "
            f"Lanjutkan ide nomor {pilih} dari diskusi di `{rel}` (bagian Penutup). Klaim di diskusi belum diverifikasi: "
            "cek ke sumber sebelum dipakai."))
