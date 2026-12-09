# Preset Gaya (semua 9:16)

Preset dipilih saat membuat proyek: `reditor nalarka baru <slug> --preset <nama>` (atau `"gaya": {"preset": "..."}` di `nalarka.json`).
Preset mengisi palet, font, tekstur, dan gaya takarir bawaan; `referensi --terapkan` dan kolom `gaya` tetap bisa menimpanya.
Jenis adegan umum (`judul`, `kata`, `angka`, `daftar`, …) ikut memakai latar preset; jenis "dunia" di bawah menggambar latarnya sendiri
dan boleh dicampur dalam satu video bila naskahnya memang berpindah suasana.

| Preset | Meniru | Jenis adegan dunia | Takarir bawaan |
|---|---|---|---|
| `malam` | Animasi motivasi flat malam hari, potongan tanah, tokoh menggali | `gali` | `kapital-kuning` |
| `arsip` | Kolase papan investigasi: peta & kertas tua, foto robek, cap, benang merah | `arsip` | `sorot-biru` |
| `editorial` | Poster bergerak hitam-putih + lingkaran merah, tipografi raksasa | `editorial`, `dinding` | tanpa |
| `ui` | Kinetik campuran: mockup HP di meja, tombol kapsul neon, dinding teks | `hp`, `pil`, `dinding` | `putih-tegas` |
| `klip` | Klip karakter 3D buatan generator video AI + kota isometrik low-poly | `klip`, `kota` | `kapital-kuning` |
| `umum` | Editorial minimalis bawaan (atau gaya hasil `referensi`) | — | tanpa |

`gaya.takarir`: `none` · `sorot-biru` (kapital putih, kata aktif dalam kotak biru) · `kapital-kuning` (kapital tebal bergaris, kata aktif/kunci kuning) · `putih-tegas` (kata aktif terang, sisanya redup). Takarir dibuat otomatis dari kata yang diucapkan (frasa 1–3 kata) **hanya di adegan dengan `"layar": ""`**, supaya teks tidak dobel; adegan yang punya teks layar tidak diberi takarir. Kata yang disorot permanen: kolom adegan `"takarirTekan": "harta batu"`.

Kolom berakhiran `Kata` (mis. `capKata`, `sfxKata`, `gelembungKata`, `temukanKata`, `benangKata`, `tagKata`) diubah `bangun` menjadi frame saat kata itu diucapkan di adegan tersebut (`capF`, `sfxF`, …). Item `pil` dan `hp.pesan` berupa teks muncul saat kata pertamanya diucapkan.

## `malam` — jenis `gali`

```json
{ "jenis": "gali", "teks": "Ego dan obsesi menggali paling cepat, sampai menabrak batu.", "layar": "",
  "kamera": [2.6, 6.5], "harta": 11,
  "tokoh": [
    { "id": "disiplin", "label": "Disiplin", "dalam": [3.6, 6.0], "aksi": "gali" },
    { "id": "ego", "label": "Ego", "dalam": [3.2, 8.2], "aksi": "gali", "sfx": "KRAK!", "sfxKata": "batu", "batu": 8.3 },
    { "id": "motivasi", "label": "Motivasi", "dalam": [1.6, 1.6], "aksi": "duduk", "gelembung": "Nanti aja *deh*", "gelembungKata": "berhenti" }
  ] }
```
- `kamera`: [awal, akhir] kedalaman (meter) bagian atas layar; 0 = langit & rumah terlihat. Kamera turun halus selama adegan.
- `tokoh[]`: `id` (karakter di `karakter`), `label` (nama di atas kepala, warna = `aura` karakter), `dalam` [awal, akhir] meter,
  `aksi` `gali|duduk|tidur|jongkok|berdiri|senang|lambai|tunjuk|bahu|pikir`, `ekspresi`, `gelembung` (`*kata*` merah), `sfx` (kata efek suara), `batu` (meter, batu besar di bawah lubang), `batuPecahKata`.
- `harta`: kedalaman deretan guci emas; `temukanKata` + `temukanTokoh` (indeks tokoh) memunculkan sinar berputar.
- `layar` di adegan `gali` tampil sebagai judul kapital bergaris (kata `*tekan*` kuning), mis. penutup "Kamu yang *mana?*".
- Karakter gaya ini: `kepalaRasio` ±0,16, `lebarBadan` ±1, `wajah: "polos"`, `garisTepi: 0`, `arsir: "cel"`, `aura: <warna>`, `aksesori: ["sekop", "lentera"]` (opsional `ikat-kepala`). Satu warna baju per tokoh agar mudah dibedakan.
- Kedalaman dilanjutkan antar adegan (akhir adegan sebelumnya = awal adegan berikutnya), transisi `potong` agar terasa satu shot panjang.

## `arsip` — jenis `arsip`

```json
{ "jenis": "arsip", "teks": "Sebuah negara kecil membuat aturan rahasia.", "layar": "",
  "gambar": ["gambar1.jpg", "gambar2.jpg", "gambar3.jpg"], "cap": "Rahasia", "capKata": "rahasia",
  "benang": true, "benangKata": "aturan", "tag": "1934", "transisi": "geser" }
```
- `gambar`: 1–5 foto pengguna (pertama = besar di tengah dengan selotip, sisanya kecil ber-pin), diberi tepi robek & warna sepia.
- `cap` (cap tinta merah menghentak), `tag` (label ketikan), `benang` (`true` = otomatis antar foto, atau daftar titik `[[x,y],…]` 0–1), `dokumen` (baris teks diketik bila tanpa foto).
- Foto paling cocok: hitam-putih/sepia, objek jelas (bangunan, uang, dokumen, tokoh sejarah yang boleh dipakai).

## `editorial` — jenis `editorial`, `dinding`

```json
{ "jenis": "editorial", "teks": "Mereka bisa meniru produkmu.", "layar": "mereka bisa meniru *produkmu*",
  "gambar": ["potongan-orang.png"], "lingkaran": "tengah", "mikro": ["cetakinds", "vol. 02", "second track"], "raksasa": "tiru" }
```
- Kata biasa kecil, kata `*tekan*` raksasa & rapat. `lingkaran` `kiri|kanan|tengah|none`, `gelap: true` (latar hitam), `raksasa` (pita teks abu raksasa yang bergeser).
- `gambar` paling bagus berupa PNG transparan (potongan orang/objek), otomatis grayscale.
- `dinding`: `"dinding": "biarkan mereka meniru"` — frasa diulang memenuhi layar, baris tengah = `layar` dengan kata kunci disorot.

## `ui` — jenis `hp`, `pil`

```json
{ "jenis": "hp", "teks": "Jam sebelas malam, ide itu muncul lagi.", "layar": "Ide itu muncul lagi",
  "hp": { "mode": "jam", "jam": "23:04", "stiker": "Aku menang!" } }
{ "jenis": "hp", "teks": "...", "hp": { "mode": "chat", "pesan": ["Udah mulai?", { "teks": "Belum", "dari": "kiri" }] } }
{ "jenis": "hp", "teks": "...", "layar": "Tulis. Mulai.", "hp": { "mode": "catatan", "judul": "Ide" } }
{ "jenis": "pil", "teks": "Mereka bisa meniru warnamu.", "layar": "", "pil": ["Meniru", "Warna", "Gaya"] }
```
UI HP generik (tanpa logo/merek). Mode `catatan` mengetik `layar` kata demi kata sesuai ucapan.

## `klip` — jenis `klip`, `kota`

```json
{ "jenis": "klip", "teks": "Tagihan datang setiap bulan.", "layar": "", "klip": "klip-tagihan.mp4", "klipMulai": 0 }
{ "jenis": "kota", "teks": "Di kota, semua orang bergerak cepat.", "layar": "Semua orang *bergerak*", "kota": { "seed": 7, "sudut": 45, "kecepatan": 1 } }
```
- Karakter 3D bergaya film animasi (rambut, kulit, pencahayaan realistis) **tidak bisa dibuat kode di HP**. Jalurnya: pengguna membuat klip di generator video AI, simpan di `referensi/` atau `raw-footage/`, lalu Nalarka merangkai, memberi takarir, transisi, dan audio. Klip dibisukan (VO yang dipakai). `bangun` memperingatkan bila klip lebih pendek dari adegan.
- `kota`: kota isometrik low-poly putih (three.js) dengan mobil & pejalan kaki berwarna. Render 3D paling berat: di server uji ±28 dtk render per 1 dtk video; di HP jauh lebih lama (`REDITOR_CONCURRENCY=1`, ukur 60 frame dulu, pakai adegan `kota` secukupnya).

Frame hitam di adegan yang sengaja gelap (`pil`, `klip`, `editorial` dengan `gelap`, preset `ui`/`klip`) tidak dianggap cacat oleh QC, hanya dicatat.
