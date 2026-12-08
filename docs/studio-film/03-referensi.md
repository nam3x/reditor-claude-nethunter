# Referensi: Pinterest, YouTube, dan lainnya

## Cara kerja

1. `reditor-studio baru <slug>` menulis `studio/projects/<slug>/referensi.txt` berisi link bawaan dari `kantor/studio_film.json` (`referensi_bawaan`, sekarang `https://pin.it/3ZHg51MJX`). Link lain bisa ditambahkan satu per baris. Baris yang diawali `#` diabaikan.
2. Tahap ⚙️ `unduh-referensi` memilih pengunduh per link:
   - **yt-dlp** untuk YouTube/Shorts, TikTok, Instagram, X/Twitter, Facebook, dan Vimeo. Video diambil maksimal 720p.
   - **gallery-dl** untuk Pinterest (pin, pin.it, board), ArtStation, Behance, DeviantArt, dan situs galeri lain.
   - Semua hasil masuk ke `studio/projects/<slug>/referensi-unduh/`. Link yang gagal dicatat, link lainnya tetap jalan.
3. Tahap ⚙️ `referensi` membedah setiap video dengan rea-video, lalu menulis `referensi/<nama>/VIDEO.md`.
4. Di tahap 🤖 `storyboard`, Sutradara dan Art Director melihat gambar dan membaca hasil bedah video itu.

## Butuh login atau terkena cek bot

Ekspor `cookies.txt` dari browser yang sudah login, lalu isi baris ini di `~/.config/reditor/studio.env`:

```
REFERENSI_COOKIES=/root/.config/reditor/cookies.txt
```

Cookies ini dipakai yt-dlp dan gallery-dl. File cookies berisi sesi login, jadi simpan di luar repo.

## Yang boleh diambil dari referensi

| Boleh ditiru (teknik) | Tidak disalin |
|---|---|
| Palet dan suasana warna | Gambar, frame, atau potongan video aslinya |
| Komposisi, sudut kamera, ritme potongan | Logo, merek, teks atau watermark |
| Tekstur, cara shading, ketebalan garis | Karakter, maskot, atau tokoh yang sudah ada |
| Cara gerak, easing, transisi | Adegan yang ditiru persis |

**Karakter selalu orisinal.** Dari referensi hanya gaya gambarnya yang dipelajari: proporsi umum, ketebalan garis, cara shading, dan suasana warna. Siluet, bentuk wajah, rambut, pakaian, aksesori, kombinasi warna khas, dan nama dirancang baru. Hasilnya tidak boleh bisa dikenali sebagai karakter referensi. Karakter tetap channel disimpan di `art/karakter/` dan dipakai ulang di semua film.

Isi `referensi-unduh/` hanya untuk acuan kerja: tidak dipublikasikan dan tidak di-commit.
