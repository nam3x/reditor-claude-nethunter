# editor/gaya — pustaka gaya animasi + render hemat CPU

Sepuluh gaya animasi reel 9:16 dari [claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills)
(MIT, © 2026 Artem Novitckii, lihat `LICENSE-claude-animation-skills.txt`; font OFL di `fonts/`). Nama dibuat generik;
yang dipakai pola gerak, bukan karakter, logo, atau merek yang dirujuk namanya oleh repo itu. Takarir bawaan engine
dimatikan: takarir selalu dari kit Remotion supaya seragam.

```bash
reditor gaya siapkan                    # sekali: playwright-core + three + gsap (Chromium sistem, tidak diunduh)
reditor gaya bench                      # ukur biaya per gaya di perangkat ini -> .reditor-work/gaya-bench.json
reditor gaya list                       # katalog + ms/frame terukur
reditor gaya rekomendasi <slug>         # gaya per kalimat naskah, perlu kombinasi atau tidak, perkiraan waktu render
reditor gaya coba urai-lapisan --snap 3.8
reditor gaya proyek <slug> kartun-3d    # salin mesin adegan-kode untuk ditulis adegannya
reditor gaya cek-teks <slug>            # QC tulisan adegan kartun-3d (tertutup/terpotong/kecil) tanpa render, beberapa detik
reditor gaya cek-teks --proyek studio/projects/<slug>/kartun-3d   # sama, langsung pada folder adegan saat menulis shot
reditor produksi <slug>                 # composition GayaKombinasi + kolom "gaya" -> render per segmen + rakit + mix + QC
```

## Katalog

| Gaya | Dimensi | Peran | Mesin | Cocok untuk |
|---|---|---|---|---|
| `garis-grafik` | 2D | sisipan | GSAP | angka nyata yang berubah (pertumbuhan, harga, evolusi) |
| `garis-minimal` | 2D | sisipan | GSAP | progres bertahap, kebiasaan, penutup reflektif |
| `garis-cabang` | 2D | sisipan | GSAP | satu hal jadi banyak: pilihan, penyebaran, berantai |
| `vektor-angkasa` | 2D | sisipan* | GSAP | skala, ukuran, jarak, angkasa |
| `peta-rute` | rute | sisipan | three.js | lokasi, perjalanan, jarak, titik nol |
| `urai-lapisan` | 2,5D | sisipan | three.js | isi/komponen gadget (model HP sudah ada) |
| `voxel` | 3D | sisipan* | three.js | proses membangun/menyusun dengan satu payoff |
| `low-poly` | 3D | sisipan* | three.js | kisah nyata sedih/aneh: hewan, sejarah, legenda |
| `kartun-3d` | 3D | pembawa* | three.js (renderAt) | **stickman Cetakinds 3D** (gaya baku, `referensi/stickman-cetakinds.md`): "bagaimana kalau" fisik, K3, benturan, pecah, tembus. Detail Indonesia (papan proyek, rambu K3, warung, motor berpelat, ruko) di `engine/kartun-3d/src/indonesia.js` |
| `kartun-cerah` | 2D | pembawa* | kanvas (renderFrame) | explainer bertokoh, "kok bisa" sehari-hari |
| `remotion-kit` | 2D | — | Remotion | seluruh video gaya Cetakinds yang sudah ada (tidak dicampur) |

\* templatnya satu adegan contoh: topik baru perlu adegan baru ditulis (biaya kerja Claude, bukan CPU).

- **Pembawa** bisa membawa seluruh cerita (banyak shot). **Sisipan** = satu animasi ~4 dtk untuk bagian naskah tertentu;
  segmen lebih panjang dari animasi + 2 dtk diisi beberapa spek (`"spec": [ {...}, {...} ]`).

## Aturan memilih (dipakai `rekomendasi`, lalu DIPERIKSA Claude terhadap isi naskah)

1. Gaya pembawa = `kartun-3d` bila kalimat uji-fisik berbukti kuat menguasai ≥ 40% durasi; selain itu `kartun-cerah`.
2. Kalimat pindah ke gaya sisipan hanya bila buktinya kuat (skor ≥ 2: satu kata kunci spesifik, atau dua kata biasa).
3. Segmen sisipan < 3 dtk dilebur kembali ke pembawa (ganti gaya sependek itu hanya menambah biaya & mengganggu).
4. Maksimal 3 gaya per video. Kombinasi hanya bila isi naskah memang berpindah jenis (angka → lokasi → benda fisik).
5. Rekomendasi adalah draf berbasis kata kunci. Claude membaca naskahnya: buang sisipan yang hanya kebetulan
   menyebut kata kunci; tambahkan bila visual jelas lebih kuat (mis. komponen HP → `urai-lapisan`).

## Efisiensi CPU

Semua angka diukur di HP ini (8 core arm64, tanpa GPU) dengan `reditor gaya bench`; hasil per perangkat di
`.reditor-work/gaya-bench.json` dan dipakai otomatis oleh render & rekomendasi.

- **Jalur grafis per gaya.** Memaksa `--use-angle=swiftshader` membuat kanvas 2D & DOM dirasterisasi lewat GPU emulasi:
  2–4× lebih lambat (stickman 722 → 336 ms/frame, garis-cabang 310 → 94). Bawaan sekarang hanya
  `--enable-unsafe-swiftshader` (WebGL lewat SwiftShader-Vulkan). Untuk WebGL berat, bench menguji kedua jalur dan
  menyimpan pemenangnya (mis. `voxel` lebih cepat di ANGLE: 1303 → 1048 ms/frame).
- **Pool browser.** Satu Chromium per worker untuk seluruh batch (semua segmen video); pindah segmen = muat halaman,
  bukan buka browser. Worker mengutamakan potongan dari halaman yang sudah termuat, lalu jalur grafis yang sama.
- **Potongan mengikuti biaya muat.** Job dipecah ke worker lain hanya bila kerja render ≥ 3× biaya muat halamannya
  (urai-lapisan memuat ±12–17 dtk karena membangun lingkungan cahaya; tidak dipecah untuk segmen pendek).
- **Worker dari pengukuran.** 1/2/4 proses diuji; dipilih yang ≥ 10% lebih cepat, dibatasi RAM (2D ±450 MB,
  WebGL ±700 MB per proses). WebGL berat sering tidak untung > 2 proses (SwiftShader sudah multi-thread).
- **Frame tahan gratis**: templat dirender sepanjang animasinya saja; sisa durasi = frame terakhir ditahan (`tpad`),
  push-in pelan Remotion menjaga ritme visual.
- **Resolusi WebGL berskala**: rute/2,5D 0,75, voxel 0,67, diperbesar ke 1080×1920. `--draf` = 0,5 tanpa antialias.
- **Tangkapan murah**: kanvas murni (stickman) diambil langsung dari `<canvas>` dalam satu panggilan; lainnya
  screenshot JPEG. Encode antara x264 veryfast (±17 ms/frame, bukan hambatan), thread ffmpeg dibatasi.
- **Cache per segmen**: kunci = gaya + spek + rentang + templat + renderer. Mengubah satu segmen = render satu segmen.
- **Gagal cepat**: satu worker gagal → worker lain berhenti; batas waktu frame 3 menit untuk frame 3D berat.
- **Blur kanvas**: jangan `ctx.filter = 'blur()'` lalu menggambar banyak bentuk (filter dikenakan per goresan:
  adegan contoh stickman 5+ dtk/frame). Pakai `blurLayer(ctx, px, (b) => {...})` dari `engine/kartun-cerah/lib.js`
  (gambar 1/4 ukuran, blur sekali, diperbesar): 0,4 dtk/frame, tampilan setara.
- `REDITOR_GL=gpu` bila ada GPU yang bisa dipakai Chromium; `REDITOR_CONCURRENCY=1` untuk RAM kecil.

## Manifest (composition `GayaKombinasi`)

```json
{
  "composition": "GayaKombinasi",
  "words": "studio/src/gaya/words.json",
  "gaya": {
    "segmen": [
      {"kalimat": [1, 2], "gaya": "kartun-cerah", "proyek": "studio/projects/<slug>/kartun-cerah"},
      {"kalimat": [3, 3], "gaya": "urai-lapisan", "spec": {"title": "HP", "subtitle": "Bagian bawah", "labels": [["Mikrofon", "lubang kecil"], ...]}},
      {"kalimat": [4, 13], "gaya": "kartun-cerah", "proyek": "studio/projects/<slug>/kartun-cerah"}
    ],
    "chip": [{"text": "Sumber: ...", "a": 5.3, "b": 8.6}],
    "captionTop": 1300
  }
}
```
Segmen bersambung tanpa celah (kalimat 1-based dari naskah). Waktu diambil dari data kata produksi; adegan pembawa
(`kartun-3d`, `kartun-cerah`) memakai detik VO global, jadi satu proyek adegan dipakai oleh beberapa segmen.

**Logo CTA.** Logo `studio/public/brand/logo.png` tampil otomatis di kartu CTA (kalimat terakhir berisi "ikuti/subscribe"),
dari awal kalimat itu sampai video selesai, dan tidak tampil di bagian lain (tanpa watermark). Atur lewat `gaya.cta`:
`false` = tanpa logo, angka = nomor kalimat CTA.
