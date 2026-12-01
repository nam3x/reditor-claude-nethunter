# reditor — Claude Code video editor untuk Kali NetHunter

Edit video **langsung dari HP** lewat terminal NetHunter: Claude Code + skill `reditor-nethunter`
(turunan *remotion-storyteller*) + editor ffmpeg ringan + paket VFX bebas lisensi + peta kode graphify.

```
raw-footage/   klip & foto mentah            VO/      voiceover final (dipakai apa adanya)
referensi/     gambar/video acuan gaya       Musik/   musik latar (di-duck otomatis di bawah VO)
VFX/           light leak, flare, dust, grain, LUT .cube, transisi, SFX (prosedural, bebas lisensi)
editor/        editor ffmpeg (EDL JSON), transkripsi, generator VFX/LUT, beat/track/outline (Shorts Beat)
studio/        proyek Remotion (Shorts 9:16, YouTube 16:9, highlight; takarir karaoke; sumber fakta)
bin/reditor    CLI satu pintu
kantor/        reditor multi (Claude + prompt Gemini siap salin) + WebUI Process Monitor :5173 + laporan agen
naskah/        brief-produksi.md, claude-prompt.txt, prompt-gemini.txt (pra-produksi)
.claude/skills/reditor-nethunter/   skill Claude Code (aturan sutradara + referensi preset)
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
   membuat paket VFX, menautkan perintah `reditor`, dan Claude Code CLI.
3. `reditor doctor` → semua `[ok]`.

## Pakai
**Dengan Claude (disarankan):**
```bash
cd /root/reditor-claude-nethunter && claude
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
Kepala Divisi + 6 agen Studio Cetakinds, **semuanya dikerjakan Claude Code** (aturan:
`.claude/skills/reditor-nethunter/references/tim-agen.md`). Gemini tidak dijalankan dari terminal; reditor hanya
membuatkan prompt siap salin bila Anda ingin riset di aplikasi Gemini.

```bash
reditor multi        # atau reditor-multi
# ketik topik -> pilih format & durasi -> pilih:
#   [1] Claude      : Claude Code riset + tulis naskah/brief-produksi.md, lalu berhenti menunggu VO
#   [2] Prompt Gemini: tiga prompt siap salin -> jalankan di aplikasi Gemini -> /tempel jawaban prompt 3
# rekam VO ke VO/vo.mp3 -> [Enter] di checkpoint aset -> Claude Code produksi Editor -> VFX -> SFX
# perintah lain: /prompt /tempel /produksi /status /graph /webui /keluar
```

### Prompt Gemini siap salin (`/prompt`)
Satu file `naskah/prompt-gemini.txt` (salinannya **Download/reditor-prompt-gemini.txt** di HP) berisi tiga prompt
terpisah. Salin isi satu prompt (teks di antara `▼▼▼ SALIN PROMPT n` dan `▲▲▲ AKHIR PROMPT n`), tempel di aplikasi
Gemini (aktifkan pencarian web bila ada), lalu lanjut ke prompt berikutnya:

| Bagian | Isi |
|---|---|
| PROMPT 1 · IDE | 5 ide video bersumber + 1–2 terkuat |
| PROMPT 2 · NICHE | bedah video pesaing, celah, kata kunci, sudut terpilih |
| PROMPT 3 · NASKAH + BRIEF | brief lengkap + naskah VO dengan penanda `===BRIEF-PRODUKSI===` … `===SELESAI===` |

Jawaban prompt 3 ditempel dengan `/tempel` (akhiri dengan baris `===SELESAI===` atau Ctrl+D) → `naskah/brief-produksi.md`
+ `naskah/claude-prompt.txt` + laporan agen. Fakta dari Gemini tetap dicek ulang Claude sebelum tampil di video.

### WebUI Process Monitor (`reditor kantor`)
Server Python murni (tanpa dependensi, tanpa animasi) di `http://localhost:5173`, auto-refresh 2 detik:
status aset (`naskah/brief-produksi.md`, jumlah file `VO/` `raw-footage/` `Musik/` `VFX/` `out/`), proses aktif
(`claude`, `ffmpeg`, `node`, `remotion`, `whisper`, `python`, … dengan PID/%CPU/%RAM/durasi), pipeline
Kepala Divisi + 6 agen dari `reditor lapor`, dan 30 baris terakhir `out/*.log`. JSON: `GET /api/status` atau
`reditor kantor status`. Server bind `0.0.0.0` (bisa dibuka dari perangkat lain di WiFi yang sama);
`REDITOR_WEBUI_HOST=127.0.0.1 reditor kantor` untuk membatasi ke HP ini saja.

### Antarmuka web & alat lain
| Perintah | Fungsi | Port |
|---|---|---|
| `reditor web` | Web UI: unggah bahan, chat Claude (`claude -p`, sesi dilanjutkan), pratinjau `studio/out/` | **8787** (`REDITOR_WEB_PORT`) |
| `reditor kantor` | WebUI Process Monitor (status aset, proses, pipeline agen, log) | **5173** (`REDITOR_WEBUI_PORT`) |
| `reditor yt cek\|cari\|channel\|retensi` | data YouTube (kunci `YOUTUBE_KEY` di `~/.config/reditor/keys`); `channel` → `kantor/channel.json` | – |
| `reditor stick …` | Stick Explainer: video baru cukup manifest (build/still/thumb/render) | – |
| `reditor fx list\|coba` | efek ala CapCut lewat `edit.json` | – |
| `reditor stok cari\|ambil\|kredit` | footage stok Pixabay/Pexels (kredit di `raw-footage/.kredit.json`) | – |

Port tidak bentrok: Web UI 8787, monitor 5173. Keduanya bisa jalan bersamaan.

### graphify
Peta kode `bin/`, `editor/`, `studio/`, `kantor/` (AST, offline, tanpa API key): `reditor graph` atau `/graph` di
`reditor multi`. Claude wajib mengecek peta ini (`graphify explain`, `graphify path`) sebelum mengubah kode.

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
Kredit: folder `kantor/` berawal dari template Kantor AI karya Maliki Saputra (@malikisaputra, lisensi nonkomersial —
gratis untuk usaha sendiri, dilarang dijual; lihat `kantor/LICENSE`). Metode sound design dari panduan
"Sepuluh Langkah Sound Design pake Claude" oleh Nadiv (@davenadiv_).

## Tips HP
- Isi daya + matikan optimasi baterai untuk NetHunter Terminal saat render panjang.
- RAM < 4 GB: `export REDITOR_CONCURRENCY=1`. Transkripsi lebih ringan: `reditor transcribe VO/x.mp3 --model base`.
- Render panjang di latar: `nohup reditor render short > out/render.log 2>&1 & tail -f out/render.log`.

Teruji di container x86_64 (Remotion 4.0.540 still + render, editor ffmpeg 1080/540p, loudnorm −14 LUFS).
Di perangkat arm64 nyata belum diuji — jalankan `reditor doctor` dan laporkan bila ada yang gagal.
