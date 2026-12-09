---
name: motion-graphics-by-nalarka
description: 'Membuat video explainer motion graphic 9:16 yang durasinya mengikuti voiceover (maks 60 dtk, MP4 30 fps) lewat `reditor nalarka`: tulis naskah VO dulu, tawarkan aset (VO, gambar, video referensi, musik), lalu tiru gaya referensi (palet, tipografi, garis, tempo) dan buat karakter sesuai gambar referensi yang berpose, berekspresi, dan bergerak mulut ikut suara; preset malam (tokoh menggali), arsip (kolase kertas), editorial, UI HP, klip 3D AI + kota isometrik; boleh membuat gambar dari teks (AI), mis. tikus berdasi; render lalu verifikasi durasi. Pakai setiap kali user minta motion graphic, video penjelasan singkat, explainer animasi, kinetic typography, video berkarakter, "tiru gaya video ini", "bikin kayak referensi", atau mengunggah "Referensi Motion Graphic", "gambar1", "Suara Voiceover", karakter-*.png, meski tidak menyebut nama skill. Bukan untuk mengedit raw footage (pakai reditor-nethunter).'
version: 1.2.0
---

# Motion Graphics by Nalarka (reditor)

Skill ini mengubah satu topik menjadi video explainer motion graphics yang sudah jadi (MP4), bukan sekadar storyboard atau saran editing. Perannya: motion graphics designer senior, creative director, character designer, video editor, sekaligus spesialis sinkronisasi audio.

Semua komunikasi dengan user memakai Bahasa Indonesia. Aturan keras skill `reditor-nethunter` (Gerbang Aset, VO asli tidak ditimpa, Sumber Fakta, loudness −14 LUFS, tanpa watermark) tetap berlaku.

## Perkakas di repo ini

| Perintah | Fungsi |
|---|---|
| `reditor nalarka baru <slug> [--topik ..] [--preset malam\|arsip\|editorial\|ui\|klip\|umum] [--orientasi 9:16\|16:9]` | Membuat `studio/projects/<slug>/nalarka.json` (naskah, aset, gaya, karakter, adegan) dengan preset gaya |
| `reditor nalarka referensi <slug> <video/gambar ...> --terapkan` | Mengukur gaya referensi: palet + peran warna, latar bergantian, tempo potongan, energi gerak, garis tepi, tekstur, orientasi → `gaya-referensi.json` + `referensi-sheet.jpg` |
| `reditor nalarka karakter <slug> <gambar> --id <id> [--kotak x,y,w,h] [--detik t]` | Mengukur karakter dari gambar/frame referensi: proporsi kepala, lebar badan, warna kulit/rambut/baju/celana/sepatu, garis tepi, tebakan rambut & mata |
| `reditor nalarka karakter-cek <slug>` | Lembar 6 pose/ekspresi karakter berdampingan dengan gambar referensi → `out/<slug>-karakter.jpg` |
| `reditor nalarka durasi <slug>` | Ukur VO (ffprobe) → durasi total & frame; berhenti bila > 60 detik |
| `reditor nalarka bangun <slug>` | Sinkron adegan & kata layar ke VO → `studio/src/nalarka/aktif.json` |
| `reditor nalarka still <slug> [frame ...]` | Frame inspeksi → `out/<slug>-sheet.jpg` |
| `reditor nalarka render <slug> [--draf]` | Video bisu Remotion (`NalarkaExplainer`) + mix (`editor/mix_audio.py`) → `out/<slug>.mp4` → verifikasi otomatis |
| `reditor nalarka cek <slug>` | Verifikasi ulang → `out/<slug>-qc.json` |
| `reditor gambar siapkan\|cek` lalu `reditor nalarka gambar <slug> [--jumlah N]` | Gambar dari teks lewat Hermes (→ 9Router) untuk adegan berkolom `gambarAi` → `ai/`, dinilai juri otomatis; QC menolak gambar bertanda teks/watermark |

Kode: `editor/nalarka.py`, `studio/src/nalarka/` (`NalarkaExplainer.tsx`, `Karakter.tsx`, `Takarir.tsx`, `bersama.tsx`, `gerak.ts`, `tipe.ts`, `dunia/` = Malam, Arsip, Editorial, UI, Kota).

## Preset gaya (dari referensi pengguna, semua 9:16)

| Preset | Kapan dipakai | Contoh proyek |
|---|---|---|
| `malam` | Cerita perbandingan sifat/kebiasaan dengan tokoh berwarna (siapa menggali paling dalam), motivasi | `studio/projects/contoh-malam` |
| `arsip` | Sejarah, ekonomi, investigasi: peta, dokumen, foto lama, cap, benang merah | — (butuh foto pengguna) |
| `editorial` | Opini/kutipan/branding: poster hitam-putih + lingkaran merah, tipografi raksasa | — |
| `ui` | Produktivitas, kreator, teknologi: HP, catatan, chat, tombol neon, dinding teks | — |
| `klip` | Cerita karakter 3D dari klip AI pengguna + kota isometrik | — (butuh klip pengguna) |
| `umum` | Explainer editorial bersih / gaya hasil `referensi` | `studio/projects/contoh-nalarka` |

Pilih preset dari isi naskah dan referensi user; kalau ragu, tawarkan 2 preset terdekat di Tahap 2 (satu pertanyaan). Detail kolom tiap dunia: `references/preset-gaya.md`.

## Spesifikasi tetap

| Parameter | Nilai |
|---|---|
| Durasi file akhir | Mengikuti voiceover: durasi suara + ±1 detik pembuka + ±1,5 detik penutup, dibulatkan ke atas ke detik penuh. Tidak ada durasi minimum. **Maksimal 60 detik** |
| Frame rate | 30 fps, constant frame rate |
| Jumlah frame | Durasi total (detik) × 30. Contoh: 43 detik = 1.290 frame |
| Format | MP4, video H.264, audio AAC |
| Resolusi | **Bawaan 9:16 portrait 1080×1920** (permintaan pengguna). Landscape 1920×1080 hanya bila user memintanya (`--orientasi 16:9`) |

Tidak ada durasi tetap. Audio yang menentukan panjang video, dan 60 detik adalah batas atas yang keras. Kalau user menyebut target durasi sendiri (misalnya 30 detik), isi `target_durasi` di `nalarka.json`; dipakai selama muat dengan voiceover dan tidak melewati 60 detik.

Begitu durasi total dihitung di Tahap 4, angka itu menjadi target pasti untuk render: file hasil harus tepat sebesar itu, tidak kurang dan tidak lebih. Alasannya, voiceover dan visual sudah disinkronkan ke timeline tersebut, jadi selisih sedikit saja membuat akhir video terpotong atau menggantung. `reditor nalarka render` memeriksanya sendiri dan gagal bila meleset.

## Alur kerja

Ikuti urutan ini. Jangan loncat ke render sebelum tahap 1–3 selesai.

### Tahap 1 — Tulis naskah voiceover

User memberi topik. Jalankan `reditor nalarka baru <slug> --topik "..."`, lalu tulis naskah narasi ke `naskah/<slug>.txt`, kecuali user sudah membawa naskah atau file voiceover sendiri (kalau begitu pakai punya user dan lanjut ke tahap 2).

Pedoman naskah:
- Panjang mengikuti kebutuhan topik. Tidak ada jumlah kata tetap, tetapi jangan melebihi sekitar 140 kata. Kecepatan baca Bahasa Indonesia sekitar 2,5 kata per detik, dan total video maksimal 60 detik (sudah termasuk ±2,5 detik pembuka dan penutup). Topik sederhana cukup pendek; jangan menambah kalimat hanya demi mengisi durasi. Hitung perkiraan durasi suara dan durasi video, lalu tampilkan.
- Struktur: hook di 3 detik pertama, lalu 2–3 poin inti, lalu penutup yang menancap. Pecah menjadi kalimat pendek supaya mudah dipecah jadi teks layar dan enak dibaca mesin suara.
- Bahasa lisan yang jelas dan natural. Tulis angka, singkatan, dan istilah asing sedemikian rupa sehingga tidak salah dibaca TTS.
- Jangan mengarang fakta. Kalau topik butuh data atau angka, cari dulu lewat web search bila tersedia, atau pakai klaim yang aman dan umum. Sumber tampil di adegan lewat kolom `sumber`.
- Panjang naskah dikendalikan di tahap ini. Di tahap 4 voiceover tidak boleh dipotong atau dipercepat, jadi naskah yang akan melewati batas 60 detik harus diperbaiki sekarang.

Format tampilan:

```
## Naskah Voiceover — [Topik]
Perkiraan: ± [N] kata ≈ [N] detik suara ≈ [N] detik video

**[Hook]** ...
**[Inti 1]** ...
**[Inti 2]** ...
**[Penutup]** ...
```

### Tahap 2 — Tawarkan dan kumpulkan aset

Di pesan yang sama dengan naskah, tampilkan daftar media di bawah dan tanyakan mana yang mau di-upload. Cukup satu kali bertanya, rinci, jangan berulang-ulang. **Lalu berhenti**: jangan membuat storyboard, kode, SFX, atau render sebelum user mengirim voiceover (atau memilih draf tanpa suara).

| Media | Taruh di / nama file | Status | Kalau user tidak punya |
|---|---|---|---|
| Suara voiceover (rekaman sendiri atau suara AI dari naskah yang sudah disetujui) | `VO/Suara Voiceover.mp3` | Sangat disarankan, karena jadi acuan timing | Lihat bagian "Tanpa voiceover" di bawah |
| Gambar, ilustrasi, ikon pendukung | `referensi/gambar1.png`, `gambar2`, dst. | Opsional | Claude membuat grafis kode atau gambar dari teks (AI), mis. "tikus berdasi" |
| Video referensi gaya | `referensi/Referensi Motion Graphic.mp4` | Opsional | Pakai preset yang paling cocok dengan topik (lihat tabel preset) |
| Klip video karakter 3D (buatan generator video AI) | `referensi/klip-<nama>.mp4` | Opsional, khusus preset `klip` | Tanpa klip: pakai preset 2D |
| Gambar karakter referensi (tokoh/maskot yang ingin ditiru) | `referensi/karakter-<nama>.png` (atau tunjuk detik di video referensi) | Opsional | Karakter bawaan, atau tanpa karakter |
| Musik latar | `Musik/Musik Latar.mp3` | Opsional | Claude membuat musik latar sintetis sederhana, atau render tanpa musik |
| Orientasi layar | — | Tidak perlu ditanya | Bawaan portrait 9:16 (1080×1920) |

Tawarkan juga secara eksplisit opsi "serahkan saja ke Claude, buat acak/otomatis" untuk user yang tidak mau repot menyiapkan referensi.

### Tahap 3 — Cek kesiapan

- **Semua file yang dibutuhkan sudah diupload**: langsung eksekusi tanpa bertanya lagi. Pakai aset user sebagai bahan utama.
- **Ada yang belum ada dan user belum menjawab**: tanyakan dulu. Jangan menebak.
- **User memilih tidak memberi referensi/aset atau meminta acak**: lanjut dengan default, tulis asumsinya dalam satu kalimat.
- **File penting tidak bisa dibuka atau rusak**: beri tahu user. Jangan pura-pura sudah memprosesnya.

Kalau user mengupload gambar, semua visual dibangun dari gambar itu (adegan `gambar`) dan disesuaikan dengan voiceover. Jangan menggantinya dengan stok generik atau visual yang tidak berhubungan. Kalau tidak ada gambar, buat elemen grafis sendiri lewat kode (bentuk, ikon, diagram, angka, tipografi, karakter) **atau buat gambar dari teks (text-to-image)** untuk ilustrasi, metafora, dan latar, misalnya "tikus berdasi" untuk koruptor: kolom `gambarAi` + `reditor nalarka gambar <slug>`. Gambar dibuat lewat Hermes saja. Alur (siapkan → subjek → buat → cek lokal → juri → pilih → pakai → kredit), batas (tanpa orang nyata, tanpa merek/tokoh berhak cipta, bukan bukti fakta, tanpa teks/watermark), dan tips agar tidak jelek: `references/gambar-ai.md`. Selalu jujur mana yang grafis kode, mana yang gambar AI.

**Tanpa voiceover.** Cek dulu apakah ada TTS di lingkungan (`which espeak-ng`). Kalau tidak ada, jangan berpura-pura bisa: sarankan user membuat suara dari naskah yang sudah disetujui lalu mengupload hasilnya. Kalau user tetap ingin lanjut, `reditor nalarka render <slug> --draf` membuat versi draf tanpa suara dengan timing perkiraan (file `out/<slug>-DRAF.mp4`); sebut jelas bahwa itu draf, bukan hasil final yang tersinkron.

### Tahap 4 — Analisis aset dan kendalikan durasi

1. Inventarisasi semua file, pahami fungsi tiap aset terhadap naskah. Isi `vo` dan `musik` di `nalarka.json` (`"musik": "sintetis"` bila user tidak punya musik).
2. Ukur durasi asli voiceover: `reditor nalarka durasi <slug>` (ffprobe, bukan tebakan dari jumlah kata).
3. Ritme bicara: bila ada `studio/projects/<slug>/transcript.json` (`reditor transcribe` / faster-whisper) dipakai per kata; kalau tidak, `bangun` membagi waktu menurut jeda `silencedetect` dan suku kata. Claude tidak mendengar audio secara langsung, jadi sebut metode yang dipakai (tercatat di `timeline.json`) dan akui kalau timing per kata hanya perkiraan.
4. Kalau ada video referensi: `reditor nalarka referensi <slug> "<file>" --terapkan`, lalu **lihat** `referensi-sheet.jpg` dan isi `pengamatan` di `gaya-referensi.json` (tipografi, komposisi, transisi, gaya karakter, ciri khas). Angka otomatis hanya titik awal; koreksi `gaya` di `nalarka.json` bila mata Claude melihat lain. Detail: `references/referensi-dan-karakter.md`.
5. Kalau ada karakter referensi: `reditor nalarka karakter <slug> <gambar> --id <id>`, lihat gambarnya, koreksi field tebakan (rambut, mata, baju, aksesori, bentuk kepala), lalu `reditor nalarka karakter-cek <slug>` dan bandingkan sampai mirip.

Durasi video final dihitung dari audio yang sebenarnya:

> durasi total = durasi voiceover + ±1 detik pembuka (suara mulai sekitar detik ke-1) + ±1,5 detik penutup, dibulatkan ke atas ke detik penuh
> jumlah frame = durasi total × 30

Contoh: voiceover 37,3 detik → 37,3 + 2,5 = 39,8 → video 40 detik (1.200 frame). Voiceover 52,6 detik → 55,1 → video 56 detik (1.680 frame).

- **Durasi total 60 detik atau kurang**: lanjut. Angka hasil hitungan menjadi durasi pasti video. Waktu di pembuka dan penutup diisi visual yang bermakna (judul, aksen, ringkasan), bukan layar kosong, beku, atau hitam. Suara tidak diregangkan.
- **Durasi total lebih dari 60 detik** (voiceover lebih dari sekitar 57 detik): perkakas berhenti sebelum render. Jangan memotong kata, mempercepat suara, atau memampatkan jeda. Beri tahu user bahwa voiceover terlalu panjang untuk batas 60 detik dan minta keputusan: naskah dipersingkat, voiceover dibuat ulang, atau solusi lain yang user setujui.
- **User menyebut target durasi sendiri**: pakai target itu kalau voiceover muat (suara + pembuka + penutup ≤ target) dan target tidak lebih dari 60 detik. Kalau tidak muat, jelaskan dan minta keputusan seperti di atas.

### Tahap 5 — Rencanakan timeline (adegan di `nalarka.json`)

Susun `adegan` di `nalarka.json`: tiap adegan memuat `teks` (potongan naskah yang DIUCAPKAN selama adegan itu, urut, tanpa melompat), `layar` (frasa pendek di layar, kata kunci diberi `*bintang*`), `jenis`, `transisi`, dan bila perlu `karakter`, `gambar`, `angka`, `daftar`, `simpul`, `banding`, `label`, `sub`, `sumber`. Waktu mulai–selesai tiap adegan dihitung otomatis dari VO oleh `bangun`, jadi jumlah adegan mengikuti kebutuhan narasi, bukan angka tetap. Kosakata lengkap dan contoh: `references/kosakata-adegan.md`.

Ritme dibuat bervariasi: pembuka yang langsung menarik perhatian, bagian tengah yang dinamis, penutup yang memuaskan. Penjelasan penting diberi gerak yang lebih tenang dan terbaca. Satu adegan = satu ide visual; jangan mengulang jenis/transisi yang sama berturut-turut. Ini perencanaan internal: lanjut ke produksi, jangan berhenti di sini.

### Tahap 6 — Produksi dan render

Baca file referensi sebelum membangun apa pun:
- `references/panduan-visual.md` untuk arah kreatif, tipografi, animasi aset, transisi, dan mixing audio.
- `references/referensi-dan-karakter.md` untuk meniru gaya referensi dan membuat karakter sesuai referensi.
- `references/kosakata-adegan.md` untuk isi `nalarka.json`.
- `references/gambar-ai.md` sebelum membuat gambar dari teks (alur Hermes, juri, batas, tips prompt).
- `references/preset-gaya.md` untuk preset & jenis adegan dunia (`gali`, `arsip`, `editorial`, `dinding`, `hp`, `pil`, `klip`, `kota`) dan takarir karaoke.
- `references/render-dan-verifikasi.md` untuk cek lingkungan, render, perintah ffmpeg, dan cara verifikasi.

Urutan: `reditor nalarka bangun <slug>` → baca peringatan → `reditor nalarka still <slug>` → lihat lembarnya, perbaiki → `reditor nalarka render <slug>` (di HP: `nohup reditor nalarka render <slug> > out/<slug>.log 2>&1 &`, ukur 60 frame dulu bila video panjang).

### Tahap 7 — Kontrol kualitas dan serah terima

Periksa file MP4 hasil ekspor dari awal sampai akhir, bukan hanya timeline editor. `reditor nalarka render` menjalankan pemeriksaan metadata otomatis (`out/<slug>-qc.json`); sisanya dicek dengan mata dari frame yang diekstrak. Yang diverifikasi:

1. Gaya terinspirasi referensi tetapi tidak menyalin shot per shot; karakter mirip referensinya (bandingkan dengan `karakter-cek`).
2. Teks terbaca, ejaan benar, dan sinkron dengan narasi.
3. Aset muncul di momen yang relevan, tidak terpotong, tidak terdistorsi.
4. Transisi halus, bervariasi, dan punya tujuan.
5. Musik mendukung dan suara tetap dominan (laporan `out/<slug>-mix.json`).
6. Tidak ada frame hitam, frame beku, glitch, atau audio cacat yang tidak disengaja.
7. MP4 bisa diputar. Durasi aktual sama dengan durasi total yang dihitung di Tahap 4 (dan tidak lebih dari 60 detik), jumlah frame = durasi × 30, 30 fps, codec dan resolusi sesuai spesifikasi, dan tidak ada konten setelah detik terakhir. Semuanya dibuktikan dari metadata file hasil ekspor.

Perbaiki masalah yang ditemukan sebelum menyerahkan file. Hasil: `out/<slug>.mp4` (`reditor export` menyalin ke galeri HP). File proyek boleh disertakan sebagai tambahan, tetapi MP4 wajib ada. Catat ke kantor: `reditor lapor editor "nalarka <slug> selesai" --status selesai`.

Pesan serah terima singkat: hasil verifikasi (durasi, frame, resolusi, codec), aset user mana yang dipakai, apa yang dibuat otomatis, dan keterbatasan yang relevan (misalnya musik sintetis atau timing perkiraan).

## Kejujuran soal hasil

- Jangan menyatakan video selesai kalau MP4 belum benar-benar dibuat dan diperiksa.
- Jangan menyatakan durasi terverifikasi kalau tidak diukur dari file hasil ekspor.
- Kalau lingkungan tidak bisa menjamin durasi atau tidak bisa me-render sama sekali, jelaskan keterbatasannya apa adanya, lalu serahkan apa yang memang sudah jadi (naskah, timeline, kode sumber) dengan label yang jelas.
- Jangan mengubah isi naskah user, menambah fakta, atau memutar makna.
- Karakter adalah gambar vektor buatan kode yang meniru ciri referensi, bukan salinan piksel gambar referensi; katakan itu bila user bertanya.
