# Catatan Perubahan

Format mengikuti [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/).

## [Belum dirilis]
### Dihapus
- Jalur Groq (`cadangan/`, `reditor cadangan|riset|duet`): semua agen dikerjakan Claude Code.
### Ditambahkan
- kartun-3d: modul detail Indonesia `indonesia.js` (papan nama proyek, rambu K3, spanduk, warung bernama, motor & mobil
  bak berpelat, meja + kursi plastik, galon, bendera merah putih, rumah kampung, ruko, tiang listrik, kaos bertulisan,
  batik) + latar `lokasi()` (proyek/kampung/jalan) dan `dressing()` yang memilih set dari kata kunci naskah.
  Aturan: minimal 2 detail bertulisan yang nyambung dengan naskah per shot (`referensi/stickman-cetakinds.md`).
- `reditor gaya cek-teks`: QC keterbacaan tulisan adegan kartun-3d tanpa render (beberapa detik). Tiap tulisan
  diproyeksikan ke layar 1080x1920 dan diuji raycast: tertutup tokoh/benda, terpotong bingkai, huruf < 22 px, zona teks
  layar. Jalan otomatis sebelum render segmen; hasilnya kunci `teks_adegan_terbaca` di `qc.json`. `papanMenu()`, opsi
  `rambu(..., { tinggi })`, tulisan latar (ruko) yang boleh tertutup. Set bawaan `dressing()` disetel sampai lulus.
- CI GitHub Actions: ruff, pytest, typecheck studio, ShellCheck.
- Tes unit (`tests/`): penyelarasan naskah, deteksi beat, validasi URL, uji asap sintaks & JSON.
- `requirements.txt`, `requirements-dev.txt`, `pyproject.toml` (konfigurasi ruff/pytest), Dependabot.
- `LICENSE`, `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `.editorconfig`.

### Ditambahkan (tes)
- Tes `produksi.py` (kunci cache, tempo VO, concurrency, status WebUI, ritme visual QC) dan
  `mix_audio.py` (analisis level, mask bicara, bus SFX, mix ujung-ke-ujung -14 LUFS / -1 dBTP).
- CI memasang ffmpeg agar tes audio/video ikut berjalan.

### Diubah
- kartun-3d: anti-alias MSAA 4x diganti SMAA pasca-proses. Render ±15% lebih cepat per frame di jalur produksi
  (SwiftShader, 2 worker), SSIM 0,993 terhadap MSAA 4x. Proyek lama (k3-10, rol09, saku08) tetap memakai salinan mesinnya sendiri.
- Lisensi Nonkomersial Cetakinds 1.0 di akar repositori; `kantor/LICENSE` (template lama) dihapus.

### Diperbaiki
- Unduhan stok & API YouTube kini menolak skema selain `https://`.
- Hash SHA-1 untuk kunci cache ditandai `usedforsecurity=False`.
- Profil Chromium `shot_berita` memakai direktori temp sistem, bukan `/tmp` yang ditulis langsung.
- Closure dalam loop (`shorts_plan.py`, `story_sfx.py`) mengikat variabel secara eksplisit.
- Bit eksekusi untuk skrip yang punya shebang.

## 2026-12-01
- Hapus proyek cicendo; perbaikan dari ultrareview.
