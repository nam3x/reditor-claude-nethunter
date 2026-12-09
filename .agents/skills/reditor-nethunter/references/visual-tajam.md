# Visual Tajam & Jelas — checklist sebelum render

Tujuan: hasil tetap tajam SETELAH diunggah (YouTube/TikTok/Reels selalu mengompres ulang).
Prinsipnya: kirim master yang bersih, sesuai spesifikasi platform, dan "mudah dikompres".

## 1. Encoding master (sudah jadi default proyek)
| Mesin | Default | Catatan |
|---|---|---|
| Mode Editor (`reditor_edit.py`) | libx264 `medium`, CRF 18, yuv420p, scaling `lanczos`, tag BT.709 (`-x264-params colorprim/transfer/colormatrix=bt709`, `-color_range tv`) | Override per proyek lewat `edit.json`: `"crf"`, `"preset"`. |
| Remotion (`remotion.config.ts`) | JPEG frame q95, CRF 18, yuv420p, `setColorSpace('bt709')` | Override: `REDITOR_CRF`, `REDITOR_JPEG_QUALITY`. |
| Shorts Beat (`shorts_plan.py`) | CRF 17, `lanczos`, `unsharp` ringan untuk sumber < 900 px | |

- CRF: 16–18 untuk master unggah; 20+ hanya untuk pratinjau. Angka lebih kecil = lebih tajam, file lebih besar.
- Preset lebih lambat (`slow`) sedikit lebih efisien, tapi di HP waktu render naik ±1,5–2×; pakai hanya untuk final pendek.
- Teks/grafis warna jenuh (terutama MERAH di atas gelap) bisa tampak blur karena 4:2:0 memotong resolusi warna. Jangan pakai yuv444p untuk unggahan (sebagian pemutar/HP tidak mendukung, platform tetap mengubah ke 4:2:0). Solusinya di desain: tambah outline/stroke gelap atau terang, perbesar teks, hindari merah tipis di atas biru/hitam.
- Tag warna BT.709 mencegah warna "pudar/pucat" setelah diunggah atau beda di Chrome vs HP. Cek: `ffprobe -v error -select_streams v -show_entries stream=color_space,color_primaries,color_transfer -of default=nw=1 out.mp4`.
- Footage HDR dari HP (HLG/PQ, BT.2020) harus di-tone-map ke BT.709, bukan cuma diberi tag ulang — kalau tidak, hasilnya pucat.

## 2. Spesifikasi unggah
- Resolusi native: 9:16 = 1080×1920, 16:9 = 1920×1080. Jangan unggah resolusi aneh (mis. 1078 px) — platform mengompres lebih keras.
- Frame rate: ikuti sumber (24/25/30). 60 fps hanya jika footage memang 60 fps.
- YouTube (resmi): H.264 High, MP4, VBR, 4:2:0; bitrate acuan 1080p 8 Mbps (24–30 fps) / 12 Mbps (50–60 fps). Tidak ada batas bitrate wajib.
- Trik YouTube long-form (anekdot forum, belum resmi): unggah 1440p membuat YouTube memakai VP9 yang lebih tajam. Untuk Shorts belum terbukti. Kalau mau, render Remotion `--scale=1.3333` (1080→1440) hanya untuk video 16:9 pendek, karena di HP render jauh lebih lama.
- TikTok/Reels: aktifkan "Upload HD/kualitas tinggi" di aplikasi, matikan penghemat data, unggah dari file master (bukan hasil unduhan/ekspor ulang).

## 3. Sumber & olah gambar
- Urutan filter footage: denoise (jika berbintik) → scale (`lanczos`) → grading/LUT → sharpen ringan → teks/grafis. Teks dan grafis tidak pernah ikut di-sharpen.
- Denoise: `hqdn3d=2:1:3:3` (cepat, ringan). `nlmeans` lebih bagus tapi sangat lambat di HP; pakai hanya untuk klip pendek.
- Sharpen: `cas=0.4` (0,4–0,6) atau `unsharp=5:5:0.5`. Hanya untuk footage yang memang lembut/upscale. Berlebihan = halo putih + file berat.
- Upscale dari < 720p tetap terlihat lembut. Lebih baik dipakai kecil (kartu/picture-in-picture) daripada full layar.
- Grain/noise/dust menghabiskan bitrate platform sehingga seluruh frame jadi blur. Untuk unggahan: grain ≤ 0,08 opacity, atau tanpa grain di adegan yang banyak teks.
- Gerak kamera (ken burns, shake, zoom cepat) juga menurunkan ketajaman setelah kompresi. Pakai seperlunya, dan sisakan adegan diam saat ada teks penting.

## 4. Desain yang terbaca jelas (motion graphic & teks)
- Ukuran teks minimal: judul 72–110 px, takarir 56–72 px, label/sumber ≥ 32 px (kanvas 1080×1920). Teks < 28 px hampir pasti hancur setelah kompresi.
- Font tebal (600–900) dengan stroke 4–8 px atau shadow lembut; hindari font tipis/serif halus di atas foto.
- Kontras teks ≥ 4,5:1 terhadap latar (WCAG); di atas footage ramai pakai kotak/scrim semi-transparan.
- Safe zone 9:16 (perkiraan, cek preview tiap platform): atas ±108 px, bawah ±320 px, kanan ±120 px (tombol). Takarir & CTA di dalam area aman, minimal 50 px dari tepi untuk teks yang bergerak/membesar.
- Garis tipis 1 px dan pola halus (garis rapat, kotak-kotak kecil) berkedip/moire setelah kompresi; pakai garis ≥ 2–3 px.
- Gradien halus lebar bisa "banding" (bergaris). Tambahkan noise sangat tipis di gradien atau pakai warna lebih kaya.
- Tahan teks di layar minimal ±0,25 dtk per kata (lebih lama dari durasi diucapkan) agar terbaca.

## 5. Gerak (animasi) yang enak dilihat
- Durasi: elemen kecil 150–250 ms, elemen besar/kartu 300–500 ms, transisi adegan 300–600 ms. Keluar 30–50% lebih cepat dari masuk.
- Easing: masuk pakai ease-out (cepat lalu melambat), keluar pakai ease-in. Linear hanya untuk gerak konstan (ticker, scroll, rotasi).
- Overshoot/spring 5–10% hanya untuk aksen (angka penting, ikon sukses), bukan setiap elemen.
- Stagger antar item 30–80 ms, maksimal 8–10 item, total < 500 ms.
- 12 prinsip animasi (Disney) yang paling berguna di motion graphic: anticipation, follow-through/overlap, slow in-slow out, arcs, squash & stretch (untuk karakter/ikon lucu), staging (satu fokus per momen).
- Motion blur (`@remotion/motion-blur` / ffmpeg `tmix`) membuat gerak cepat lebih halus, tapi berat di HP; pakai di gerakan cepat saja.

## 6. QC sebelum diserahkan
1. Contact sheet + cek 3 frame penuh 100% (bukan thumbnail): teks tajam, tidak ada halo/banding.
2. `ffprobe`: resolusi, fps, tag BT.709, durasi = VO.
3. Tonton di HP sendiri dengan kecerahan sedang — layar HP adalah tempat penonton menonton.

## Sumber
- YouTube recommended upload encoding settings — https://support.google.com/youtube/answer/1722171
- FFmpeg H.264 guide (CRF, preset, tune) — https://trac.ffmpeg.org/wiki/Encode/H.264
- FFmpeg chroma subsampling — https://trac.ffmpeg.org/wiki/Chroma%20Subsampling
- FFmpeg colorspace wiki — https://trac.ffmpeg.org/wiki/colorspace
- FFmpeg denoise wiki — https://trac.ffmpeg.org/wiki/denoise
- Remotion quality guide — https://www.remotion.dev/docs/quality ; encoding — https://www.remotion.dev/docs/encoding ; color space — https://www.remotion.dev/docs/options/color-space
- Remotion social safe zones — https://www.remotion.dev/elements/overlays/social-safe-zones/
- Easing (web.dev) — https://web.dev/articles/choosing-the-right-easing ; Microsoft timing & easing — https://learn.microsoft.com/en-us/windows/uwp/design/motion/timing-and-easing
- Diskusi forum (anekdot, belum resmi): VP9 via 1440p — https://obsproject.com/forum/threads/youtube-choosing-its-own-encoders-how-to-get-the-best-quality-1080p.154105 ; teks merah blur 4:2:0 — https://forum.shotcut.org/t/red-text-renders-duller-and-more-blurred-than-imported-video/32278
