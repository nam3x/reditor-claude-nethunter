# reditor-claude-nethunter — panduan untuk Claude

Proyek editor video + motion graphic yang dijalankan dari **terminal Kali NetHunter** (Android arm64, chroot, tanpa GPU).
Komunikasi dengan pengguna memakai **Bahasa Indonesia**.

- Skill utama: `.claude/skills/reditor-nethunter/SKILL.md` — WAJIB dipakai untuk semua permintaan video
  (edit raw footage, motion graphic, takarir, VFX, render). Aturan kerasnya (Gerbang Aset, VO tidak diubah,
  Sumber Fakta, loudness) tidak boleh dilanggar.
- CLI satu pintu: `bin/reditor` (`reditor help`). Mulai dengan `reditor doctor` bila ada error lingkungan.
- Folder input pengguna: `raw-footage/`, `referensi/`, `VO/`, `Musik/`, `VFX/`. Jangan commit media pengguna.
- Tiga alur: `reditor edit` (ffmpeg, footage + VO), `reditor shorts` (Shorts sinkron beat dari footage + musik,
  aturan dari skill video-editor-shorts di `references/shorts-beat.md`), dan `studio/` Remotion (motion graphic).

## Tim agen & kantor
- Permintaan channel (ide, niche, naskah, editing, VFX, SFX) → `references/tim-agen.md`; musik/SFX/mix → `references/sfx-spesialis.md`.
- Setelah naskah voiceover selesai: berhenti, tunggu VO pengguna.
- **Kepala Divisi** (`kepala`) memegang kemauan pengguna: menerjemahkannya jadi arahan (`reditor lapor kepala ... --arahan ...`), membagi tugas, dan memeriksa tiap serah terima. Tiap agen membaca `reditor lapor --lihat-arahan` sebelum mulai.
- Selesai tiap agen: `reditor lapor <kepala|ide|niche|naskah|editor|vfx|sfx> "ringkasan" ...` (dashboard `kantor/`, jangan ubah kode kantor kecuali diminta).
- Kantor buka 24 jam (`BUKA_24_JAM` di `kantor/src/config.ts`). Tombol "📣 Perintah ke Kepala Divisi" di web (`kantor/kepala-api.ts`, hanya saat `reditor kantor dev`)
  menjalankan `claude -p` sebagai Kepala Divisi di root repo; pengguna tidak bisa menjawab prompt izin, jadi tulis pilihan bernomor + `--menunggu`.
- `kantor/` adalah proyek Vite terpisah (aturan di `kantor/AGENTS.md`); kredit tampilan (watermark) dihapus atas keputusan pengguna untuk pemakaian lokal; file LICENSE & komentar kredit di kode tetap ada — kembalikan kredit tampilan bila kantor dibagikan/dipublikasikan.

## Peta kode (graphify)
- Sebelum membaca banyak file, baca `graphify-out/GRAPH_REPORT.md` atau jalankan `graphify explain "NamaKomponen"` /
  `graphify path "A" "B"`. Perbarui setelah menambah/menghapus/mengganti nama komponen: `reditor graph`
  (tambahkan `--force` lewat `graphify update . --force` setelah refaktor yang menghapus file).
- `graphify-out/manifest.json` BUKAN manifest video; manifest video = `studio/manifest.json`.
- Jangan pakai `graphify add <url>`, `graphify hook install`, `graphify watch` dalam alur video.

## Batas perangkat
- Render panjang dijalankan di latar (`nohup ... &`) dan dipantau lewat log; ukur 60 frame dulu, laporkan estimasi.
- RAM kecil: `REDITOR_CONCURRENCY=1`. Browser gagal: `export REDITOR_BROWSER=/usr/bin/chromium`.
