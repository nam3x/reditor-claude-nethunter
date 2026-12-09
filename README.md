# reditor — editor video berbasis Hermes Agent untuk Kali NetHunter

[![CI](https://github.com/nam3x/reditor-claude-nethunter/actions/workflows/ci.yml/badge.svg?branch=sistem-produksi)](https://github.com/nam3x/reditor-claude-nethunter/actions/workflows/ci.yml)

Edit video **langsung dari HP** lewat terminal NetHunter: Hermes + skill `reditor-nethunter`
(turunan *remotion-storyteller*) + editor ffmpeg ringan + paket VFX bebas lisensi + peta kode graphify.

```
raw-footage/   klip & foto mentah            VO/      voiceover final (dipakai apa adanya)
referensi/     gambar/video acuan gaya       Musik/   musik latar (di-duck otomatis di bawah VO)
VFX/           light leak, flare, dust, grain, LUT .cube, transisi, SFX (prosedural, bebas lisensi)
editor/        editor ffmpeg (EDL JSON), transkripsi, generator VFX/LUT, beat/track/outline (Shorts Beat)
studio/        proyek Remotion (Shorts 9:16, YouTube 16:9, highlight; takarir karaoke; sumber fakta)
bin/reditor    CLI satu pintu
kantor/        reditor multi, WebUI kantor (:5173), belajar referensi YouTube, data channel, laporan agen
naskah/        brief-produksi.md, prompt-produksi.txt, <slug>.txt (naskah VO per video)
.agents/skills/reditor-nethunter/   skill Hermes (aturan sutradara + referensi preset)
docs/REKOMENDASI.md                 referensi kode lain yang lebih kuat + saran integrasi
```

## Pasang di NetHunter (sekali)
1. Buka **NetHunter Terminal → Kali** (chroot, root).
2. Clone ke filesystem chroot (bukan `/sdcard`):
   ```bash
   cd /root && git clone https://github.com/nam3x/reditor-claude-nethunter.git
   cd reditor-claude-nethunter && bash install/nethunter-setup.sh
   ```
   Installer memasang ffmpeg, Node ≥ 18, Python, font, library Chromium, `npm install` studio
   (Chrome Headless Shell linux-arm64 atau fallback `chromium` apt), **graphify**, faster-whisper,
   membuat paket VFX, menautkan perintah `reditor`, dan Hermes Agent (+ symlink skill ke `~/.hermes/skills`).
3. Atur model Hermes sekali: `hermes model` → *Custom endpoint* `http://127.0.0.1:20128/v1` (9Router), model `combo-gratis`.
   Semua AI di repo ini (chat, riset, kru Studio Film, tab Studio WebUI, aplikasi Android) memakai Hermes ini.
4. `reditor doctor` → semua `[ok]`.

## Aplikasi Android "Reditor" (UI mirip aplikasi chat AI, Hermes lokal)
Folder `android/` berisi aplikasi Kotlin/Jetpack Compose (APK dibangun GitHub Actions, unduh dari artifact
workflow **Android APK**). Aplikasi memakai akses root (`su`) untuk menyalakan `reditor app` di chroot NetHunter,
lalu chat dengan Hermes yang berjalan lokal: daftar percakapan di laci, jawaban mengalir (streaming), markdown,
tombol stop, ganti combo model, dan layar status NetHunter. Server manual: `reditor app start` (port 5174).

## Pakai
**Dengan Hermes (disarankan):**
```bash
cd /root/reditor-claude-nethunter && reditor hermes     # = hermes chat -s reditor-nethunter
> edit raw footage di folder raw-footage pakai VO, gaya clean modern 9:16
```
**Manual (Mode Editor, paling cepat di HP):**
```bash
cp /sdcard/DCIM/Camera/*.mp4 raw-footage/ ; cp /sdcard/Download/vo.mp3 VO/
reditor transcribe          # VO -> transcript.json (per kata)
reditor edit auto 9:16      # susun edit.json dari raw-footage
reditor edit preview        # 540p cepat
reditor edit render         # 1080p final -> out/edit_final.mp4
reditor export              # salin ke /sdcard/Movies/reditor
```
**Manual (Mode Shorts Beat — footage + musik, gaya video-editor-shorts):**
```bash
cp /sdcard/DCIM/Camera/*.mp4 raw-footage/ ; cp /sdcard/Music/lagu.mp3 Musik/
reditor shorts analyze                       # grid footage + BPM/beat/drop
reditor shorts init 30 --title "Judul" --artist "Artis"   # plan.json (drop di detik ~15)
reditor shorts sheet                         # cek crop 3:4 tiap shot
reditor shorts build                         # klip 3:4 + lacak wajah/badan + outline + master musik
nohup reditor shorts render v1 > out/shorts.log 2>&1 &   # render per potongan -> studio/out/ShortsBeat_v1.mp4
```
**Manual (Mode Remotion / motion graphic):**
```bash
reditor link && reditor sync           # folder -> studio/public, manifest -> timeline
reditor still ShortVertical 45         # cek 1 frame
reditor render short                   # out: studio/out/short_9x16.mp4
```

## Satu terminal untuk channel: `reditor multi`
Kepala Divisi + 6 agen Studio Cetakinds, **semuanya dikerjakan Hermes** (aturan:
`.agents/skills/reditor-nethunter/references/tim-agen.md`).

```bash
reditor multi        # atau reditor-multi
# ketik topik -> pilih format & durasi -> Hermes riset ide/niche + tulis naskah/brief-produksi.md, lalu berhenti menunggu VO
# rekam VO ke VO/ -> [Enter] di checkpoint aset -> Hermes produksi (docs/alur-produksi.md)
# perintah lain: /baru /produksi /status /graph /keluar
```

### Studio Film: `reditor-studio`
Alur produksi dengan hierarki kru film (ide → naskah → VO → referensi → storyboard → animasi/kompositor → QC → render → rilis),
kru AI lewat 9Router, gerbang keputusan, kompositor ringan mode CPU/ANGLE. Panduan: [`docs/studio-film/README.md`](docs/studio-film/README.md).
```bash
bash install/studio-setup.sh --apt      # sekali; berikutnya: reditor-studio setup
reditor-studio baru hp-panas --topik "kenapa HP cepat panas"
reditor-studio lanjut hp-panas --jalankan
```

### Motion graphic explainer ≤60 dtk: `reditor nalarka`
Skill `motion-graphics-by-nalarka`: naskah → VO → video explainer yang durasinya mengikuti VO (maks 60 dtk, 30 fps, H.264+AAC),
meniru gaya video referensi (palet, latar bergantian, garis tepi, tempo) dan membuat **karakter sesuai gambar referensi**
(rig SVG: pose, ekspresi, kedip, mulut ikut suara). Panduan: [`.agents/skills/motion-graphics-by-nalarka/SKILL.md`](.agents/skills/motion-graphics-by-nalarka/SKILL.md).
```bash
reditor nalarka baru kemasan --topik "kenapa kemasan berwarna cerah"
reditor nalarka referensi kemasan "Referensi Motion Graphic.mp4" --terapkan   # gaya -> gaya-referensi.json + lembar kontak
reditor nalarka karakter kemasan karakter-ana.png --id ana                   # karakter dari gambar referensi
reditor nalarka karakter-cek kemasan                                         # out/kemasan-karakter.jpg (pose & ekspresi vs referensi)
reditor nalarka still kemasan && reditor nalarka render kemasan              # out/kemasan.mp4 + -qc.json (durasi/frame terverifikasi)
```

### Produksi satu pintu & WebUI kantor
Alur lengkap: [`docs/alur-produksi.md`](docs/alur-produksi.md).
```bash
reditor produksi video-01 --galeri      # VO -> out/video-01.mp4 + -seo.md + -qc.json (cache, QC, bersih otomatis)
reditor kantor                          # SATU WebUI http://127.0.0.1:5173/?t=<token>: tab Pantau + tab Studio (unggah, chat Hermes)
reditor belajar "<link/playlist/channel/topik>" --aktifkan --skill   # profil gaya + skill animasi -> referensi/learned-styles/
reditor channel sync                    # data channel -> kantor/yt-channel-data.json + brief agen
```

### Antarmuka web & alat lain
| Perintah | Fungsi | Port |
|---|---|---|
| `reditor kantor` (= `reditor web`) | SATU WebUI: tab Pantau (proses, progres, QC, pratinjau, SEO, log) + tab Studio (unggah, chat Hermes `hermes chat`, edit file, job) | **5173** (`REDITOR_WEBUI_PORT`) |
| `reditor yt cek\|cari\|channel\|retensi` | data YouTube (kunci `YOUTUBE_KEY` di `~/.config/reditor/keys`); `channel` → `kantor/channel.json` | – |
| `reditor stick …` | Stick Explainer: video baru cukup manifest (build/still/thumb/render) | – |
| `reditor fx list\|coba` | efek ala CapCut lewat `edit.json` | – |
| `reditor stok cari\|ambil\|kredit` | footage stok Pixabay/Pexels (kredit di `raw-footage/.kredit.json`) | – |


### graphify
Peta kode `bin/`, `editor/`, `studio/`, `kantor/` (AST, offline, tanpa API key): `reditor graph` atau `/graph` di
`reditor multi`. Hermes wajib mengecek peta ini (`graphify explain`, `graphify path`) sebelum mengubah kode.

### Bersih-bersih sisa instalasi lama
`bash install/bersihkan-root.sh` menampilkan sisa Kantor 3D, artefak sementara, dan salinan repo reditor/template lama
di `/root`; `--hapus` untuk menghapus (folder di luar proyek ditanya satu per satu, daftar dicatat di `out/`).

**SFX Spesialis** mengikuti 10 langkah sound design (spotting → nada → lapisan → frekuensi → dinamika → SFX/Foley →
ambience → kejelasan VO → cek HP → loudness/QC; `references/sfx-spesialis.md`), dibantu `reditor sfx`:
```bash
reditor sfx eq Musik/lagu.mp3 out/musik_eq.wav        # ruang bicara 1–4 kHz
reditor sfx jarak VO/vo.mp3 out/musik_eq.wav          # musik >=18 LU di bawah VO?
reditor sfx mix VO/vo.mp3 out/musik_eq.wav out/mix.wav
reditor sfx hp out/mix.wav && reditor sfx fase out/mix.wav
```
Kredit: metode sound design dari panduan
"Sepuluh Langkah Sound Design pake Claude" oleh Nadiv (@davenadiv_).

## Pengembangan
```bash
pip install -r requirements-dev.txt && (cd studio && npm ci)
ruff check . && pytest -q && (cd studio && npm run typecheck)
```
Panduan lengkap di [`CONTRIBUTING.md`](CONTRIBUTING.md), perubahan di [`CHANGELOG.md`](CHANGELOG.md),
pelaporan celah keamanan di [`SECURITY.md`](SECURITY.md).

## Lisensi
[Lisensi Nonkomersial Cetakinds 1.0](LICENSE): gratis untuk belajar, pribadi, dan konten channel/usaha sendiri;
dilarang dijual, disewakan, atau dipakai untuk jasa berbayar ke pihak lain tanpa izin tertulis.

## Tips HP
- Isi daya + matikan optimasi baterai untuk NetHunter Terminal saat render panjang.
- RAM < 4 GB: `export REDITOR_CONCURRENCY=1`. Transkripsi lebih ringan: `reditor transcribe VO/x.mp3 --model base`.
- Render panjang di latar: `nohup reditor render short > out/render.log 2>&1 & tail -f out/render.log`.

Teruji di container x86_64 (Remotion 4.0.540 still + render, editor ffmpeg 1080/540p, loudnorm −14 LUFS).
Di perangkat arm64 nyata belum diuji — jalankan `reditor doctor` dan laporkan bila ada yang gagal.
