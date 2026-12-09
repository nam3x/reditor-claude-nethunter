# Render dan Verifikasi (reditor)

Baca file ini sebelum membangun dan me-render. `reditor nalarka` sudah menjalankan langkah-langkah di bawah; perintah manual di sini dipakai untuk memahami, memeriksa, atau memperbaiki bila perkakas gagal. Jangan menjalankan perintah yang bergantung pada tool yang belum dicek ada.

## Daftar isi
1. Cek lingkungan
2. Pipeline render
3. Mengukur dan menganalisis voiceover
4. Menganalisis video referensi
5. Menyusun frame secara deterministik
6. Mixing audio dan ekspor
7. Verifikasi file hasil ekspor
8. Musik latar buatan sendiri
9. Jebakan umum

## 1. Cek lingkungan

```bash
reditor doctor                         # ffmpeg, node, Chromium, font, studio/node_modules
ffmpeg -version | head -1; ffprobe -version | head -1
python3 -c "import PIL, numpy; print('PIL+numpy ok')"
node -v
which espeak-ng pico2wave              # TTS offline (biasanya tidak ada)
```

Font Nalarka diambil dari `editor/gaya/fonts` dan `editor/gaya/engine/kartun-cerah/fonts` (Poppins, Inter, Inter Tight, Pixelify Sans, JetBrains Mono, Lora) dan disalin otomatis ke `studio/public/nalarka/<slug>/fonts/`. Jangan diam-diam jatuh ke font sistem yang jelek: bila font gaya referensi tidak tersedia, pilih yang paling mirip dari daftar itu dan sebutkan.

## 2. Pipeline render

Prinsipnya: setiap frame digambar deterministik dari nomor frame (Remotion, composition `NalarkaExplainer`), sehingga jumlah frame pasti = durasi total × 30 dan animasi mudah disinkronkan.

`reditor nalarka render <slug>`:
1. `bangun`: hitung durasi dari VO, waktu adegan & kata, amplop mulut karakter → `studio/src/nalarka/aktif.json`.
2. `npx remotion render src/index.ts NalarkaExplainer … --muted --crf=18` → video bisu.
3. VO digeser mulai detik ke-1 (`adelay=1000`), di-pad sampai akhir; musik user / sintetis; SFX whoosh di tiap transisi dan pop di tiap item daftar (gain rendah).
4. `editor/mix_audio.py` (standar proyek `references/audio-mix.md` skill reditor-nethunter): VO jernih, musik carving + ducking, −14 LUFS / −1 dBTP. Standar proyek ini menggantikan rantai `amix` sederhana.
5. Mux: video disalin apa adanya; bila metadata meleset, encode ulang `-r 30 -frames:v $FRAMES`.
6. Verifikasi (bagian 7) → `out/<slug>-qc.json`. Exit code ≠ 0 bila gagal.

Di HP: render di latar dan pantau log; RAM kecil `REDITOR_CONCURRENCY=1`; Chromium gagal → `export REDITOR_BROWSER=/usr/bin/chromium`.

## 3. Mengukur dan menganalisis voiceover

```bash
ffprobe -v error -show_entries format=duration -of csv=p=0 "VO/Suara Voiceover.mp3"
ffmpeg -i "VO/Suara Voiceover.mp3" -af silencedetect=noise=-35dB:d=0.25 -f null - 2>&1 | grep silence_
```

Timing per kata: bila faster-whisper ada, `reditor transcribe "VO/Suara Voiceover.mp3"` lalu salin `transcript.json` ke `studio/projects/<slug>/`; `bangun` menyelaraskannya dengan naskah. Tanpa itu, waktu dibagi menurut segmen bicara dan suku kata. Katakan kepada user bahwa timing per kata adalah perkiraan.

## 4. Menganalisis video referensi

`reditor nalarka referensi` mengekstrak frame (2 fps), menghitung palet (k-means), peran warna, latar bergantian, potongan adegan (`select='gt(scene,0.32)'`), energi gerak, kepadatan garis tepi, dan derau tekstur. Manual:

```bash
ffprobe -v error -show_entries stream=width,height,r_frame_rate,duration -of default=nw=1 "referensi/Referensi Motion Graphic.mp4"
mkdir -p ref && ffmpeg -i "referensi/Referensi Motion Graphic.mp4" -vf "fps=2,scale=480:-1" ref/%03d.png
```

Lihat lembar kontaknya. Ambil prinsipnya, bukan salinannya. Output tetap 9:16 walau referensinya landscape, kecuali user meminta 16:9.

## 5. Menyusun frame secara deterministik

- Semua animasi dihitung dari frame (tanpa state tersembunyi; acak memakai seed tetap).
- Easing profesional (`gerak.ts`): ease-out, ease-in-out, pegas dengan overshoot per tempo.
- Timeline = data (`aktif.json`), mudah disetel ulang lewat `nalarka.json` lalu `bangun`.
- Frame terakhir tetap berisi visual penutup yang jelas.

## 6. Mixing audio dan ekspor

```bash
VO_DUR=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "VO/Suara Voiceover.mp3")
DUR=$(awk -v v="$VO_DUR" 'BEGIN{t=v+2.5; d=int(t); if (d<t) d++; print d}')
FRAMES=$((DUR*30))
echo "voiceover=$VO_DUR  total=$DUR detik  frame=$FRAMES"
[ "$DUR" -gt 60 ] && echo "MELEBIHI 60 DETIK: berhenti dan tanya user"
```

Contoh mux manual (bila perlu mengulang tanpa render ulang):

```bash
ffmpeg -y -i studio/out/nalarka_<slug>_bisu.mp4 -i .reditor-work/nalarka/<slug>_mix.wav \
  -map 0:v:0 -map 1:a:0 -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -r 30 -frames:v $FRAMES \
  -c:a aac -b:a 192k -ar 48000 -t $DUR -movflags +faststart out/<slug>.mp4
```

Catatan: `amix` di ffmpeg 6.x menormalkan volume per jumlah input (`normalize=0` baru ada di 7.0); `mix_audio.py` sudah menangani ini. Tanpa voiceover (draf): hanya musik, label draf.

## 7. Verifikasi file hasil ekspor

`reditor nalarka cek <slug>` mengukur file MP4 (bukan angka di skrip):

```bash
ffprobe -v error -show_entries format=duration:stream=codec_type,codec_name,width,height,r_frame_rate,avg_frame_rate,duration,nb_frames -of default=nw=1 out/<slug>.mp4
ffprobe -v error -count_frames -select_streams v:0 -show_entries stream=nb_read_frames -of csv=p=0 out/<slug>.mp4
ffmpeg -i out/<slug>.mp4 -vf blackdetect=d=0.1:pix_th=0.05 -an -f null - 2>&1 | grep black_
ffmpeg -i out/<slug>.mp4 -vf freezedetect=n=-60dB:d=1.5 -an -f null - 2>&1 | grep freeze_
ffmpeg -i out/<slug>.mp4 -af silencedetect=noise=-50dB:d=0.5 -vn -f null - 2>&1 | grep silence_
ffmpeg -i out/<slug>.mp4 -af volumedetect -vn -f null - 2>&1 | grep -E "mean_volume|max_volume"
```

Target: container = `$DUR` detik (selisih < 1 frame), `$FRAMES` frame, 30/1 fps (r dan avg), H.264 + AAC, resolusi sesuai rencana, tanpa frame hitam, `max_volume` < 0 dB. Durasi stream AAC bisa berbeda beberapa milidetik karena padding encoder; buktinya adalah durasi container dan jumlah frame video. Laporkan angka sebenarnya. Kalau meleset, perbaiki dan ekspor ulang, jangan dibulatkan di laporan.

Cek visual: ekstrak frame di titik kunci (awal, tiap pergantian adegan ±0,2 dtk untuk melihat transisi, akhir) dan lihat sendiri.

```bash
mkdir -p check && ffmpeg -i out/<slug>.mp4 -vf "fps=1/2,scale=640:-1" check/%02d.png
ffmpeg -ss $(awk -v d="$DUR" 'BEGIN{print d-0.1}') -i out/<slug>.mp4 -frames:v 1 check/last.png
```

## 8. Musik latar buatan sendiri

Hanya kalau user tidak menyediakan musik: `"musik": "sintetis"` (atau `reditor nalarka musik <slug>` untuk mendengar dulu). Isinya pad akor C–G–Am–F + bass + denyut lembut 100 BPM, WAV 48 kHz. Katakan terus terang bahwa ini musik sintetis sederhana, bukan komposisi profesional, dan sarankan musik bebas royalti bila ingin hasil lebih kaya.

## 9. Jebakan umum

- **VFR**: dipaksa CFR; cek `r_frame_rate` dan `avg_frame_rate` sama-sama 30/1.
- **Durasi kurang/lebih satu frame**: `totalFrames` di `aktif.json` harus = DUR × 30; jangan mengubah `aktif.json` dengan tangan, ubah `nalarka.json` lalu `bangun`.
- **Audio lebih panjang dari video**: `apad=whole_dur` + `-t $DUR` (sudah di perkakas).
- **Teks terpotong di tepi**: layar pendek (≤ 8 kata per adegan), cek `still`.
- **Adegan terlalu singkat** (< 20 frame): `bangun` memberi peringatan; gabungkan adegan.
- **File sangat besar**: naikkan CRF (20–22), jangan menurunkan resolusi.
