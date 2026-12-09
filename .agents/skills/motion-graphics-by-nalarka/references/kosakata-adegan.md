# Kosakata `nalarka.json`

File proyek: `studio/projects/<slug>/nalarka.json`. Setelah diubah, jalankan `reditor nalarka bangun <slug>` (atau langsung `still`/`render`, yang memanggil `bangun`). Jangan menyunting `studio/src/nalarka/aktif.json` dengan tangan.

## Tingkat proyek

| Kolom | Isi |
|---|---|
| `orientasi` | bawaan `9:16` (1080×1920); `16:9` (1920×1080) hanya bila diminta |
| `vo` | path VO (`VO/Suara Voiceover.mp3`); kosong = satu-satunya file di `VO/` |
| `musik` | path musik, `"sintetis"`, atau `null` (tanpa musik) |
| `target_durasi` | detik, opsional (≤ 60 dan muat dengan VO) |
| `sfx_transisi` | `true`: whoosh pelan di tiap transisi + pop di tiap item daftar/diagram |
| `gaya` | `preset` + palet/font/takarir (lihat `preset-gaya.md` dan `referensi-dan-karakter.md`) |
| `karakter` | `{ "<id>": spec }` dari `reditor nalarka karakter` |
| `adegan` | daftar adegan (di bawah) |

## Adegan

```json
{
  "jenis": "diagram",
  "teks": "Mesin offset mencetak tinta lewat pelat logam. Tinta berpindah ke karet blanket, lalu ke kertas.",
  "layar": "Jalur *tinta* di mesin offset",
  "simpul": ["Pelat logam", "Karet blanket", "Kertas"],
  "karakter": [{ "id": "ana", "pose": "pikir", "poseAkhir": "tunjuk", "ekspresi": "serius", "posisi": "kanan", "bicara": true }],
  "transisi": "mask",
  "sumber": "nama sumber fakta"
}
```

- `teks`: kalimat naskah yang diucapkan selama adegan ini, persis seperti VO, berurutan. Gabungan semua `teks` = naskah utuh. Adegan tanpa `teks` (pembuka/penutup) mengisi celah sebelum/sesudah suara.
- `layar`: teks di layar (≤ 8 kata, bukan transkrip). Kata yang juga diucapkan muncul tepat saat diucapkan; `*kata*` = kata kunci disorot. Semua kata tampil paling lambat 30 % durasi sebelum adegan berganti agar terbaca. Awali `layar` dengan kata yang diucapkan di awal adegan, supaya layar tidak kosong menunggu suara (`bangun` memberi peringatan bila kata pertama baru tampil > 1 dtk setelah adegan mulai).
- `label` (chip kecil), `sub` (teks pendukung), `latar` (hex, menimpa latar adegan), `sumber` (kredit fakta di pojok).

| `jenis` | Kolom tambahan | Kapan |
|---|---|---|
| `judul` | `label`, `sub` | Hook/pembuka (adegan pertama tampil sejak detik 0) |
| `kata` | `label`, `sub` | Pernyataan pendek; tanpa karakter otomatis ada kata raksasa outline di belakang |
| `angka` | `angka` ("1,5" / "250"), `satuan` | Data/angka (hitung naik + cincin) |
| `daftar` | `daftar: ["..", ".."]` | 2–4 poin, centang muncul saat kata pertama poin diucapkan |
| `diagram` | `simpul: ["..", ".."]` | Proses/alur (panah tergambar) |
| `banding` | `banding: {kiri, kanan, kiriSub, kananSub}` | Perbandingan dua hal |
| `karakter` | `karakter` (wajib) | Karakter bicara dengan balon ucapan |
| `gambar` | `gambar: ["gambar1", ".."]` | Gambar user (dari `referensi/` atau folder proyek) |
| `kutipan` | `sub` | Kutipan/pernyataan kuat |
| `penutup` | `sub` | Ringkasan/CTA (tanpa logo kecuali kartu CTA) |

Jenis dunia `gali`, `arsip`, `editorial`, `dinding`, `hp`, `pil`, `klip`, `kota` (latar & kolom sendiri): lihat `preset-gaya.md`. Kolom berakhiran `Kata` diubah menjadi frame ucapan kata itu.

`transisi` (masuk ke adegan ini): `potong`, `wipe`, `whip`, `skala`, `bentuk`, `mask`, `geser`. Variasikan; jangan sama dua kali berturut-turut.

## Karakter di adegan

| Kolom | Pilihan |
|---|---|
| `id` | id di `karakter` (`_bawaan` = karakter bawaan) |
| `pose` / `poseAkhir` | `berdiri` `tunjuk` `lambai` `pikir` `jalan` `bahu` `tepuk` `senang` `presentasi` `silang` `gali` `duduk` `jongkok` `rebah` |
| `gantiKata` | kata yang memicu pergantian ke `poseAkhir` (default: tengah adegan) |
| `ekspresi` | `netral` `senang` `kaget` `bingung` `sedih` `serius` `yakin` |
| `posisi` | `kiri` `kanan` `tengah` (teks otomatis menghindar) |
| `bicara` | `true` = mulut bergerak mengikuti amplitudo VO |
| `skala`, `hadap` | ukuran relatif (1 = normal), `1` / `-1` |

Pakai karakter bila menambah makna (bereaksi, menunjuk, bertanya), bukan di setiap adegan. Satu karakter utama per video biasanya cukup.
