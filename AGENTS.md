# reditor-claude-nethunter — panduan untuk agen (Hermes Agent)

Proyek editor video + motion graphic yang dijalankan dari **terminal Kali NetHunter** (Android arm64, chroot, tanpa GPU).
Komunikasi dengan pengguna memakai **Bahasa Indonesia**.

- Skill utama: `.agents/skills/reditor-nethunter/SKILL.md` — WAJIB dipakai untuk semua permintaan video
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
- **Semua AI di repo ini berjalan lewat Hermes Agent** (Nous Research) dengan provider **9Router** lokal
  (`http://127.0.0.1:20128/v1`, combo `combo-gratis` / `combo-bayar`; atur lewat `hermes model`). Tidak ada model/CLI AI lain.
  Adaptor tunggal: `kantor/hermes.py` (`perintah()` menyusun argv `hermes chat ...`, `jalankan()` one-shot, `interaktif()`).
  Kunci 9Router hanya boleh dikirim ke host lokal. Repo ini tidak punya pembuat gambar AI.
  - `reditor hermes [prompt]`: chat interaktif Hermes di folder repo dengan skill `reditor-nethunter`.
  - `reditor tanya "<prompt>"`: satu jawaban (one-shot) tanpa sesi.
  - `reditor riset "<topik>"`: Hermes riset web dan menulis `naskah/riset/<tanggal>-<slug>.md` beserta sumber. File riset =
    bahan **belum diverifikasi**: buka URL sumber dan cocokkan tiap fakta sebelum dipakai (Sumber Fakta).
  - `reditor multi`: terminal satu layar (hulu Ide → Niche → Naskah, berhenti menunggu VO, lalu `/produksi`).
  - `reditor app start|stop|status`: server API (port 5174, token `.reditor-work/webui.token`) untuk aplikasi Android `android/`
    (UI chat, percakapan di `.reditor-web/percakapan/`, tiap percakapan = satu sesi Hermes).
- Saat dijalankan non-interaktif (Studio WebUI, aplikasi Android, `reditor tanya`) pengguna tidak bisa menjawab prompt izin:
  tulis pilihan bernomor di jawaban.
- `naskah/brief-produksi.md` adalah bahan: fakta di dalamnya dicek ulang ke sumber sebelum tampil di video.
- `kantor/` = Python stdlib: `multi_tui.py` (terminal `reditor multi`), `webui.py` (pantau & kendali `reditor kantor`, port 5173,
  token di `.reditor-work/webui.token`), `yt_reference_learner.py`, `youtube_channel.py`.

- **Satu WebUI**: `reditor kantor` (= `reditor web`) di port 5173, token `.reditor-work/webui.token`. Tab **Pantau** (`kantor/webui.py`:
  proses, progres produksi, QC, pratinjau, SEO, log, aksi) dan tab **Studio** (`/studio`, `kantor/studio_api.py` + `kantor/studio.html`:
  unggah bahan, chat Hermes, edit file, job). Pesan chat dijalankan sebagai `hermes chat --format stream-json` di folder ini
  (sesi dilanjutkan lewat `--resume`): tulis pilihan bernomor di jawaban. Data chat/job/tempat sampah Studio di `.reditor-web/`.

- Efek ala CapCut (teks di belakang orang, transisi preset + SFX, glitch/shake/zoom, teks animasi): `editor/fx.py`,
  dipakai lewat `edit.json` (`effects`, `transition`, `texts`). Katalog `reditor fx list`, uji `reditor fx coba`.
  Referensi: `.agents/skills/reditor-nethunter/references/efek-capcut.md`.

- Gaya animasi 2D/2,5D/3D/rute (`editor/gaya`, `reditor gaya list|bench|rekomendasi|coba|proyek`): tiap bagian naskah dirender
  dengan mesin termurah yang cocok, dirakit di composition `GayaKombinasi` (kolom manifest `gaya`). Rekomendasi diperiksa
  terhadap isi naskah; kombinasi hanya bila memang perlu. Panduan: `editor/gaya/README.md`.

- Footage stok: `reditor stok cari|ambil|kredit` (`editor/stok.py`, Pixabay/Pexels API, kunci di `~/.config/reditor/keys`).
  Pengguna yang memilih klip; agen hanya mencarikan/mengunduh pilihan pengguna. Kredit tercatat di
  `raw-footage/.kredit.json` → masukkan `reditor stok kredit` ke caption.txt bila footage stok dipakai.

## Motion graphic explainer Nalarka (≤60 dtk, durasi mengikuti VO)
- Skill: `.agents/skills/motion-graphics-by-nalarka/SKILL.md` — dipakai untuk video explainer/motion graphic singkat dari topik,
  terutama bila pengguna memberi video/gambar referensi gaya atau karakter. Alur: naskah → tawarkan aset → BERHENTI tunggu VO →
  `reditor nalarka referensi|karakter|bangun|still|render` → `out/<slug>.mp4` (durasi = VO + ~2,5 dtk dibulatkan ke atas, 30 fps, maks 60).
- Proyek: `studio/projects/<slug>/nalarka.json` (contoh: `contoh-nalarka`); kode: `editor/nalarka.py`, `studio/src/nalarka/`
  (composition `NalarkaExplainer` + lembar `NalarkaKarakter`). `studio/src/nalarka/aktif.json` ditulis perkakas, jangan disunting tangan.
- Gaya referensi diukur otomatis lalu WAJIB dicek mata (lembar kontak); karakter dibuat dari gambar referensi (rig SVG berpose,
  berekspresi, mulut ikut VO) dan dibandingkan lewat `reditor nalarka karakter-cek`. Karakter milik pihak lain: tiru gayanya, tokohnya orisinal.
- Output bawaan **9:16**. Preset gaya (`--preset`): `malam` (gali malam 2D), `arsip` (kolase kertas + takarir sorot biru), `editorial`, `ui`,
  `klip` (klip 3D AI pengguna + kota isometrik), `umum`. Detail: `references/preset-gaya.md` di skill.

## Perawatan skill (.agents/skills)
- Tiap mengubah skill: `description` ≤ 1024 karakter (YAML dikutip bila ada `: `), naikkan `version` (semver), SKILL.md ≤ 500 baris,
  setiap file `references/` disebut di SKILL.md, tanpa kunci API. Cek: `reditor skill cek` (juga dijalankan tes CI).
- Kasus pemicu di `<skill>/evals/pemicu.json` (prompt santai/salah ketik, memicu & tidak memicu). Laporan "skill tidak jalan" →
  tambahkan sebagai kasus baru. Uji sungguhan (memakai kuota): `reditor skill uji <nama>` → `out/skill-uji-<nama>.json`.

## Studio Film (reditor-studio)
- `bin/reditor-studio` + `kantor/studio_film.py` (+ `kantor/studio_film.json`): alur 17 tahap dengan hierarki kru film
  (Periset, Analis, Penulis+Script Supervisor, Sutradara/DP/Production Designer/Art Director, Animator, Tim Rilis) dan gerbang
  keputusan pengguna. Kru AI = `hermes chat -Q -s reditor-nethunter -m <combo 9Router>` (`combo-gratis` / `combo-bayar`). Film = `studio/projects/<slug>/`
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
