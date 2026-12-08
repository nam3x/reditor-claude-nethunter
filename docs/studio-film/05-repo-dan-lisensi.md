# Repo sumber: status, peran, dan lisensi

| No | Repo | Kategori | Fungsi utama | Dipakai di studio sebagai | Status uji |
|---|---|---|---|---|---|
| 1 | JuneYaooo/rea-video | Riset & referensi | Membedah video referensi per shot (kode/AI/3D/live), lalu menghasilkan VIDEO.md + rencana remake | **Production Designer**: tahap `referensi` | ✅ terpasang (uv), `decompose` jalan: video uji terdeteksi "code render 86%" |
| 2 | lemomo-ai/lemo-opuscar | Skill & gaya | 99 gaya film berbasis kode + skill sutradara | **Production Designer / Art Director**: pustaka gaya di tahap `storyboard` | ✅ skill terpasang; pustaka gaya diunduh skill ke `~/lemo-opuscar` saat pertama dipakai |
| 3 | yihui-dev/awesome-opus5-5-videos | Referensi (katalog) | 703 prompt video kode (motion graphic, explainer, 3D) | **Periset / Sutradara**: bank contoh format, bukan kode | ✅ di-clone (`data/videos.json`); tidak ada yang perlu dipasang |
| 4 | heygen-com/hyperframes | Mesin video | HTML + GSAP → MP4 deterministik; CLI + skill agen | **Mesin render** adegan kinetik/HTML | ✅ CLI 0.10.23; render 10 dtk 1080p = 25–32 dtk di workspace uji (x86, GPU software) |
| 5 | remotion-dev/remotion | Mesin video | Video React terprogram | **Mesin render utama** (sudah ada di reditor `studio/`) | ✅ hanya README/lisensi; Remotion sudah terpasang lewat npm di reditor |
| 6 | remotion-dev/skills | Skill | Praktik terbaik Remotion untuk agen | **Animator / Editor** | ✅ 6 skill terpasang |
| 7 | storytold/effectcraft | Kompositing | — | **Diganti `editor/kompositor/`**: PixiJS + pixi-filters + GSAP + Lottie, render lewat Chromium mode `cpu`/`angle` (lihat `docs/studio-film/04-kompositor.md`) | ✅ kompositor diuji: 30+ efek, keyframe, Lottie, alpha + tumpuk di footage |
| 8 | greensock/GSAP | Mesin animasi | Timeline animasi JS | Dipakai adegan HyperFrames dan mesin `editor/gaya` reditor | ✅ npm 3.15.1 |
| 9 | ahujasid/mcp-for-blender | ~~Jembatan 3D~~ | — | **Tidak dipakai**: studio tidak memakai Blender | Tidak dipasang |
| 10 | patch-gg/pixelfx | Efek | 244 efek piksel + render sprite sheet + skill | **VFX Artist**: tahap `aset-piksel` | ✅ render `fire/campfire` 90 frame |
| 11 | heydamir/unslop | Quality gate (playbook) | Skill yang membersihkan UI "AI-looking" | **Art Director**: untuk kartu judul/UI di adegan | ✅ skill terpasang |
| 12 | pbakaus/impeccable | Quality gate (otomatis) | 62 aturan deterministik pendeteksi slop | **Art Director**: tahap `qc-desain`, tanpa AI | ✅ `detect` menangkap 2 temuan yang ditanam di uji (font Inter, palet ungu) |
| 13 | anthropics/skills | Skill | Contoh skill resmi (frontend-design, skill-creator, dll.) | **Art Director** (frontend-design) + alat membuat file kru (skill-creator) | ✅ 2 skill terpasang |
| 14 | mrdoob/three.js | Mesin 3D | Pustaka 3D WebGL | Adegan `3d` lewat `@remotion/three` / `editor/gaya/kartun-3d` | ✅ npm r187 |
| 15 | Jakeschincariol/youtube-agent-skill | Skill YouTube | 11 skill: naskah (21 formula hook), judul+thumbnail, SEO, retensi, viral | **Periset, Analis, Penulis, Tim Rilis** | ✅ 11 skill terpasang |

## Repo referensi/katalog (tidak dipasang sebagai kode)

- **#3 awesome-opus5-5-videos**: Periset dan Sutradara membaca `data/videos.json` untuk mencari *format* (misalnya "explainer 3D satu objek berputar"), lalu menulis ulang adegan untuk topik sendiri.
- **#5 remotion**: monorepo 1.200+ halaman dokumentasi. Di HP cukup paket npm yang sudah ada di reditor. Repo ini di-clone tipis hanya untuk lisensi.
- **#13 anthropics/skills**: hanya skill yang relevan yang dipasang (frontend-design, skill-creator, canvas-design tersedia di vendor).

## Lisensi yang perlu diingat

- **Remotion**: gratis untuk perorangan dan perusahaan dengan maksimal 3 karyawan. Lebih dari itu perlu lisensi perusahaan.
- **GSAP**: gratis termasuk komersial. Larangannya hanya untuk alat *no-code* pembuat animasi yang bersaing dengan Webflow, jadi pemakaian untuk video pribadi aman.
- **lemo-opuscar**: dokumen dan prompt gayanya CC BY-NC 4.0, kodenya MIT. **Film yang kamu buat menjadi milikmu, termasuk untuk komersial.** Karena itu prompt gaya tidak disalin ke repo reditor, tetapi dibaca dari pustaka yang diunduh skill-nya.
- **unslop**: CC BY 4.0, perlu atribusi bila didistribusikan ulang.
- **rea-video**: perintah `remake-run`, `remake`, dan `assemble` mengirim job ke Capsule Cinema (berbayar). `reditor-studio` tidak pernah memanggilnya.
