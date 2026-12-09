# Catatan Perubahan

Format mengikuti [Keep a Changelog](https://keepachangelog.com/id-ID/1.1.0/).

## [Belum dirilis]
### Ditambahkan
- Aturan & perkakas gambar dari teks lewat **Hermes Agent saja** (Hermes `image_generate` → 9Router): `reditor gambar
  siapkan|cek|buat|daftar|kredit` (`editor/gambar_ai.py`). Prompt tersusun (subjek + gaya preset + komposisi rasio + larangan),
  cek lokal (resolusi, gambar kosong, potong pas rasio), juri Hermes (skor cocok & kualitas, deteksi teks/watermark, saran prompt,
  ulang otomatis), lembar pilihan, asal-usul `.json`, penolakan nama tokoh nyata/merek. Nalarka: kolom `gambarAi` +
  `reditor nalarka gambar <slug>`; `bangun` memperingatkan gambar yang belum lolos juri, QC menolak gambar bertanda teks/watermark.
  Alur & batas di `references/gambar-ai.md`, kedua skill (versi 1.2.0 / 1.1.0), dan CLAUDE.md.
- `reditor skill cek|uji` (`editor/skill_uji.py`): pemeriksaan skill ala pedoman production-ready (frontmatter name ≤64,
  description ≤1024, version semver, SKILL.md ≤500 baris, referensi disebut, evals valid, tanpa kunci API) dan uji pemicu lewat
  `claude -p` dengan `evals/pemicu.json`. Field `version` di kedua skill; kasus pemicu untuk `motion-graphics-by-nalarka` (20) dan
  `reditor-nethunter` (15); tes `tests/test_skill.py`.
### Diperbaiki
- Deskripsi skill `motion-graphics-by-nalarka` dipangkas dari 1.182 ke 853 karakter (batas 1.024) dan dikutip agar YAML valid.
- Nalarka: output bawaan 9:16; preset gaya `malam` (langit malam, potongan tanah, tokoh menggali berlabel + aura + lentera + sekop,
  gelembung komik, kata efek suara, guci harta bersinar, kamera turun), `arsip` (peta & kertas tua, foto robek, selotip, pin, cap,
  tag, benang merah), `editorial` (lingkaran merah, grid, label mikro, tipografi raksasa, dinding teks), `ui` (mockup HP jam/chat/catatan,
  tombol neon), `klip` (klip video pengguna + kota isometrik three.js); takarir karaoke `sorot-biru` / `kapital-kuning` / `putih-tegas`;
  pose karakter gali/duduk/jongkok/rebah, `wajah: polos`, `aura`; kolom `*Kata` → frame ucapan; QC mengabaikan frame hitam di adegan
  yang sengaja gelap. Proyek contoh `studio/projects/contoh-malam`.
- Skill `motion-graphics-by-nalarka` + `reditor nalarka`: motion graphic explainer ≤60 dtk yang durasinya mengikuti VO
  (VO + ~1 dtk pembuka + ~1,5 dtk penutup, dibulatkan ke atas, 30 fps CFR), composition Remotion `NalarkaExplainer`
  (tipografi kinetik sinkron kata, 10 jenis adegan, 7 transisi, tekstur, latar bergantian), analisis gaya video referensi
  (palet & peran warna, tempo potongan, energi gerak, garis tepi), karakter dari gambar referensi (rig SVG bersendi:
  10 pose, 7 ekspresi, kedip, mulut ikut amplitudo VO) + lembar `NalarkaKarakter`, mix lewat `mix_audio.py`,
  verifikasi durasi/frame/codec/frame hitam otomatis (`out/<slug>-qc.json`). Proyek contoh `studio/projects/contoh-nalarka`.
- `reditor duet`: briefing Claude selalu jalan sebelum riset Groq (baca data channel + gaya + arahan Kepala Divisi,
  tulis brief riset); cadangan: data channel mentah bila kuota Claude habis. Brief tersimpan di file riset.
- Jalur cadangan `reditor cadangan` (folder `cadangan/`): chat terminal Groq GPT-OSS 120B saat kuota Claude habis,
  peran agen dari `tim-agen.md`, simpan ke `naskah/cadangan/`; terpisah dari jalur Claude.
- `reditor riset`: Groq (browser_search) riset web + menulis prompt ke `naskah/riset/`, lalu `reditor riset kirim`
  membuka Claude dengan prompt itu; Claude memverifikasi fakta ke URL sumber sebelum dipakai.
- `reditor duet`: Groq + Claude dalam satu terminal (riset → jeda → `claude -p` berlanjut), otomatis pindah ke
  cadangan Groq bila kuota Claude habis.
- CI GitHub Actions: ruff, pytest, typecheck studio, ShellCheck.
- Tes unit (`tests/`): penyelarasan naskah, deteksi beat, validasi URL, uji asap sintaks & JSON.
- `requirements.txt`, `requirements-dev.txt`, `pyproject.toml` (konfigurasi ruff/pytest), Dependabot.
- `LICENSE`, `SECURITY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `.editorconfig`.

### Ditambahkan (tes)
- Tes `produksi.py` (kunci cache, tempo VO, concurrency, status WebUI, ritme visual QC) dan
  `mix_audio.py` (analisis level, mask bicara, bus SFX, mix ujung-ke-ujung -14 LUFS / -1 dBTP).
- CI memasang ffmpeg agar tes audio/video ikut berjalan.

### Diubah
- Lisensi Nonkomersial Cetakinds 1.0 di akar repositori; `kantor/LICENSE` (template lama) dihapus.

### Diperbaiki
- Unduhan stok & API YouTube kini menolak skema selain `https://`.
- Hash SHA-1 untuk kunci cache ditandai `usedforsecurity=False`.
- Profil Chromium `shot_berita` memakai direktori temp sistem, bukan `/tmp` yang ditulis langsung.
- Closure dalam loop (`shorts_plan.py`, `story_sfx.py`) mengikat variabel secara eksplisit.
- Bit eksekusi untuk skrip yang punya shebang.

## 2026-12-01
- Hapus proyek cicendo; perbaikan dari ultrareview.
