# Log uji

Dijalankan di workspace cloud Linux x86_64 (Node 22.23, Python 3.13, ffmpeg 6.1, uv 0.11, Chrome headless) pada salinan repo reditor (commit `0f6e153`). **Bukan HP.** Kecepatan di arm64 NetHunter perlu diukur ulang dengan `reditor-studio kompositor bench editor/kompositor/contoh/komposisi.json`.

## Pemasang (`install/studio-setup.sh`)

- **Pemasangan pertama** pada reditor yang sengaja diberi sisa versi lama: 51 ok, 0 gagal. Yang diganti dan diarsipkan ke `.reditor-work/arsip-studio/<waktu>/`:
  - `pipeline/` diarsipkan
  - `vendor-repos/` menjadi `vendor/`
  - `film/lama-01` pindah ke `studio/projects/lama-01` (`status.json` menjadi `status-studio.json`, `referensi-pin/` menjadi `referensi-unduh/`)
  - skill `hyperframes` lama di proyek dan skill `yt-script` lama di `~/.claude/skills` global
  - skill `reditor-nethunter` tidak disentuh
- **Pemasangan ulang dari paket yang sama:** 7 berkas/folder Studio Film dan 25 skill diganti, versi lama diarsipkan. `editor/kompositor/node_modules` tetap dipakai (tidak diunduh ulang).
- **`git status` setelahnya:** yang muncul hanya berkas Studio Film dan definisi film (brief, naskah teks, storyboard, komposisi). Media, VO, referensi unduhan, hasil render, `vendor/`, dan skill pihak ketiga masuk `.gitignore`.

## Alur (`reditor-studio`, dipanggil dari luar folder repo)

Semua 17 tahap lewat dengan kru AI tiruan (skrip yang hanya menulis file keluaran):

- **Kompositor:** 2 adegan 540×960 (±127 ms/frame). Aset Lottie dilewati dengan benar.
- **Hasil akhir:** `out/hp-panas.mp4` di akar reditor, H.264 + AAC.
- **Gerbang:** studio berhenti setelah naskah dan menunggu VO.
- **Referensi:** yt-dlp/gallery-dl dipilih per link. Pinterest menjawab "pin tidak ditemukan" dan YouTube meminta login dari server uji, jadi tahap gagal sesuai rancangan lalu dilewati dengan `reditor-studio lewati`. **Coba dari HP** (atau pakai `REFERENSI_COOKIES`).

## Kompositor (uji terpisah)

- 1080×1920: ±410–490 ms/frame. Mode `cpu` dan `angle` hampir sama di mesin uji karena keduanya jatuh ke llvmpipe.
- Pratinjau 540×960: ±110–130 ms/frame.
- Keluaran alpha yang ditumpuk di footage berjalan (audio footage ikut). Frame diperiksa: shockwave, glow, rgbSplit, bayangan, Lottie, dan efek seluruh layar tampil.

## Belum diuji

- Kru AI sungguhan lewat 9Router (`combo-gratis` / `combo-bayar`).
- Unduhan referensi yang berhasil (Pinterest/YouTube).
- Jalur render Remotion (`reditor produksi <slug>` memakai `manifest.json` yang ditulis kru Animator).
- Semua perangkat lunak di HP: Chromium arm64, SwiftShader, Node versi Kali.
