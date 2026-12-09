# Efek ala CapCut — Mode Editor (`editor/fx.py`)

Hermes bertindak sebagai editor seperti di CapCut. Semua efek ditulis di `edit.json` lalu dirender dengan `reditor edit preview/render`.
Katalog lengkap ada di `reditor fx list`. Untuk menguji satu efek tanpa render penuh, jalankan
`reditor fx coba <klip> --in 2 --dur 3 --fx '[...]'`. Hasilnya `out/fx_coba.mp4` dan `out/fx_coba.jpg` (strip 4 frame).

## 1. Efek per klip — `clips[i].effects[]`
Setiap efek boleh diberi `start`/`end` (detik, relatif terhadap klip). Tanpa itu, efek berlaku sepanjang klip.
```json
"effects": [
  {"type": "textBehind", "text": "AKAD", "size": 380, "y": 0.45, "color": "#E8C27A", "anim": "rise"},
  {"type": "shake", "start": 0.8, "end": 1.2, "amp": 18},
  {"type": "zoomPulse", "at": [0.4, 1.6], "amount": 0.1},
  {"type": "flash", "at": [0.4]},
  {"type": "glitch", "bursts": 3}
]
```
| Kelompok | Efek |
|---|---|
| Kamera | `shake`, `zoomPulse` (punch di ketukan), `zoomIn`, `zoomOut`, `spinIn`, `freeze` (`at`, `dur`), `reverse`, `mirror` |
| Glitch/retro | `glitch` (semburan acak, `intensity` 1–3), `rgbSplit`, `vhs`, `pixelate`, `ghost` (echo), `motionBlur`, `dirBlur` |
| Cahaya/warna | `flash`, `blurIn`, `blurOut`, `bw`, `sepia`, `vintage`, `invert`, `adjust` (brightness/contrast/saturation/gamma), `sharpen`, `letterbox`, `vignette` |
| **Matte orang** | `textBehind` (teks di belakang kepala), `bgBlur` (mode potret), `colorPop` (orang berwarna, latar hitam-putih), `bgColor`, `bgImage`, `outline` (stroke putih di sekeliling orang), `glow` |

### Efek matte (segmentasi orang)
- Model `u2net_human_seg` (`"model": "akurat"`, default) dihitung sekitar 8 sampel per detik (`matteFps`) lalu diinterpolasi.
  Biayanya sekitar 50 detik per 2,5 detik klip di HP, dan hasilnya di-cache di `.reditor-work/matte_*`.
- `"model": "cepat"` (u2netp) hanya cocok untuk close-up satu orang. Di footage ramai hasilnya buruk (teruji), jadi jangan dipakai di sana.
- Supaya `textBehind` terasa "di belakang kepala", taruh teks (`y` ≈ 0,3–0,5) sampai **tertimpa** kepala/badan.
  Pakai huruf besar (`size` 260–400), font tebal, dan maksimal 1–2 kata. Cek dulu lewat `reditor fx coba`.
- Efek matte bisa digabung, urutan lapisnya tetap: latar (blur/colorPop/bg) → teks belakang → glow → outline → orang.
- Footage tanpa orang tidak memberi efek. Pastikan subjeknya manusia.

## 2. Transisi — `clips[i].transition`
Preset diambil dari CapCut: `whip`, `whipUp`, `zoom`, `flash`, `glitch`, `blur`, `dip`, `spin`, `slice`, `circle`, `squeeze`, `cover`, `radial`, `pixel`.
Preset menambahkan efek tepi di klip A/B (blur arah, zoom, glitch) **dan SFX otomatis** (whoosh/click, −14 dB).
Matikan SFX dengan `"sfx": false`, atau ganti dengan `"sfx": "VFX/sfx/swish.wav"`.
Semua nama xfade mentah (`wipeleft`, `slideup`, `hlwind`, `revealleft`, …) juga bisa dipakai. Durasi bisa diubah lewat `"duration"`.
Panduan: `whip`/`zoom` untuk ganti topik di ketukan, `glitch`/`flash` hanya untuk hook atau klimaks (maks 2), `dip` untuk penutup.

## 3. Teks animasi — `texts[]` (global, detik timeline)
```json
"texts": [{"text": "3 FAKTA", "start": 0.2, "end": 2, "anim": "pop", "y": 0.3, "size": 120,
           "box": "#E8C27A", "color": "#111111", "sfx": "pop"}]
```
- `anim`: `pop`, `bounce`, `rise`, `slide`, `typewriter` (`charMs`), `zoomOut`, `fade`, `none`.
- Gaya: `font`, `size` (px di 1080×1920), `color`, `outline`/`outlineColor`, `shadow`, `box` (kotak latar), `glow`, `uppercase`, `spacing`, `x`/`y` (0..1).
- `"sfx": "pop"` menambahkan SFX tepat saat teks muncul.
- Jangan bertabrakan dengan takarir karaoke (y ≈ 0,74 di 9:16). Headline 7 kata maksimal.

## Resep cepat (gaya CapCut populer)
| Gaya | Isi |
|---|---|
| Hook vlog | klip 1: `textBehind` judul + `zoomPulse` di kata pertama + `flash`; transisi `whip` |
| Beat edit | `zoomPulse` di setiap ketukan (`analisis/beats.json`), `shake` di drop, transisi `glitch` sekali di drop |
| Potret sinematik | `bgBlur` + `letterbox` + LUT `moody_film`, transisi `dip` |
| Highlight orang | `colorPop` + `outline` + `freeze` 0,6 dtk + teks `pop` nama |
| Retro | `vhs` + `rgbSplit` 6 + teks `typewriter` |

## Watermark / logo
Logo Cetakinds sudah tersedia di `VFX/brand/`. Sumbernya `referensi/watermark.jpg` milik pengguna, yang latarnya sudah dibuang menjadi PNG transparan:
- `cetakinds_badge.png`: logo di atas pil putih. Paling aman karena terbaca di latar apa pun. Ini default.
- `cetakinds_warna.png`: logo transparan berwarna, untuk latar terang.
- `cetakinds_putih.png`: logo putih polos, untuk footage gelap.

Cara pakainya:
- Mode Editor (`edit.json`): `"watermark": {"file": "VFX/brand/cetakinds_badge.png", "pos": "top", "width": 0.16, "opacity": 0.92}`
- Remotion (`manifest.json`): `"watermark": {"file": "vfx/brand/cetakinds_badge.png", "pos": "top"}`. Jalankan `reditor link` dan `reditor sync` sesudahnya.

`pos` bisa `top`, `bottom`, `top-left`, `top-right`, `bottom-left`, atau `bottom-right`. Posisi bawah otomatis dinaikkan supaya tidak tertutup UI Shorts/Reels.
Jaga watermark agar tidak menabrak takarir (y ≈ 74%) maupun chip sumber.
