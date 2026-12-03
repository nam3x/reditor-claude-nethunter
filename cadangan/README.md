# cadangan/ — Groq (GPT-OSS 120B): cadangan + periset

Dua alat, kunci API sama:
- `reditor cadangan` — chat saat kuota Claude habis (di bawah).
- `reditor riset` — Groq riset web dan menulis prompt, Claude yang mengeksekusi (bagian "Periset untuk Claude").
- `reditor duet` — keduanya dalam satu terminal (bagian "Duet").
- `reditor op` / `/op` — Groq sebagai operator perintah kecil (bagian "Operator").

`reditor cadangan` dipakai **hanya saat kuota Claude habis**. Terpisah total dari jalur Claude: tidak mengubah WebUI/Studio
(`claude -p`), `reditor multi`, maupun laporan kantor. Hanya Python standar, tanpa `pip install`.

## Pasang kunci (sekali)
Buat kunci di <https://console.groq.com/keys>, lalu simpan di file kunci reditor yang sama dengan Pixabay/Pexels:

```bash
mkdir -p ~/.config/reditor
echo 'GROQ_KEY=gsk_xxxxxxxx' >> ~/.config/reditor/keys
chmod 600 ~/.config/reditor/keys
reditor cadangan cek
```
(Atau `export GROQ_API_KEY=gsk_...`.)

## Pakai
| Perintah | Fungsi |
|---|---|
| `reditor cadangan` | chat interaktif, asisten umum Studio Cetakinds |
| `reditor cadangan --agen naskah` | chat sebagai agen tim (`kepala ide niche naskah editor vfx sfx`); peran diambil dari `references/tim-agen.md` |
| `reditor cadangan -p "5 ide video soal kertas"` | sekali jalan, hasil ke stdout |
| `cat naskah/draf.txt \| reditor cadangan --agen naskah -p -` | kirim isi file lewat stdin |
| `reditor cadangan --simpan ...` | simpan percakapan ke `naskah/cadangan/` (tidak ikut di-commit) |
| `reditor cadangan --model openai/gpt-oss-20b` | model lebih ringan/cepat (atau env `REDITOR_GROQ_MODEL`) |

Di dalam chat: `/reset`, `/simpan`, `/model <id>`, `/effort low|medium|high`, `/exit`.

## Batasan (beda dengan Claude)
- Tidak bisa riset web, menjalankan `reditor ...`, atau membaca/mengubah file proyek. Cocok untuk tahap hulu:
  ide, sudut niche, draf naskah, judul/deskripsi, rancangan SFX dalam bentuk teks.
- Klaim faktual ditandai `[perlu cek sumber]`; wajib dicek ulang (oleh Claude atau manual) sebelum tampil di video.
- Aturan tim tetap: setelah naskah VO selesai, berhenti dan tunggu VO.
- Saat Claude kembali tersedia, lanjutkan dari file di `naskah/cadangan/`.

## Periset untuk Claude (`reditor riset`)
Groq memakai **browser search** bawaannya (berjalan di server Groq, tanpa kunci tambahan) untuk riset web, lalu menulis
prompt. Riset web jadi tidak memakan kuota Claude.

```bash
reditor riset "ide video soal harga kertas naik" --agen ide
#  -> naskah/riset/ide-video-soal-harga-kertas-naik.md        temuan + URL sumber (BELUM DIVERIFIKASI)
#  -> naskah/riset/ide-video-soal-harga-kertas-naik.prompt.txt prompt untuk Claude
# baca dulu file .md-nya, lalu:
reditor riset kirim ide-video-soal-harga-kertas-naik           # buka Claude Code dengan prompt itu
reditor riset kirim ide-video-soal-harga-kertas-naik --cetak   # cetak saja, untuk ditempel ke WebUI Studio
reditor riset daftar
```

- Claude tetap **membuka URL sumber dan mencocokkan** tiap fakta sebelum dipakai (aturan Sumber Fakta), tapi tidak riset dari nol.
- Prompt Groq hanya arahan/usulan; kemauan Anda, Aturan Keras skill, dan arahan Kepala Divisi tetap menang.
- `--effort low` (bawaan) disarankan Groq untuk browser search; naikkan ke `medium` bila hasil tipis.
- Ada jeda baca dari Anda di antara Groq dan Claude (sengaja tidak otomatis penuh) supaya salah riset tidak langsung jadi naskah.

## Duet: Groq + Claude dalam satu terminal (`reditor duet`)
```bash
reditor duet --agen naskah          # jeda nyala (disarankan)
reditor duet --agen ide --langsung  # tanpa jeda
```
Tiap pesan: **Claude briefing dulu (selalu)**: membaca `kantor/yt-channel-brief.md`, gaya referensi aktif, dan arahan
Kepala Divisi, lalu menulis brief riset (tujuan, sudut, kata kunci, sumber prioritas, pertanyaan wajib, yang dihindari)
tanpa riset web dan tanpa mengubah file. Kuota habis/gagal → Groq diberi isi file data channel mentah sebagai gantinya.
Lalu Groq riset web sesuai brief → ringkasan + jumlah URL + prompt tampil → pilih `[1] kirim ke Claude  [2] riset ulang
[3] edit prompt  [4] batal` → Claude (`claude -p`, sesi berlanjut antar-pesan) mengerjakan di folder reditor, progres
alatnya tampil. Bila kuota Claude habis, Groq otomatis melanjutkan sebagai draf **[CADANGAN GROQ]** ke `naskah/cadangan/`.

| Di dalam duet | Fungsi |
|---|---|
| `/claude <teks>` | langsung ke Claude tanpa riset (mis. menjawab pilihan bernomor Claude, "lanjutkan") |
| `/groq <teks>` | tanya Groq saja |
| `/op <permintaan>` | Groq menjalankan perintah kecil reditor (bagian "Operator") |
| `/diskusi [n] <topik>` | Groq & Claude berdiskusi n ronde (bawaan 3), lihat bagian "Diskusi" |
| `/langsung on\|off` | matikan/nyalakan jeda |
| `/agen <kunci>` | ganti agen (`-` = umum) |
| `/baru` | sesi Claude baru |
| `/keluar` | selesai |

- Claude di mode ini tidak bisa meminta izin/bertanya interaktif; ia menulis pilihan bernomor, Anda balas dengan `/claude 2`.
- `--mode` = permission mode Claude (bawaan `auto`, sama dengan WebUI Studio). Render/ubah banyak file lebih aman lewat
  `reditor riset kirim <slug>` (Claude interaktif).
- Hasil: riset `naskah/riset/<slug>.md`, prompt `.prompt.txt`, jawaban Claude `.claude.md`.

## Diskusi Groq × Claude (`/diskusi` di dalam duet)
```
/diskusi kenapa harga kertas naik        # 3 ronde
/diskusi 5 ide konten kemasan UMKM       # 5 ronde (maks 8)
```
- **Groq = pemburu tren & penantang**: cari data web terbaru, usul ide berani, menyanggah; tiap klaim wajib ber-URL.
- **Claude = editor channel**: menimbang dengan data channel (hanya baca file), menunjuk klaim lemah/sudut jenuh,
  menajamkan sudut. Tiap giliran ±120 kata.
- Di tiap jeda: **Enter** lanjut, **ketik** untuk menyela (masuk ke obrolan sebagai suara Anda), **/stop** tutup.
- Penutup Claude: kesimpulan, 1–3 ide terpilih, yang perlu dicek, pelajaran → lalu bisa langsung kirim nomor ide ke Claude
  (agen Ide/Niche/Naskah). Kuota habis di tengah → diskusi berhenti, penutup ditulis Groq berlabel [CADANGAN].
- Hasil lengkap: `naskah/diskusi/<slug>.md` (belum diverifikasi).
- **"Saling belajar"**: model tidak benar-benar belajar; butir *Pelajaran* dari penutup Claude ditambahkan ke
  `kantor/pelajaran-duet.md` (dipangkas otomatis ±6000 karakter, boleh Anda sunting) dan dibaca ulang di diskusi,
  briefing, dan riset berikutnya.
- Biaya: n ronde = n panggilan Claude + 1 penutup.

## Operator: Groq untuk perintah kecil (`reditor op`, `/op`)
Pembagian kerja: **Claude** menulis (naskah, kode Remotion, adegan baru, perbaikan bug, verifikasi fakta);
**Groq** menjalankan perintah kecil yang jelas.

```
/op buat still stick hp128
/op render ulang hp128 pakai --paksa
/op turunkan volume musik hp128 jadi 0.1 lalu build
/op lihat laporan agen
/op cek log render terakhir
```
- Hanya alat terbatas (function calling Groq), **tanpa shell bebas**: subperintah `reditor` dari daftar putih
  (`doctor`, `produksi`, `stick build|still|thumb|render`, `gaya list|rekomendasi|coba|bench`, `fx list`,
  `lapor --lihat|--lihat-arahan`, `kantor status`, `riset daftar`, `channel laporan`, `export`, `clean`), baca file di
  folder proyek/naskah/out/docs, lihat isi folder, ganti **nilai** kunci yang sudah ada di `studio/projects/<slug>/manifest.json`.
- Semua aksi yang mengubah sesuatu minta **[y/N]** dulu. Manifest dicadangkan ke `manifest.json.bak`.
- Render/produksi jalan di latar; log di `.reditor-work/op/`, cek dengan `/op cek log ...`.
- Minta yang butuh berpikir (naskah, kode, adegan baru) → Groq menjawab "Ini tugas Claude: /claude ...".
- Tetap bisa dipakai saat kuota Claude habis.

## Hemat kuota Claude & meteran pemakaian
Duet sengaja dibuat hemat:
- **Briefing** jalan di konteks kosong (tidak memuat riwayat sesi utama yang makin panjang) dengan **model ringan**
  (`--claude-ringan`, bawaan `haiku`; kalau tidak tersedia otomatis pakai model bawaan). Brief tersimpan di file riset,
  jadi Claude eksekutor tetap tahu isinya.
- **Diskusi** memakai sesi Claude sendiri per topik + model ringan, jadi tidak membebani sesi utama.
- **Eksekusi** (pekerjaan sungguhan) memakai sesi utama + model bawaan, supaya kualitas tetap.
- `/op` dan `/groq` tidak memakai kuota Claude sama sekali.

Meteran:
```
/pemakaian                 # di duet: ringkasan sesi ini + saran hemat (juga tampil otomatis saat /keluar)
reditor pemakaian --hari 7 # rekap seminggu
```
Isinya per jenis (briefing, eksekusi, diskusi, penutup, riset, op, chat): jumlah panggilan, token masuk/cache/keluar,
durasi, porsi token Claude, dan saran, misalnya "sesi utama sudah besar, ketik /baru" atau "diskusi 2 ronde cukup".
Model ringan bisa diganti: `reditor duet --claude-ringan sonnet`, atau `--claude-ringan ''` untuk selalu model bawaan
(juga lewat env `REDITOR_CLAUDE_RINGAN`).
