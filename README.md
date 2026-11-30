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
kantor/        Kantor 3D Studio Cetakinds: 6 agen (Ide, Niche, Naskah, Editor, VFX, SFX) + laporan harian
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

## Tim agen Studio Cetakinds + Kantor 3D
Claude bekerja sebagai 6 agen berurutan untuk channel YouTube Cetakinds: **Ide → Niche → Naskah → Editor → VFX → SFX**
(aturan: `.claude/skills/reditor-nethunter/references/tim-agen.md`). Setelah naskah selesai, Claude berhenti dan menunggu VO.
```bash
claude
> agen ide: cari 5 ide video minggu ini untuk Cetakinds
reditor kantor            # dashboard 3D di http://localhost:5173 (buka di Chrome HP)
reditor lapor --lihat     # laporan tiap agen (ditulis Claude lewat `reditor lapor <agen> "..."`)
reditor kantor rekam out/kantor.mp4   # timelapse 30 dtk 1080x1920 (jalankan `reditor kantor` di terminal lain)
```
**SFX Spesialis** mengikuti 10 langkah sound design (spotting → nada → lapisan → frekuensi → dinamika → SFX/Foley →
ambience → kejelasan VO → cek HP → loudness/QC; `references/sfx-spesialis.md`), dibantu `reditor sfx`:
```bash
reditor sfx eq Musik/lagu.mp3 out/musik_eq.wav        # ruang bicara 1–4 kHz
reditor sfx jarak VO/vo.mp3 out/musik_eq.wav          # musik >=18 LU di bawah VO?
reditor sfx mix VO/vo.mp3 out/musik_eq.wav out/mix.wav
reditor sfx hp out/mix.wav && reditor sfx fase out/mix.wav
```
Kredit: Kantor 3D diturunkan dari template Kantor AI karya Maliki Saputra (@malikisaputra, lisensi nonkomersial —
gratis untuk usaha sendiri, dilarang dijual; lihat `kantor/LICENSE`). Metode sound design dari panduan
"Sepuluh Langkah Sound Design pake Claude" oleh Nadiv (@davenadiv_).

## Tips HP
- Isi daya + matikan optimasi baterai untuk NetHunter Terminal saat render panjang.
- RAM < 4 GB: `export REDITOR_CONCURRENCY=1`. Transkripsi lebih ringan: `reditor transcribe VO/x.mp3 --model base`.
- Render panjang di latar: `nohup reditor render short > out/render.log 2>&1 & tail -f out/render.log`.

Teruji di container x86_64 (Remotion 4.0.540 still + render, editor ffmpeg 1080/540p, loudnorm −14 LUFS).
Di perangkat arm64 nyata belum diuji — jalankan `reditor doctor` dan laporkan bila ada yang gagal.
