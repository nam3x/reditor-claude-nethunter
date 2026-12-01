# Proyek video

## Manifest produksi (`reditor produksi <slug>`) — semua gaya Remotion selain Stick
Contoh lengkap: `video-01/manifest.json`. Alur: `docs/alur-produksi.md`.
| Kolom | Isi |
|---|---|
| `slug`, `judulKerja`, `jadwal` | identitas; hasil = `out/<slug>.mp4` |
| `composition` | id komposisi di `studio/src/Root.tsx` (mis. `GridKisah`) |
| `vo`, `naskah`, `words` | file VO asli, naskah (`naskah/<slug>.txt`, format TEKS VO), data takarir yang ditulis pipeline (mis. `studio/src/grid/g01.json`) |
| `aset` | folder aset `studio/public/...` yang ikut kunci cache render |
| `musik` | file musik latar (opsional) |
| `voProcessing` | `{"auto": true, "tempoMin": 2.6, "tempoMaks": 1.35}` |
| `sfx` | `[{t, file, gain, nama}]` — maks 1 efek per 2 dtk, nama `SFX_Subjek_Deskripsi` |
| `sources` | `[{short, full, url, claim}]` → `-seo.md` |
| `seo` | `judul` (5), `thumbnail {konsep, teks, catatan}`, `hook3dtk {kalimat, evaluasi}`, `deskripsi`, `tags`, `hashtags`, `kredit` |
| `galeriLama` | nama file lama di galeri yang diganti saat `--galeri` |
| `qcRoi` | `[y0, y1]` px (kanvas 1920) area konten untuk QC ritme visual; tanpa ini = seluruh layar |

# Proyek Stick Explainer (preset S1 Cetakinds)

Satu folder per video: `studio/projects/<slug>/manifest.json` (+ `transcript.json`, opsional `build_manifest.py` yang menulis manifest).
Komposisinya satu untuk semua: `src/stick/StickExplainer.tsx`. Video baru = manifest baru, **tanpa kode baru**.

```bash
reditor stick new kenapa-baterai-kembung         # kerangka manifest
reditor stick transcribe kenapa-baterai-kembung VO/baterai.mp3
reditor stick build kenapa-baterai-kembung       # sync + ejaan takarir + musik/SFX
reditor stick still kenapa-baterai-kembung       # contact sheet -> studio/out/<slug>_sheet.jpg
reditor stick thumb kenapa-baterai-kembung       # thumbnail 16:9 + cover Shorts
reditor stick render kenapa-baterai-kembung v1   # final + -14 LUFS 2-pass + .srt + caption.txt + galeri
```
Contoh lengkap: `projects/hp128/build_manifest.py` (18 adegan).

## Kolom manifest (tingkat atas)
| Kolom | Isi |
|---|---|
| `audioPath` | `audio/voiceover_<slug>.mp3` (diisi `reditor stick transcribe`) |
| `musicPath`, `musicVolume` | `stick/<slug>/music.wav` (dibuat otomatis), volume ±0,12–0,16 agar musik 18–22 LU di bawah VO |
| `sources` | `[{short, full, url, claim, scenes: [id adegan]}]` → chip sumber + end card + caption |
| `keywords`, `bigWords` | kata takarir yang dikuningkan / diperbesar |
| `thumbnail` | `{text: ["VARIAN 1", "VARIAN 2"], coverFrame: 20}` |
| `upload` | `{title, description, hashtags: []}` → `out/<slug>_caption.txt` (+ sumber bernomor & komentar pin) |

## Kolom adegan
| Kolom | Nilai |
|---|---|
| `id`, `captionText`, `anchor` | seperti manifest Remotion biasa; angka ditulis digit (`128`) agar cocok dengan Whisper |
| `shot` | `phone` (pegang HP, dekat) · `face` (close-up wajah) · `board` (papan tulis) · `under` (tokoh di bawah, ruang UI di atas) · `desk` (meja + laptop) · `duo` (tokoh + "Sistem" bertopi navy di depan HP raksasa) · `tip` (medium) |
| `mood` | `indoor` · `dark` (redup) |
| `expr`, `expr2: {expr, at}` | neutral, happy, smug, shock, scared, worried, confused, squint, angry |
| `pose` | idle, wave, point, cheer, phone |
| `transitionIn` | (kosong = whip bila shot berganti) · `cut` · `flash` |
| `freeze` | dunia membeku + abu-abu (momen "Tunggu dulu") |
| `musicMute` | musik dibisukan di adegan ini (hening sebelum puncak) |
| `major` | musik pindah D minor → D mayor mulai adegan ini (loop ditutup) |
| `endcard` | end card Cetakinds (logo, tombol IKUTI → DIIKUTI ✓, daftar sumber) |
| `sfx` | `[{file, at: "kata", frac, offset, vol}]` — file kit: `motif_q`, `motif_res`, `sfx_hum`, `sfx_notif`, `sfx_tapestop`, `sfx_riser`, `sfx_impact`, `sfx_tap`, `sfx_whoosh`, `sfx_pop`, `sfx_stamp`, `sfx_tick`, `sfx_thud`, `sfx_ding`, `sfx_click`, `sfx_scribble`, `sfx_bubble`, `sfx_type`, `sfx_swish` |
| `ui` | elemen layar, masing-masing `{type, at: "kata"}` (lihat di bawah) |

## Elemen layar (`ui[].type`)
`hookText {text}` (frame 0, merah, di atas) · `tag {text, color}` · `stamp {text}` (merah) · `stamp2 {text}` (hijau ✓) ·
`unit {icon, label, eq}` (kartu rumus) · `counter {from, to, suffix}` (angka bergulir + angka lama dicoret) · `mark {text: "?"|"!"}` ·
`strike {text}` (dicoret merah) · `chips {items: [{t, at}]}` (chip terakhir hijau) · `split {at, at2}` (bar 3 bagian) ·
`quote {en, id, at, at2}` (kutipan sumber + terjemahan) · `comment {text}` (kolom komentar mengetik; default teks hp128) ·
`storage {mode: full|nav|ring, at, at2, at3}` (layar HP generik Pengaturan › Penyimpanan).
SFX otomatis mengikuti elemen (pop, stamp, tick+ding, scribble, tap) dan transisi (whoosh); tambahan khusus lewat `sfx`.
