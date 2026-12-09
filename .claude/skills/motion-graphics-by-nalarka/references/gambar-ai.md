# Aturan & Alur Gambar dari Teks (lewat Hermes)

Claude **boleh** membuat gambar dari teks untuk bahan video: ilustrasi adegan, metafora/simbol, karakter orisinal, latar,
objek, dan bahan thumbnail. Contoh: **tikus berdasi** sebagai simbol koruptor, celengan retak untuk krisis tabungan.

Semua gambar dibuat **lewat Hermes Agent saja**: `reditor` → Hermes (`image_generate`) → 9Router milik pengguna.
Tidak ada layanan, aplikasi, atau token pihak ketiga lain. Kalau Hermes/9Router belum siap atau tidak punya model gambar,
pakai grafis buatan kode (bentuk, ikon, karakter rig) dan katakan itu ke pengguna.

## Alur (jalankan berurutan)

**0. Siapkan sekali** (di HP, chroot yang sama dengan Hermes & 9Router)
```bash
reditor gambar siapkan                 # tampilkan model gambar di 9Router + perintah konfigurasi Hermes
reditor gambar siapkan --terapkan      # jalankan: image_gen.provider=openai, base_url=<9Router>/v1, key_env=NINEROUTER_KEY, model
echo 'NINEROUTER_KEY=<kunci-9router>' >> ~/.hermes/.env    # bila auth 9Router aktif
reditor gambar cek                     # harus LULUS sebelum membuat gambar
```
Model gambar yang tersedia bergantung pada provider yang sudah disambungkan di dasbor 9Router.

**1. Tulis subjek** — bahasa Inggris, konkret: siapa/apa, sedang apa, di mana, ekspresi. Jangan menulis gaya, rasio, atau
"no text" (ditambahkan otomatis). Jangan meminta teks di dalam gambar; teks dibuat Nalarka.
- "tikus berdasi" → `a fat rat wearing a business suit and red necktie, sitting in a luxurious office chair, hugging a sack of money, smug expression`
- Satu gagasan per gambar. Sebut warna/benda kunci yang harus terlihat (juri memeriksanya).

**2. Buat** — `reditor gambar buat "<subjek>" --nama tikus-berdasi --gaya flat --jumlah 3`
Perkakas menyusun prompt lengkap = subjek + gaya preset + komposisi sesuai rasio (9:16: subjek di tengah, ruang kosong di atas
untuk judul) + larangan (teks, watermark, logo, cacat anatomi), lalu meminta Hermes memanggil `image_generate`.

**3. Cek lokal otomatis** — file bisa dibuka, sisi pendek ≥ 512 px, tidak polos/kosong, dipotong pas ke rasio (cover-crop).
`--potong` membuang latar polos jadi PNG transparan.

**4. Juri otomatis (Hermes melihat gambar)** — skor *cocok* (semua unsur subjek ada) dan *kualitas* (anatomi, komposisi,
detail bersih) 0–10, plus deteksi teks/watermark dan satu saran perbaikan prompt. Skor di bawah ambang (bawaan 7) → prompt
ditambah saran juri dan dibuat ulang, maksimal `--coba` kali (bawaan 3); yang terbaik disimpan. Bila model Hermes tidak bisa
membaca gambar, juri dilewati dan tercatat "belum dinilai": Claude **wajib melihat gambarnya sendiri**.

**5. Pilih & periksa** — buka `referensi/ai/<nama>-lembar.jpg` (dan tiap PNG). Claude melihatnya, memastikan sesuai naskah
dan tidak jelek (tangan/wajah rusak, objek melayang, teks acak), lalu memilih nomor terbaik. `.json` di samping tiap gambar
mencatat subjek, prompt lengkap, skor juri, cacat, riwayat percobaan, dan model.

**6. Pakai di Nalarka** — kolom adegan `"gambarAi": "<subjek>"` (boleh daftar), opsional `"gambarAiGaya"`, `"gambarAiPotong": true`,
lalu `reditor nalarka gambar <slug> [--jumlah 3]` → `studio/projects/<slug>/ai/`, kolom `gambar` terisi. Gaya mengikuti preset
(malam→malam, arsip→arsip, editorial→editorial + latar dipotong, klip→kartun-3d, ui→realistis, umum→flat). `bangun` memberi
peringatan untuk gambar yang belum lolos/dinilai juri; QC final **gagal** bila juri menandai teks/watermark.

**7. Kredit** — `reditor gambar kredit` → tempel di deskripsi/caption. Sebut di serah terima gambar mana yang AI.

## Supaya gambar sesuai & tidak jelek
- Subjek spesifik mengalahkan kata sifat ("a red necktie" lebih baik daripada "elegant").
- Satu tokoh utama; latar sederhana untuk 9:16 karena teks layar menempati bagian atas/bawah.
- Gaya disamakan dalam satu video (satu `--gaya` per proyek) agar tidak tampak tempelan.
- Hindari tangan yang memegang benda kecil, kerumunan, dan tulisan — titik paling sering rusak.
- Bila dua kali gagal juri pada unsur yang sama, sederhanakan subjek atau ganti gaya (`flat` paling stabil).

## Batas (wajib)
1. **Tanpa orang nyata yang bisa dikenali**: jangan membuat wajah, nama, atau ciri khas tokoh nyata. Metafora seperti tikus berdasi
   boleh selama tidak ditempeli nama, wajah, logo partai/instansi, atau teks yang menuduh orang/lembaga nyata tertentu.
   Perkakas menolak sebagian nama tokoh umum; penilaian tetap di tangan Claude.
2. **Tanpa tokoh/karakter berhak cipta dan logo merek**.
3. **Bukan bukti**: gambar AI adalah ilustrasi. Jangan dipakai sebagai "foto asli" peristiwa/tempat/produk nyata atau pendukung
   fakta. Gambar fotorealistik yang bisa dikira kejadian nyata diberi label kecil "Ilustrasi AI" (kolom `sumber`).
4. Tanpa konten seksual, kekerasan grafis, atau yang merendahkan kelompok.
5. **Aset pengguna tetap utama**: gambar dari pengguna tidak diganti gambar AI.
6. **Tanpa watermark/teks tempelan** di video (aturan repo); jangan menutupi watermark — buat ulang.
7. **Jujur**: sebut gambar AI di serah terima & deskripsi; sarankan label "konten sintetis" YouTube bila gambar realistis.

## Hubungan dengan Gerbang Aset
Membuat gambar AI bukan render, jadi boleh sebelum voiceover ada. Gambar AI yang sudah dilihat dan disetujui pengguna dihitung
sebagai acuan visual (setara style yang dikonfirmasi). Gambar AI tidak pernah menggantikan voiceover.
