# Meniru Gaya Referensi & Membuat Karakter Sesuai Referensi

Tujuan: penonton yang melihat video referensi dan hasil kita merasa "satu keluarga gaya" (warna, garis, tipografi, tempo, cara karakter digambar), tetapi adegan, urutan, dan penempatan teksnya orisinal.

## A. Gaya dari video/gambar referensi

1. `reditor nalarka referensi <slug> "referensi/Referensi Motion Graphic.mp4" [gambar lain ...] --terapkan`
2. Buka `studio/projects/<slug>/referensi-sheet.jpg` (lihat dengan Read) dan `gaya-referensi.json`.
3. Cocokkan angka otomatis dengan mata sendiri, lalu isi `pengamatan` dan koreksi `gaya` di `nalarka.json`.

| Yang diukur otomatis | Masuk ke `gaya` | Yang WAJIB dicek mata |
|---|---|---|
| Palet k-means → latar, panel, tinta, aksen, aksen2 | `latar`, `latar2`, `tinta`, `aksen`, `aksen2` | Apakah aksen yang dipilih memang warna sorotan (bukan warna foto/latar sesaat) |
| Latar yang bergantian antar shot (mis. navy ↔ krem) | `latarAlt` | Pola pergantiannya; bila tidak berganti, kosongkan |
| Rata-rata panjang shot, energi gerak | `tempo` (`cepat` < 1,3 dtk, `sedang` < 2,8, `tenang`) | Ritme terasa sesuai? |
| Garis gelap yang memisahkan dua warna (outline) | `garis`, `bayanganKeras`, `bayangan` | Tebal garis; bayangan offset tegas (flat/neo-brutal) atau lembut |
| Derau frekuensi tinggi | `tekstur` | Grain / kertas / titik halftone / scanline |
| — | `font`, `fontIsi`, `bobot`, `kapital`, `sudut`, `ornamen` | Tipografi: geometris tebal (Poppins), grotesk rapat (Inter Tight), netral (Inter), piksel (Pixelify Sans), mono (JetBrains Mono), serif (Lora). Sudut panel bulat/tajam. Ornamen bentuk/grid/titik/none |

Prinsip meniru: ambil **sistem**-nya (palet & peran warna, perbandingan ukuran judul:isi, ketebalan garis, jenis sudut, cara teks masuk, jenis transisi, kecepatan) dan terapkan pada isi baru. Dilarang: menyalin adegan satu per satu, komposisi yang sama persis, teks di posisi yang sama, atau urutan animasi frame demi frame.

Isi `pengamatan` (dipakai sebagai catatan desain di proyek):
```json
"pengamatan": {
  "tipografi": "sans geometris sangat tebal, judul 2 baris, kata kunci di blok oranye",
  "komposisi": "teks kiri, objek/karakter kanan, banyak ruang kosong",
  "transisi": "potong keras di ketukan + geser cepat",
  "karakter": "chibi kepala besar, garis hitam tebal, mata titik, tanpa hidung",
  "ciri_khas": "latar navy dan krem bergantian tiap shot"
}
```

## B. Karakter sesuai referensi

1. Siapkan gambar karakter (sebaiknya badan penuh, latar polos). Bisa juga dari frame video: `--detik 3.2`. Potong bila ada beberapa tokoh: `--kotak x,y,w,h` (piksel).
2. `reditor nalarka karakter <slug> referensi/karakter-ana.png --id ana --nama Ana`
3. Lihat gambar referensinya (Read), lalu koreksi field di `nalarka.json` → `karakter.ana`:

| Field | Diukur / ditebak | Pilihan |
|---|---|---|
| `kepalaRasio` | diukur (leher = lebar siluet tersempit di bawah kepala) | 0,14 realistis · 0,22 semi · 0,3 kartun · 0,4 chibi |
| `lebarBadan` | diukur | 0,7 ramping … 1,4 gemuk |
| `kulit`, `rambutWarna`, `bajuWarna`, `celanaWarna`, `sepatuWarna` | diukur (warna dominan per bagian, garis hitam diabaikan) | hex |
| `garisTepi`, `warnaGaris`, `arsir` | diukur dari piksel gelap di tepi siluet | garis 0–8; arsir `flat` / `cel` / `lembut` |
| `rambut` | ditebak (sisi kepala berwarna rambut → panjang) | `pendek` `panjang` `kuncir` `keriting` `botak` `jilbab` `peci` `spike` `poni` `cepol` |
| `mata` | ditebak (sklera putih → besar; noda kecil → titik) | `titik` `oval` `besar` `garis` `kacamata` |
| `bentukKepala` | bawaan bulat | `bulat` `oval` `kotak` |
| `baju`, `bajuAksen`, `rok` | bawaan kaos | `kaos` `kemeja` `jaket` `dress` `hoodie` `seragam` |
| `alis`, `pipi`, `mataWarna` | bawaan | — |
| `aksesori` | kosong | `tas` `topi` `dasi` `jam` `lanyard` `sekop` `lentera` `ikat-kepala` |
| `wajah`, `aura` | bawaan lengkap | `wajah: "polos"` (figur kecil tanpa alis/mulut detail, gaya `malam`); `aura`: warna cahaya di sekitar tokoh & lentera |

4. Tambahkan nama field yang sudah dikoreksi ke `"_kunci": ["rambut", "mata"]` agar tidak tertimpa bila perintah `karakter` dijalankan ulang.
5. `reditor nalarka karakter-cek <slug>` → `out/<slug>-karakter.jpg` menampilkan referensi + 6 pose/ekspresi. Bandingkan: siluet & proporsi, warna, rambut, mata, garis. Ulangi sampai mirip; sebutkan ke user ciri yang belum bisa ditiru rig (mis. motif baju rumit).

Rig karakter (`studio/src/nalarka/Karakter.tsx`): SVG vektor 2D, bersendi bahu-siku dan pinggul-lutut, 14 pose (termasuk gali, duduk, jongkok, rebah), transisi pose berpegas, napas, angguk, kedip, ekspresi (alis, mata, mulut), gerak mulut dari amplitudo VO (`bicara: true`), lompat kecil saat `senang`, siklus `jalan`, bayangan tanah, hadap kiri/kanan.

### Batas meniru karakter
- Karakter milik user sendiri (maskot brand, tokoh channel, ilustrasi yang ia buat/beli lisensinya): tiru setia semua cirinya.
- Karakter milik pihak lain yang terkenal (tokoh kartun, gim, film, maskot merek lain): ambil **gaya gambarnya** saja (proporsi, garis, gaya mata, palet), dengan tokoh orisinal (nama, rambut, pakaian, warna khas berbeda). Jangan membuat ulang tokoh itu, dan katakan ke user dalam satu kalimat bila hal ini terjadi.
- Orang nyata: jangan membuat karikatur yang bisa dikenali sebagai orang tertentu tanpa persetujuan orang itu; buat tokoh generik dengan gaya yang sama.

### Karakter 3D seperti film animasi
Rig ini 2D. Karakter 3D realistis (rambut, kulit, pencahayaan sinematik) tidak bisa digambar kode di HP; untuk gaya itu pakai preset `klip`: user membuat klip di generator video AI dengan deskripsi tokoh yang konsisten, lalu Nalarka merangkainya. Jangan menjanjikan karakter 3D buatan kode.
