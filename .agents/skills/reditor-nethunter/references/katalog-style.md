# Katalog Style — referensi yang DITAWARKAN ke pengguna

Aturan pakai (permintaan pengguna):
- **Sebelum mengedit footage** (Mode Editor / Shorts Beat): tawarkan 3–4 style EDITING dari bagian A yang cocok dengan
  bahan & tujuan video. Setiap pilihan sebut: kode + nama, ciri singkat, contoh kreator/karya acuan, dan tautan cari referensi.
- **Sebelum membuat motion graphic** (Mode Remotion): tawarkan 3–4 style ANIMASI dari bagian B (di samping preset wajib
  Stick-figure Cetakinds / Explainer Sejarah Chibi / stickman A1–B7 bila topiknya cocok). Format sama.
- Pengguna memilih kode (mis. "E3" atau "M5"), boleh mencampur ("E2 + transisi E5"), atau mengirim video referensi sendiri
  (video referensi pengguna selalu menang). Style terpilih dicatat di `edit.json` / `manifest.json` (`style`).
- Contoh kreator hanya sebagai acuan GAYA. Jangan meniru logo, karakter, aset, musik, atau intro khas mereka.
- Lewat web (`hermes chat`): tulis pilihan bernomor, bukan AskUserQuestion.
- Semua style tetap tunduk pada `visual-tajam.md` (ukuran teks, safe zone, grain/gerak seperlunya).

Tautan "cari" = pencarian YouTube; buka dan pilih contoh yang paling mirip keinginan.

---

## A. Style EDITING (raw footage)

| Kode | Nama | Ciri | Cocok untuk | Contoh acuan | Resep reditor |
|---|---|---|---|---|---|
| **E1** | Clean Talking-Head | Jump cut membuang jeda, punch-in 8–12% bergantian tiap 2–4 kalimat, teks kata kunci pop, b-roll singkat | edukasi, tips, review | gaya Ali Abdaal, Thomas Frank | `motion: punch` selang-seling, transition `cut`, `zoomPulse` di kata kunci, LUT `clean_bright` |
| **E2** | Retention Cepat (high-energy) | Potongan 1–2 dtk, zoom & SFX tiap momen, teks besar berwarna, tidak ada detik "mati" | Shorts hiburan, challenge, fakta cepat | gaya MrBeast, Shorts viral | transition `whip`/`zoom`/`flash`, `zoomPulse`, `shake` kecil di beat, takarir 1–3 kata |
| **E3** | Cinematic B-roll | Shot lambat, speed ramp, match cut, letterbox 2.39, grading film, musik membangun | travel, produk, event, brand | gaya Peter McKinnon, Sam Kolder (travel) | `kenburns`, `letterbox`, LUT `teal_orange`/`moody_film`, transition `blur`/`dip`, grain ≤ 0,08 |
| **E4** | Vlog Jump-Cut | Jujur & personal, jump cut, timelapse, teks tulisan tangan, musik ringan | vlog harian, behind the scene | gaya Casey Neistat | transition `cut`, `speed` untuk timelapse, LUT `warm_soft` |
| **E5** | Beat-Sync Montage | Setiap potongan jatuh di beat, flash/zoom di drop, goyang hanya di drop | Reels musik, highlight event, outfit/produk | edit "beat sync" CapCut/Reels | **Mode Shorts Beat** (`references/shorts-beat.md`) |
| **E6** | Dokumenter / Investigasi | Narasi VO tenang, peta & arsip, kartu teks judul bab, L-cut/J-cut audio | sejarah, berita, analisis | gaya Johnny Harris, Vox | `dip` antar bab, `headline`/`subtext`, `kenburns` untuk foto arsip, LUT `moody_film` |
| **E7** | Produk / Commercial | Close-up bersih, gerak halus, teks fitur minimalis, latar diganti/blur | jualan, UMKM, unboxing | gaya iklan produk Apple, unboxing rapi | `bgBlur`/`bgColor`, `zoomIn` pelan, transition `cover`/`slice`, LUT `clean_bright` |
| **E8** | Retro / Lo-fi | VHS, glitch, warna pudar, frame miring, font monospace | nostalgia, musik, humor | estetika VHS 90-an, lo-fi | `vhs`, `glitch`, `vintage`, transition `glitch`/`pixel` (pakai tipis: grain/noise menurunkan ketajaman) |

Cari referensi:
- E1 https://www.youtube.com/results?search_query=ali+abdaal+editing+style
- E2 https://www.youtube.com/results?search_query=mrbeast+editing+style+breakdown
- E3 https://www.youtube.com/results?search_query=peter+mckinnon+cinematic+b-roll
- E4 https://www.youtube.com/results?search_query=casey+neistat+vlog+editing+style
- E5 https://www.youtube.com/results?search_query=beat+sync+edit+capcut
- E6 https://www.youtube.com/results?search_query=johnny+harris+editing+style
- E7 https://www.youtube.com/results?search_query=product+commercial+editing+broll
- E8 https://www.youtube.com/results?search_query=vhs+retro+edit+style

Teknik potong yang dipakai lintas style (sebut saat menjelaskan pilihan):
- **Jump cut** (buang jeda dalam satu shot), **J-cut** (suara klip berikut terdengar lebih dulu), **L-cut** (suara klip sebelumnya
  berlanjut di atas gambar baru), **match cut** (dua shot disambung lewat bentuk/gerak yang sama), **speed ramp** (lambat ↔ cepat
  dalam satu shot), **cutaway/b-roll** (gambar pendukung saat VO berbicara).

---

## B. Style ANIMASI (motion graphic / Remotion)

| Kode | Nama | Ciri | Cocok untuk | Contoh acuan | Kelayakan di HP |
|---|---|---|---|---|---|
| **M1** | Flat Vector Explainer | Bentuk geometris rapi, palet cerah terbatas, karakter sederhana, gerak spring halus | sains, edukasi, "kok bisa" | gaya Kurzgesagt, TED-Ed | Penuh |
| **M2** | Kinetic Typography | Kata/kalimat sebagai visual utama, ritme ikut VO, ukuran & berat font bermain | kutipan, motivasi, hook, lirik | title sequence Saul Bass, lyric video | Penuh (paling ringan & paling tajam) |
| **M3** | Paper Cutout / Collage | Foto terpotong, tekstur kertas, sobekan, stop-motion 12 fps | sejarah, opini, dokumenter | gaya Vox, mixed-media collage | Penuh (butuh gambar/foto) |
| **M4** | Infografis Data | Grafik tumbuh, angka menghitung naik, peta, ikon | ekonomi, statistik, perbandingan | infografis berita, data explainer | Penuh |
| **M5** | 2.5D Parallax | Lapisan 2D di kedalaman berbeda, kamera bergerak pelan, cahaya volumetrik | cerita, sejarah, suasana | parallax foto dokumenter | Penuh |
| **M6** | Isometric | Dunia kotak 30°, kota/pabrik/proses mini, gerak mekanis | proses, teknologi, alur kerja | ilustrasi isometric tech | Mendekati (SVG/CSS 3D) |
| **M7** | 3D Low-poly | Objek 3D primitif, kamera orbit, bayangan lembut | produk, ruang angkasa, mesin | Three.js low-poly | Terbatas (render CPU lambat; adegan pendek) |
| **M8** | Liquid Glass / Glassmorphism | Kartu transparan blur, refleksi, gradien lembut, UI melayang | teknologi, aplikasi, gadget | estetika UI modern 2025–2026 | Mendekati (blur berat; batasi lapisan) |
| **M9** | Doodle / Hand-drawn | Garis goyang (boil), tulisan tangan, papan tulis | tips, cerita lucu, anak | whiteboard animation | Penuh |
| **M10** | Neon / Cyber | Latar gelap, garis glow, grid, glitch halus | game, teknologi, misteri | synthwave/cyberpunk | Penuh (glow ringan; hati-hati banding gradien) |

Preset bawaan proyek (tetap ditawarkan bila topiknya cocok): **Stick-figure Kok Bisa (Cetakinds)** → `style-stickfigure.md`,
**Explainer Sejarah Chibi** → `style-explainer-sejarah.md`, **stickman A1–A8 / B1–B7** → `stickman-director.md`.

Cari referensi:
- M1 https://www.youtube.com/results?search_query=kurzgesagt+style+flat+animation
- M2 https://www.youtube.com/results?search_query=kinetic+typography+animation
- M3 https://www.youtube.com/results?search_query=paper+cutout+collage+animation+explainer
- M4 https://www.youtube.com/results?search_query=data+infographic+motion+graphics
- M5 https://www.youtube.com/results?search_query=2.5d+parallax+animation+documentary
- M6 https://www.youtube.com/results?search_query=isometric+motion+graphics
- M7 https://www.youtube.com/results?search_query=low+poly+3d+motion+graphics
- M8 https://www.youtube.com/results?search_query=glassmorphism+motion+graphics
- M9 https://www.youtube.com/results?search_query=doodle+whiteboard+animation+explainer
- M10 https://www.youtube.com/results?search_query=neon+cyberpunk+motion+graphics

Saat menawarkan style animasi, isi juga (sesuai aturan style brief di SKILL.md): palet 3–5 hex, tipografi, gaya grafis,
nuansa gerak (ikuti angka durasi/easing di `visual-tajam.md` §5), dan tingkat kelayakan di HP.

## Sumber riset
- Teknik potong: https://vimeo.com/blog/post/guide-to-film-cuts ; https://www.premiumbeat.com/blog/9-essential-video-editing-cuts ;
  https://artlist.io/blog/editing-techniques
- Tren motion 2026 (kinetic type, collage/cutout, liquid glass, campuran 2D/3D): https://graphicdesignjunction.com/2026/01/video-and-motion-creative-trends-2026/ ;
  https://designity.com/blog/2d-animation-trends-2026 ; https://lottiefiles.com/blog/inspiration/animation-and-motion-design-trends
