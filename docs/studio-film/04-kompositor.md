# Kompositor ringan (pengganti EffectCraft)

Kompositor ini dibuat untuk Kali NetHunter di Poco X6 Pro, yang tidak punya akses GPU dari chroot. Semuanya dikerjakan CPU lewat Chromium headless, dengan dua mode:

| Mode | Flag Chromium | Kapan dipakai |
|---|---|---|
| `cpu` (bawaan) | `--enable-unsafe-swiftshader` | Pilihan pertama |
| `angle` | `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader` | Coba bila `bench` menunjukkan lebih cepat untuk komposisi berat |

Isinya, semua berlisensi MIT kecuali GSAP:

- **PixiJS 8**: lapisan dan blend
- **pixi-filters 6**: 30+ efek
- **GSAP**: keyframe (lisensi standar, gratis termasuk komersial)
- **lottie-web**: animasi After Effects yang diekspor lewat Bodymovin

Hasil render diteruskan ke ffmpeg tanpa file frame sementara.

## Perintah

```bash
# install/studio-setup.sh sudah menjalankan npm ci. Dari folder reditor:
reditor-studio kompositor bench editor/kompositor/contoh/komposisi.json   # bandingkan mode cpu vs angle di HP-mu
reditor-studio kompositor editor/kompositor/contoh/komposisi.json --skala 0.5    # pratinjau 540x960 (dailies), ±3-4x lebih cepat
reditor-studio kompositor adegan3.json --mode angle            # final 1080x1920 -> adegan3.mp4
reditor-studio kompositor judul.json --alpha                   # latar transparan -> judul.mkv (FFV1 RGBA)
reditor-studio kompositor judul.json --alpha --di-atas footage.mp4 --keluar jadi.mp4   # langsung tumpuk di footage (audio footage ikut)
```

Opsi lain:

- `--pekerja N`: jumlah tab Chromium paralel. Bawaannya min(4, jumlah core/2, (RAM bebas − 0,8 GB)/0,6 GB).
- `--frame A-B`: render sebagian frame saja.
- `--jpeg 92`: kualitas frame antara.

Bila Chromium tidak ditemukan, set `export REDITOR_BROWSER=/usr/bin/chromium`.

## Skema `komposisi.json`

```json
{
  "lebar": 1080, "tinggi": 1920, "fps": 30, "durasi": 4,
  "latar": "#0d0d0d",
  "efek": [ {"nama": "penyesuaian", "param": {"saturation": 1.15}} ],
  "lapisan": [
    {
      "id": "judul", "jenis": "teks", "teks": "KOK BISA?",
      "gaya": {"fontSize": 150, "fill": "#ffffff", "fontWeight": "900", "stroke": {"color": "#000000", "width": 10}},
      "jangkar": 0.5,
      "awal": {"x": 540, "y": 1380, "skala": 1, "rotasi": 0, "alpha": 1},
      "mulai": 0.6, "selesai": 4,
      "kunci": {"y": [[0, 1480], [0.5, 1380, "power3.out"]], "alpha": [[0, 0], [0.3, 1]]},
      "efek": [
        {"nama": "glow", "param": {"distance": 20, "outerStrength": 3, "color": "#E8C27A"},
         "kunci": {"outerStrength": [[0, 0], [0.6, 3]]}}
      ],
      "blend": "add"
    }
  ]
}
```

**Lapisan:**

- **Jenis:** `gambar` (`src`: png/jpg/webp), `teks` (`teks`, `gaya` = TextStyle PixiJS), `bentuk` (`bentuk`: `{tipe: kotak|lingkaran, w, h, r, radius, isi, alphaIsi, garis, tebal}`), dan `lottie` (`src`: JSON Bodymovin).
- **Urutan tumpuk:** lapisan pertama paling bawah.
- **Path aset:** relatif terhadap folder `komposisi.json`.

**Keyframe (`kunci`):**

- **Format:** `properti: [[detik, nilai, ease?], ...]`. Detiknya relatif terhadap `mulai` lapisan.
- **Properti lapisan:** `x`, `y`, `skala`, `rotasi` (derajat), `alpha`.
- **Properti efek:** parameter apa pun, termasuk yang bertitik seperti `red.x` atau `center.x`.
- **Ease:** nama ease GSAP, misalnya `power2.out` atau `back.out(1.6)`. Bawaannya `power2.out` untuk lapisan dan `none` untuk efek.

**Efek** (`efek` per lapisan, atau `efek` di akar untuk seluruh layar):

| Nama | Isi |
|---|---|
| Cahaya | `glow`, `bloom`, `godray` |
| Distorsi | `shockwave`, `twist`, `bulge`, `refleksi` |
| Blur | `zoomBlur`, `motionBlur`, `radialBlur`, `blurKawase`, `blur`, `tiltShift` |
| Glitch & retro | `glitch`, `rgbSplit`, `crt`, `filmLama`, `pixelate`, `ascii`, `dot`, `noisePixi`, `noise` |
| Warna | `penyesuaian`, `hsl`, `gradasiWarna`, `overlayWarna` |
| Bentuk | `outline`, `bayangan`, `bevel`, `emboss` |

Selain nama pendek di atas, nama kelas asli pixi-filters juga diterima (misalnya `GodrayFilter`). Parameternya mengikuti dokumentasi pixi-filters, dan nilai warna boleh berupa `"#RRGGBB"`.

**Efek yang bergerak sendiri:** `time` (godray, shockwave) dan `seed` (filmLama, noise) diisi dari detik komposisi. Hasilnya **deterministik**: render ulang selalu identik.

**Catatan:**

- `filmLama` memang mengubah gambar jadi sepia/abu-abu. Pakai hanya bila memang ingin tampilan film lama.
- Footage video tidak dimuat di dalam kompositor. Render lapisan grafis dengan `--alpha`, lalu tumpuk di atas footage dengan `--di-atas` atau lewat `reditor edit`. Cara ini jauh lebih ringan di HP.

## Ukuran kecepatan (workspace uji, bukan HP)

Diukur di server cloud x86 2 core tanpa GPU (WebGL lewat llvmpipe), komposisi `contoh/` (4 lapisan, 6 efek):

| Resolusi | cpu | angle |
|---|---|---|
| 1080×1920 | ±410–490 ms/frame | ±420–475 ms/frame |
| 540×960 (`--skala 0.5`) | ±110 ms/frame | ±112 ms/frame |

- **Penyebab lambat:** ±95% waktunya habis untuk membaca hasil WebGL kembali ke CPU (rasterisasi perangkat lunak), bukan untuk logika animasi.
- **Bedanya di HP:** Poco X6 Pro punya 8 core, jadi `--pekerja` bisa 3–4. Ukur dengan `bench`.
- **Arti GL di HP:** kalau `bench` menampilkan "SwiftShader", berarti benar-benar jalur CPU Chromium. Kalau "llvmpipe", berarti Mesa (mis. dari `mesa-vulkan-drivers`) yang dipakai.
