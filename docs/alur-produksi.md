# Alur produksi Shorts Cetakinds (sistem baku)

Satu video = satu proyek `studio/projects/<slug>/manifest.json` = satu file final `out/<slug>.mp4`.
Semua langkah berat sudah otomatis dan ber-cache; tugas manusia/agen ada di kolom "siapa".

| # | Tahap | Siapa | Perintah / file | Hasil |
|---|---|---|---|---|
| 0 | Data channel & gaya referensi | Claude | `reditor channel sync` · `reditor belajar "<link/topik>" --aktifkan --skill` | `kantor/yt-channel-brief.md`, `referensi/active-style.json`, `referensi/learned-styles/<slug>-animasi.md` |
| 1 | Ide → niche → naskah (+ tabel klaim→sumber) | Claude (agen ide/niche/naskah) | `references/tim-agen.md`; naskah di `naskah/<slug>.txt` (format "TEKS VO") | naskah + 5 judul + konsep thumbnail + evaluasi hook di manifest `seo` |
| 2 | Rekam VO | **Pengguna** | taruh di `VO/` | `VO/<file>` (asli tidak pernah ditimpa) |
| 3 | Gaya animasi | **Pengguna memilih** (Claude menawarkan 3–4, tanpa memilih sendiri) | — | `style` di manifest, komposisi di `studio/src/<gaya>/` memakai `studio/src/kit` |
| 4 | Produksi | Claude / tombol Render di WebUI | `reditor produksi <slug> [--galeri]` | `out/<slug>.mp4`, `-seo.json/.md`, `-qc.json` |
| 5 | Periksa | Claude + pengguna | WebUI `reditor kantor` / `reditor web` (tab Pantau: pratinjau, QC, SEO; tab Studio: unggah, chat Claude) · `reditor sfx hp out/<slug>.mp4` | revisi → ulangi 4 (hanya tahap yang berubah diproses ulang) |
| 6 | Unggah | **Pengguna** | salin judul/deskripsi/tag dari WebUI atau `out/<slug>-seo.md` | — |

## Isi `reditor produksi` (editor/produksi.py)
1. **VO**: transkrip ber-cache (hash audio). Tempo < 2,6 kata/dtk → `editor/vo_olah.py` (jeda > 0,5 dtk → 0,32 dtk, tempo maks 1,35×, pitch tetap), lalu transkrip ulang + cek jumlah kata tidak berubah.
2. **Kata**: `editor/align_naskah.py` → ejaan naskah + waktu transkrip → data takarir komposisi (`words` di manifest).
3. **Gaya**: `referensi/active-style.json` → `studio/src/kit/style.json` (kata per layar, ritme target, batas diam).
4. **Render**: Remotion `--muted`, concurrency otomatis dari RAM/CPU (`REDITOR_CONCURRENCY` untuk memaksa), cache hash `studio/src` + aset. Progres (frame, %, ETA) → WebUI.
5. **Mix**: `editor/mix_audio.py` — standar di `references/audio-mix.md` (VO jernih, musik carving + ducking halus, −14 LUFS / −1 dBTP).
6. **Mux**: satu file `out/<slug>.mp4` (+faststart, BT.709), cek drift A/V < 0,1 dtk.
7. **QC**: loudness & keseimbangan VO/musik, resolusi, tag warna, ritme visual (selisih frame 0,5 dtk di area konten `qcRoi`, ambang relatif gerak dasar: jeda diam terlama ≤ `maxStaticSec`, daftar rentang diam dicatat). Adegan kartun-3d yang memakai tulisan `indonesia.js`: `teks_adegan_terbaca` (hasil
   `reditor gaya cek-teks`, dijalankan otomatis sebelum render segmen; tiap shot ≥ 2 tulisan terbaca, tidak ada tulisan wajib
   yang tertutup/terpotong/terlalu kecil).
8. **SEO**: `out/<slug>-seo.json` + `.md` (5 judul, thumbnail, hook 3 dtk, deskripsi, tag, sumber, kredit stok).
9. **Bersih**: file antara dihapus; cache render/transkrip disimpan di `.reditor-work/` (hapus dengan `reditor clean --semua`).
Gagal di tahap mana pun → pesan jelas, exit ≠ 0, proses anak (ffmpeg/node/chromium) dimatikan seluruh grupnya; dua produksi slug yang sama tidak bisa berjalan bersamaan.

## Aturan baku video
- **Struktur**: Hook (0–3 dtk, energi tinggi, larangan/kontradiksi/pertanyaan bertaruhan) → Masalah/misteri → Mekanisme (diagram/callout) → Payoff → CTA ringkas → kalimat loop ke hook.
- **Ritme**: perubahan visual tiap 1,5–2,5 dtk (label, punch kamera, ganti adegan). QC menolak diam > `maxStaticSec`.
- **Gerak**: spring damping ≥ 12 (tanpa jitter), stagger 3–6 frame, micro-zoom + drift, callout (lingkaran digambar, panah, label, kartu data).
- **Teks**: takarir kata-per-kata (kit `WordCaption`), font tebal + stroke, ukuran ≥ 32 px, di safe zone (atas ±108 px, bawah ±320 px).
- **Tanpa watermark.** Logo hanya di kartu CTA/end card.
- **Fakta**: tiap klaim bersumber; chip sumber tampil saat klaim diucapkan; sumber lengkap di `-seo.md`.
- **Encoding**: H.264 CRF 18, yuv420p, BT.709, 1080×1920 30 fps (remotion.config.ts).

## Komposisi = kit + adegan
`studio/src/kit/index.tsx` menyediakan: `WordCaption`, `SourceChip`, `GridBand`, `Scenes` (adegan back-to-back + flash/glitch), `useSp`, `sec`, `clamp`, `eOut`.
Gaya tersedia: `GridKisah` (grid kisah nyata), `WaChat` (UI chat), `ArsipSepia` (arsip/sepia), `RetroPC` (retro 90-an), `StickExplainer` (stickman 3D, alur `reditor stick`).
Video baru dengan gaya yang sudah ada: salin komposisi gaya itu ke file baru, ganti adegan & data `words`, daftarkan di `studio/src/Root.tsx`.

## Lokasi
| Apa | Di mana |
|---|---|
| hasil final | `out/<slug>.mp4` (+ `-seo.json/.md`, `-qc.json`); `--galeri` menyalin ke `/sdcard/Movies/reditor/` dan menghapus `galeriLama` |
| cache & status | `.reditor-work/` (`status/*.json` dibaca WebUI, `logs/*.log`) |
| gaya referensi | `referensi/learned-styles/<slug>.md/.json`, aktif: `referensi/active-style.json`, bawaan: `referensi/cetakinds-base-style.md` |
| data channel | `kantor/yt-channel-data.json`, brief agen `kantor/yt-channel-brief.md` |
| laporan agen | `kantor/laporan.json` (`reditor lapor <agen> "..." --status jalan|selesai|gagal`) |
