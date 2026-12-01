# SFX Spesialis — Sound Design 10 Langkah (agen `sfx`)

Sumber metode: panduan "Sepuluh Langkah Sound Design pake Claude" oleh Nadiv (@davenadiv_). Urutannya mengikat: tiap langkah memakai hasil langkah sebelumnya, jadi jalankan dari 01 sampai 10 di percakapan yang sama. Sembilan langkah pertama adalah rancangan di atas kertas; audio baru disentuh di langkah 10.

Bedanya dengan panduan aslinya: di studio ini Claude juga **mengeksekusi** rancangannya, yaitu membuat SFX/ambience/bed musik secara prosedural (ffmpeg `sine`/`anoisesrc`/`aevalsrc` atau numpy → WAV) bila pengguna tidak memberi file, lalu me-mix dan mengukur dengan ffmpeg. Jangan mengunduh musik/SFX dari internet dan jangan meniru lagu yang ada. Telinga pengguna tetap juri terakhir.

Simpan semua tabel ke `analisis/sfx_rancangan.md` supaya revisi tidak mengulang dari nol. SFX siap pakai yang sudah ada di repo: `VFX/sfx/` (whoosh_soft, pop, click, ding, impact_low, riser_2s); buat yang baru secara prosedural bila tidak cocok.

### 01 Spotting (setelah picture lock)
Tabel: detik, kategori, nama penanda, deskripsi suara, alasan.
- Kategori hanya lima: **MUS** musik, **SFX** efek, **FOL** Foley, **AMB** ambience, **DX** dialog/VO.
- Nama penanda berpola `KATEGORI_Subjek_Deskripsi`, misalnya `SFX_Transisi_WhooshPendekSebelumPotongan`. Tidak boleh nama asal seperti `audio1`.
- Tandai juga titik yang sengaja dibiarkan hening, beserta alasannya.
- Cek: tiap nama harus cukup jelas untuk dicari atau dibuat tanpa bertanya lagi.

### 02 Arsitektur nada
- Satu nada dasar untuk seluruh video dalam notasi (mis. `D minor`), bukan kata rasa. Minor untuk tegang, mayor untuk lega. Pilih nada yang tidak bertabrakan dengan nada bicara pengisi suara.
- Satu tempo (BPM) dan apakah boleh berubah.
- Kurva emosi per bagian, satu motif 3–5 nada yang muncul berulang (sebut detiknya), dan satu suara penanda khas video.
- Tutup dengan satu kalimat alasan.
- Saat membuat bed musik prosedural, semua akor dan motif memakai nada dasar ini.

### 03 Lapisan
Untuk tiap baris MUS: detik mulai–selesai, lapisan yang bunyi, instrumen spesifik, lapisan paling depan, alasan.
- Maksimal **3 lapis bunyi bersamaan**. Ada 4+ → buang satu, beri alasan.
- Lapisan masuk dan keluar di titik berbeda, tidak serentak.
- Lima lapis acuan: Dentuman (taiko, timpani, piano), Nada muter (piano, music box, celesta), Dengung (synth pad, strings panjang), Vokal tanpa lirik (koor), Tanjakan (noise riser, synth, snare roll).
- Tandai detik jumlah lapisan berkurang, karena titik itu yang membuat bagian berikutnya terasa besar.
- Bank momen yang sering muncul: pembuka misterius (celesta, pizzicato, pad), kenalan tokoh (harpa, marimba, shaker), momen mikir (piano, pad, cello), curiga (pizzicato, hi-hat, vibrafon), ragu (strings staccato, klarinet), kejar deadline (detak jam, pizzicato, xilofon), montage proses (bass, drum, piano), konfrontasi (taiko, cello, horn), titik terendah (strings, piano, cello), bangkit (drum, strings, horn, koor).

### 04 Peta frekuensi
Tabel: lapisan, pita utama (Hz), apa yang dipotong dan di Hz berapa (kira-kira berapa dB, selebar apa), alasan.
- VO selalu prioritas di pita bicara. Dua lapisan tidak boleh punya pita utama yang sama. Angka Hz konkret.
- Urutkan prioritas lapisan dari paling penting sampai paling bisa dikorbankan, dan tandai pasangan yang paling berisiko saling menutup (masking). Ingat: suara rendah lebih mudah menutup suara tinggi daripada sebaliknya, jadi bass/dentuman berlebih bisa menenggelamkan VO.
- Kosakata pita (konvensi praktisi, bukan standar): Sub 20–60 Hz, Bass 60–250, Low mid 250–500 (sumber keruh), Mid 500 Hz–2 kHz (inti suara), Upper mid 2–4 kHz (konsonan, penentu kejelasan), Presence 5–6 kHz (desis, cepat melelahkan), Air 6–20 kHz.

### 05 Rencana dinamika
Bagi durasi jadi beberapa bagian, beri nilai tenaga 1–10. Tabel: detik mulai, selesai, nilai, jumlah lapisan, apa yang berubah.
- Hanya satu bagian bernilai 10.
- Tepat sebelum bagian 10 ada bagian bernilai ≤3 selama minimal 1 detik.
- Nilai tidak naik lebih dari 3 tingkat sekaligus, kecuali sengaja mengagetkan.
- 20% awal video tidak lebih dari 6.
- Tampilkan sebagai deret angka (mis. `4 4 5 6 3 10 7 5 6`). Kalau datar di 7–8 terus, rancang ulang.
- Dasarnya: keras terasa besar karena sepi sebelumnya. EBU menyarankan selisih program terhadap dialog ≤5 LU untuk siaran; konten sinematik sering 15 LU atau lebih.

### 06 Efek suara dan Foley
Ambil baris SFX dan FOL. Tabel: detik, nama penanda, SFX/FOL, deskripsi, sumber (file pengguna / prosedural / rekam sendiri), panjang, kencang relatif terhadap musik.
- Maksimal **1 efek per 2 detik**. Tiap potongan gambar yang keras dapat satu penanda.
- Tandai efek yang mulai ±0,5 detik sebelum gambar berganti (whoosh pra-potongan).
- Baris FOL: tulis cara merekam pakai HP (benda, ruangan, jarak mikrofon). Kalau pengguna tidak merekam, buat versi prosedural.
- Tutup dengan 3 efek yang sering dipakai orang tapi sebaiknya dilewati di video ini, beserta alasan.
- Patokan volume: turunkan sampai hampir tidak sadar efeknya ada, lalu naikkan sedikit. Puncak SFX minimal 6 dB di bawah puncak VO di sekitarnya.
- Waktu SFX diambil dari frame animasi yang sama (`<Sequence from>` di Remotion atau `adelay` di ffmpeg).

### 07 Ambience
- Satu ambience utama sepanjang video (kata kunci pencarian bahasa Inggris bila pengguna mau mencari sendiri, mis. `room tone quiet bedroom`), ambience tambahan saat pindah tempat (detik mulai–selesai).
- Kencangnya relatif terhadap VO: minimal 15 LU di bawah VO.
- Detik di mana ambience dinaikkan sedikit supaya bagian hening tidak terdengar seperti audio mati.
- Rekam sendiri: minimal 30–60 detik suara ruangan; loop disambung dengan crossfade 1–2 detik di titik yang tidak mencolok.
- Tanda kekencangan: ambience terdengar sebagai "suara" sendiri, atau sambungan loop terdengar.
- Cek: matikan sebentar lalu nyalakan; kalau tanpa ambience video terasa sempit dan kering, lapisannya bekerja.

### 08 Kejelasan dialog
- Potong pita 1–4 kHz di trek musik sebesar 5–10 dB (DPA). Sekitar 72% bobot kejelasan bicara ada di pita oktaf 1–4 kHz dengan puncak 2 kHz (ANSI/ASA S3.5-1997).
- Ducking: musik turun saat VO bicara, naik lagi setelahnya. Tulis berapa dB turunnya, attack, dan release.
- Jarak minimal: narasi ≥10 LU di atas musik dan ≥15 LU di atas ambience (Torcoli dkk., JAES 2019). Aturan studio: `references/audio-mix.md` — VO ≥ 15 dB di atas musik saat bicara (≥ 20 dB di pita 1–4 kHz), musik tetap terdengar 8–16 dB di bawah level bicara saat jeda; diukur otomatis oleh `editor/mix_audio.py`.
- Bagian tanpa VO: musik boleh naik.
- Periksa naskah: tandai kalimat berisiko tertutup (banyak s, t, k, atau diucap cepat). Tiap kalimat dapat satu saran: turunkan musik, geser waktu, atau rekam ulang dengan cara bicara berbeda.

### 09 Ruang dan cek HP
- Tentukan trek yang mono penuh di tengah (VO, SFX utama, bass) dan trek yang boleh lebar (pad, ambience) beserta lebarnya.
- Speaker HP melemah di bawah ±1 kHz dan paling kuat di ±500 Hz–3,5 kHz (Audiokinetic), jadi bagian bernada rendah bisa hilang. Gantinya: tambahkan harmonik/klik di 1–3 kHz pada dentuman supaya tetap terasa.
- Satu cara menambah kesan besar yang tetap terdengar di speaker kecil: jarak dinamika (langkah 05), bukan menambah bass.
- Daftar dengar 3 kali: headphone, speaker HP, speaker HP volume setengah. Tulis apa yang diperhatikan tiap kali.

### 10 Loudness dan QC
Baru di langkah ini audio dirakit. Setelah mix, Claude berganti peran menjadi pemeriksa.

Target:
- **Ada VO:** −14 LUFS integrated, true peak ≤ −1 dBTP. Jangan dorong melewati ±−12 LUFS: platform akan menurunkan videonya dan pengatur gain HP mulai menekan, jadi dinamika dari langkah 05 hilang.
- **Tanpa VO (musik penuh):** ikuti Mode Shorts Beat (`references/shorts-beat.md`) (±−9 LUFS, sesuai selera pengguna), tapi sebutkan satu baris bahwa YouTube akan menormalkan volumenya.
- Catatan jujur: angka −14 LUFS untuk YouTube, Instagram, dan TikTok beredar dari tulisan praktisi, bukan pengumuman resmi platform. Yang resmi: Spotify −14 LUFS (TP < −1 dBTP), EBU R 128 −23 LUFS, ATSC A/85 −24 LKFS.

Alat di repo (offline, sudah diuji): `reditor sfx eq|jarak|mix|ukur|hp|fase` (lihat `editor/sfx_qc.sh`). Resep ffmpeg di baliknya:
```bash
# a) Potong pita bicara di musik (langkah 08) + buang sub tak berguna
ffmpeg -i musik.wav -af "highpass=f=40,equalizer=f=2000:t=q:w=1.2:g=-7" musik_eq.wav

# b) Mix: musik di-duck oleh VO, ambience di bawah, lalu loudness
ffmpeg -i vo.wav -i musik_eq.wav -i amb.wav -i sfx_bus.wav -filter_complex \
 "[0]asplit=2[vo][sc];[1][sc]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=350:makeup=1[mus];\
  [vo][mus][2][3]amix=inputs=4:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11,alimiter=limit=0.89:level=false" \
 -ar 48000 mix.wav

# c) Ukur (I, LRA, true peak) — juga ukur tiap trek terpisah: musik/SFX/amb harus jelas di bawah VO
ffmpeg -i mix.wav -af ebur128=peak=true -f null - 2>&1 | tail -12

# d) Simulasi speaker HP (mono, pita sempit) untuk didengar pengguna
ffmpeg -i mix.wav -af "aformat=channel_layouts=mono,highpass=f=500,lowpass=f=3500,volume=-6dB" cek_hp.wav

# e) Cek fase saat digabung mono (nilai mendekati -1 = saling meniadakan)
ffmpeg -i mix.wav -af "aphasemeter=video=0,ametadata=print:key=lavfi.aphasemeter.phase:file=phase.txt" -f null -
```
`sfx_bus.wav` dibuat dengan menaruh tiap SFX di detiknya (`adelay=ms|ms`) lalu `amix`. Volume tiap lapisan mengikuti tabel langkah 03–07.

Laporan QC (tulis singkat):
- Angka I, LRA, true peak dan apakah sudah pas; kalau belum, harus digeser berapa.
- Bagian yang terlalu penuh dibanding rencana dinamika, dan bagian yang terlalu sepi padahal harusnya menekan.
- Kalimat yang mungkin masih tertutup musik; transisi yang perlu tanjakan.
- Bagian yang paling jauh melenceng dari rancangan 01–09.
- **Satu perbaikan paling berpengaruh** kalau hanya sempat satu sebelum render.

Tujuh kesalahan yang dicek sebelum menyerahkan: memilih lagu sebelum editan dikunci; satu lagu untuk seluruh video; lebih dari tiga lapis; tanpa ambience; menyetel hanya di headphone; semua bagian kencang; efek di tiap potongan. Kalau hanya sempat memperbaiki satu: beri satu bagian yang benar-benar pelan.
