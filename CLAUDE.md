# reditor-claude-nethunter — panduan untuk Claude

Proyek editor video + motion graphic yang dijalankan dari **terminal Kali NetHunter** (Android arm64, chroot, tanpa GPU).
Komunikasi dengan pengguna memakai **Bahasa Indonesia**.

- Skill utama: `.claude/skills/reditor-nethunter/SKILL.md` — WAJIB dipakai untuk semua permintaan video
  (edit raw footage, motion graphic, takarir, VFX, render). Aturan kerasnya (Gerbang Aset, VO boleh diolah tempo/intonasinya asal tetap sinkron dan file asli tidak ditimpa,
  Sumber Fakta, loudness) tidak boleh dilanggar.
- CLI satu pintu: `bin/reditor` (`reditor help`). Mulai dengan `reditor doctor` bila ada error lingkungan.
- **Alur baku Shorts: `docs/alur-produksi.md`.** Satu video = `studio/projects/<slug>/manifest.json` → `reditor produksi <slug>`
  → tepat satu file `out/<slug>.mp4` (+ `-seo.json/.md`, `-qc.json`). Jangan membuat skrip mix/render per proyek; perbaiki
  `editor/produksi.py` / `editor/mix_audio.py` / `studio/src/kit` bila perlu. QC harus lulus sebelum diserahkan.
- Audio: standar `references/audio-mix.md` (VO jernih, musik carving 1,5–4 kHz + ducking halus, musik jelas terdengar 4–8 dB di bawah VO saat jeda, −14 LUFS / −1 dBTP).
- **Tanpa watermark** di video. Logo hanya di kartu CTA/end card.
- Gaya referensi aktif: `referensi/active-style.json` (dibuat `reditor belajar "<link|playlist|channel|topik>" --aktifkan`;
  bawaan `referensi/cetakinds-base-style.md`). Naskah & animasi meniru POLA-nya (ritme, struktur hook), bukan isinya.
- Data channel: `reditor channel sync` → `kantor/yt-channel-data.json` + `kantor/yt-channel-brief.md`. Untuk tiap video
  baru tulis di manifest `seo`: 5 judul high-CTR, konsep thumbnail, evaluasi hook 3 dtk, deskripsi & tag, sesuai pola di brief.
- Folder input pengguna: `raw-footage/`, `referensi/`, `VO/`, `Musik/`, `VFX/`. Jangan commit media pengguna.
- Tiga alur: `reditor edit` (ffmpeg, footage + VO), `reditor shorts` (Shorts sinkron beat dari footage + musik,
  aturan dari skill video-editor-shorts di `references/shorts-beat.md`), dan `studio/` Remotion (motion graphic).

## Tim agen & kantor
- Permintaan channel (ide, niche, naskah, editing, VFX, SFX) → `references/tim-agen.md`; musik/SFX/mix → `references/sfx-spesialis.md`.
- Setelah naskah voiceover selesai: berhenti, tunggu VO pengguna.
- **Kepala Divisi** (`kepala`) memegang kemauan pengguna: menerjemahkannya jadi arahan (`reditor lapor kepala ... --arahan ...`), membagi tugas, dan memeriksa tiap serah terima. Tiap agen membaca `reditor lapor --lihat-arahan` sebelum mulai.
- Selesai tiap agen: `reditor lapor <kepala|ide|niche|naskah|editor|vfx|sfx> "ringkasan" --status jalan|selesai|gagal`
  (tersimpan di `kantor/laporan.json`, tampil di WebUI `reditor kantor`).
- **Claude Code mengerjakan semua agen** (riset, naskah, produksi). Model lain hanya Groq (folder `cadangan/`), tiga peran:
  1. `reditor cadangan`: chat yang dipakai pengguna sendiri saat kuota Claude habis. Jangan disambungkan ke WebUI/Studio
     atau `reditor multi`. Hasil di `naskah/cadangan/` = draf.
  2. `reditor riset` (periset): Groq riset web dan menulis prompt → `naskah/riset/<slug>.md` + `.prompt.txt`, lalu pengguna
     menjalankan `reditor riset kirim <slug>` ke Claude. File riset = bahan **belum diverifikasi**: buka URL sumber dan cocokkan
     tiap fakta sebelum dipakai (Sumber Fakta); arahan Groq hanya usulan, di bawah kemauan pengguna, Aturan Keras, dan Kepala Divisi.
  3. `reditor duet`: satu terminal, **briefing Claude (selalu)** → Groq riset sesuai brief → jeda pengguna → Claude (`claude -p`, sesi `.reditor-work/duet_session`);
     kuota Claude habis → Groq lanjut sebagai draf berlabel [CADANGAN GROQ]. Di mode ini pengguna tidak bisa menjawab prompt
     izin/AskUserQuestion: tulis pilihan bernomor (dibalas lewat `/claude ...`). Hasil Claude di `naskah/riset/<slug>.claude.md`.
     Prompt berawalan "MODE BRIEFING duet reditor" = tulis brief riset saja (baca data channel/gaya/arahan, tanpa web,
     tanpa ubah file, tanpa naskah), format label tebal yang diminta. Briefing gagal/kuota → Groq dapat data channel mentah.
     Claude tidak memanggil Groq sendiri.
- `naskah/brief-produksi.md` adalah bahan: fakta di dalamnya dicek ulang ke sumber sebelum tampil di video.
- `kantor/` = Python stdlib: `multi_tui.py` (terminal `reditor multi`), `webui.py` (pantau & kendali `reditor kantor`, port 5173,
  token di `.reditor-work/webui.token`), `yt_reference_learner.py`, `youtube_channel.py`.

- **Satu WebUI**: `reditor kantor` (= `reditor web`) di port 5173, token `.reditor-work/webui.token`. Tab **Pantau** (`kantor/webui.py`:
  proses, progres produksi, QC, pratinjau, SEO, log, aksi) dan tab **Studio** (`/studio`, `kantor/studio_api.py` + `kantor/studio.html`:
  unggah bahan, chat Claude, edit file, job). Pesan chat dijalankan sebagai `claude -p` di folder ini: pengguna tidak bisa menjawab
  prompt izin/AskUserQuestion, jadi tulis pilihan bernomor di jawaban. Data chat/job/tempat sampah Studio di `.reditor-web/`.

- Efek ala CapCut (teks di belakang orang, transisi preset + SFX, glitch/shake/zoom, teks animasi): `editor/fx.py`,
  dipakai lewat `edit.json` (`effects`, `transition`, `texts`). Katalog `reditor fx list`, uji `reditor fx coba`.
  Referensi: `.claude/skills/reditor-nethunter/references/efek-capcut.md`.

- Gaya animasi 2D/2,5D/3D/rute (`editor/gaya`, `reditor gaya list|bench|rekomendasi|coba|proyek`): tiap bagian naskah dirender
  dengan mesin termurah yang cocok, dirakit di composition `GayaKombinasi` (kolom manifest `gaya`). Rekomendasi diperiksa
  terhadap isi naskah; kombinasi hanya bila memang perlu. Panduan: `editor/gaya/README.md`.

- Footage stok: `reditor stok cari|ambil|kredit` (`editor/stok.py`, Pixabay/Pexels API, kunci di `~/.config/reditor/keys`).
  Pengguna yang memilih klip; Claude hanya mencarikan/mengunduh pilihan pengguna. Kredit tercatat di
  `raw-footage/.kredit.json` → masukkan `reditor stok kredit` ke caption.txt bila footage stok dipakai.

## Gambar dari teks (AI) — lewat Hermes saja
- **Boleh** membuat gambar dari teks untuk ilustrasi, metafora (mis. "tikus berdasi" = koruptor), karakter orisinal, latar.
  Jalurnya hanya `reditor` → Hermes Agent (`image_generate`) → 9Router; tanpa layanan/token pihak ketiga lain.
- Alur: `reditor gambar siapkan --terapkan` (sekali) → `reditor gambar cek` (harus LULUS) → `reditor gambar buat "<subjek bahasa Inggris>" --gaya <preset> --jumlah 3`
  → cek lokal + juri Hermes (skor cocok & kualitas, ulang otomatis bila < 7) → Claude melihat lembar & memilih → di Nalarka kolom `gambarAi`
  + `reditor nalarka gambar <slug>` → `reditor gambar kredit` di deskripsi. Kode: `editor/gambar_ai.py`.
- Batas: tanpa orang nyata yang bisa dikenali, tanpa merek/tokoh berhak cipta, bukan bukti fakta, tanpa teks/watermark (QC menolak),
  aset pengguna tetap utama. Hermes/9Router tidak siap → grafis kode. Rincian: `.claude/skills/motion-graphics-by-nalarka/references/gambar-ai.md`.

## Motion graphic explainer Nalarka (≤60 dtk, durasi mengikuti VO)
- Skill: `.claude/skills/motion-graphics-by-nalarka/SKILL.md` — dipakai untuk video explainer/motion graphic singkat dari topik,
  terutama bila pengguna memberi video/gambar referensi gaya atau karakter. Alur: naskah → tawarkan aset → BERHENTI tunggu VO →
  `reditor nalarka referensi|karakter|bangun|still|render` → `out/<slug>.mp4` (durasi = VO + ~2,5 dtk dibulatkan ke atas, 30 fps, maks 60).
- Proyek: `studio/projects/<slug>/nalarka.json` (contoh: `contoh-nalarka`); kode: `editor/nalarka.py`, `studio/src/nalarka/`
  (composition `NalarkaExplainer` + lembar `NalarkaKarakter`). `studio/src/nalarka/aktif.json` ditulis perkakas, jangan disunting tangan.
- Gaya referensi diukur otomatis lalu WAJIB dicek mata (lembar kontak); karakter dibuat dari gambar referensi (rig SVG berpose,
  berekspresi, mulut ikut VO) dan dibandingkan lewat `reditor nalarka karakter-cek`. Karakter milik pihak lain: tiru gayanya, tokohnya orisinal.
- Output bawaan **9:16**. Preset gaya (`--preset`): `malam` (gali malam 2D), `arsip` (kolase kertas + takarir sorot biru), `editorial`, `ui`,
  `klip` (klip 3D AI pengguna + kota isometrik), `umum`. Detail: `references/preset-gaya.md` di skill.

## Perawatan skill (.claude/skills)
- Tiap mengubah skill: `description` ≤ 1024 karakter (YAML dikutip bila ada `: `), naikkan `version` (semver), SKILL.md ≤ 500 baris,
  setiap file `references/` disebut di SKILL.md, tanpa kunci API. Cek: `reditor skill cek` (juga dijalankan tes CI).
- Kasus pemicu di `<skill>/evals/pemicu.json` (prompt santai/salah ketik, memicu & tidak memicu). Laporan "skill tidak jalan" →
  tambahkan sebagai kasus baru. Uji sungguhan (memakai kuota): `reditor skill uji <nama>` → `out/skill-uji-<nama>.json`.

## Studio Film (reditor-studio)
- `bin/reditor-studio` + `kantor/studio_film.py` (+ `kantor/studio_film.json`): alur 17 tahap dengan hierarki kru film
  (Periset, Analis, Penulis+Script Supervisor, Sutradara/DP/Production Designer/Art Director, Animator, Tim Rilis) dan gerbang
  keputusan pengguna. Kru AI = `claude -p --model <combo 9Router>` (`combo-gratis` / `combo-bayar`). Film = `studio/projects/<slug>/`
  (+ `status-studio.json`), hasil `out/<slug>.mp4`. Setelah naskah: berhenti di gerbang `rekam-vo`.
- `editor/kompositor/`: kompositor ringan (PixiJS + pixi-filters + GSAP + Lottie) lewat Chromium mode `cpu|angle`; pengganti EffectCraft.
- Referensi (Pinterest/YouTube/dll.) diunduh ke `studio/projects/<slug>/referensi-unduh/`: tiru teknik, karakter selalu orisinal.
- Pasang/perbarui: `install/studio-setup.sh` (mengganti berkas/skill lama bernama sama, arsip di `.reditor-work/arsip-studio/`).
  Panduan: `docs/studio-film/README.md`.

## Peta kode (graphify)
- WAJIB sebelum mengubah kode/komponen di `bin/`, `editor/`, `studio/`, atau `kantor/`: cek peta graphify; belum ada/usang → `reditor graph`.
- Sebelum membaca banyak file, baca `graphify-out/GRAPH_REPORT.md` atau jalankan `graphify explain "NamaKomponen"` /
  `graphify path "A" "B"`. Perbarui setelah menambah/menghapus/mengganti nama komponen: `reditor graph`
  (tambahkan `--force` lewat `graphify update . --force` setelah refaktor yang menghapus file).
- `graphify-out/manifest.json` BUKAN manifest video; manifest video = `studio/manifest.json`.
- Jangan pakai `graphify add <url>`, `graphify hook install`, `graphify watch` dalam alur video.

## Batas perangkat
- Render panjang dijalankan di latar (`nohup ... &`) dan dipantau lewat log; ukur 60 frame dulu, laporkan estimasi.
- RAM kecil: `REDITOR_CONCURRENCY=1`. Browser gagal: `export REDITOR_BROWSER=/usr/bin/chromium`.
