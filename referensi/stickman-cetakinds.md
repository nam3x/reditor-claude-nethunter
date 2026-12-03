# Stickman Cetakinds 3D: gaya baku (dikunci 2026-12-03 dari k3-10)

Sumber kebenaran visual: `editor/gaya/engine/kartun-3d/src/cetakinds.js` (helper tokoh/lokasi/efek) +
`stick3d.js` (badan stickman). Contoh lengkap = `editor/gaya/engine/kartun-3d/src/shots.js` (adegan k3-10).
Proyek baru: `reditor gaya proyek <slug> kartun-3d`, lalu tulis adegan di `src/shots.js` memakai helper ini.
**Jangan mengubah tampilan tokoh per proyek.** Perubahan gaya hanya lewat `cetakinds.js`, atas permintaan pengguna.

## Tokoh
- `makeStick` dari `stick3d.js`: kepala bulat, garis tinta `#221c22`, wajah ekspresif (kaget, senyum, pusing), pakai `POSE`.
- Pekerja/tokoh utama: `worker({ helmet, shirt, hatColor })` (rompi oranye, garis reflektif, helm kuning). Tokoh lain tetap
  `makeStick` dengan palet di bawah, jangan model manusia realistis (`human.js` hanya untuk adegan zirah lama).

## Palet (`PALET` di cetakinds.js)
| Peran | Warna |
|---|---|
| Kuning utama / helm | `#FFD23A` / `#F2C230` |
| Bahaya / salah | `#FF4A3A` |
| Aman / benar | `#3DDC84` |
| Aksen | `#F08A24` |
| Tinta / teks | `#111111` |

Font teks layar: Inter 800/600 (digambar Remotion, bukan di adegan 3D).

## Lokasi & cahaya
- `site(scene, { dark, crane })`: langit gradien biru siang, tanah pasir, bayangan lembut; `dark` untuk momen tegang.
- Bloom tipis (≈0,35), DOF hanya di close-up, kamera `cam/place` bergerak pelan dan sinematik.

## Bahasa gerak
1. Tunjukkan kesalahan → momen celaka dengan **slow-mo** (≈0,6×) → kilat putih singkat → **"ulang" versi aman**.
2. Tanda versi aman: `ring(scene, 0x3ddc84)` cincin hijau; versi salah: merah `#FF4A3A`.
3. Kartun, **tanpa darah/luka**: celaka = `bolt` (kilat), `dizzy` (bintang pusing), `dust` (debu), wajah kaget.
4. Data/angka: pin/ikon yang berubah warna (contoh `shotData`), bukan grafik rumit.
5. CTA: tokoh berAPD lengkap melambai; logo hanya di kartu CTA (Remotion), tanpa watermark.

## Komposisi 9:16
- Teks (kartu teks layar/takarir) di sepertiga atas; subjek 3D dibingkai tengah-bawah (y layar ≈ 700–1500 px).
- Satu shot 2,5–7 dtk; perubahan visual rata-rata ≤ 2,5 dtk (QC ritme).

## Sinkron VO
Waktu adegan = detik VO. Bila animasi dibuat sebelum VO (seperti k3-10), isi `PETA_WAKTU = { vo: [...], asli: [...] }`
di `shots.js` (titik awal tiap kalimat VO → detik adegan asli); `main.js` memetakan waktunya secara linear per potongan.

## Biaya render (HP 8 inti, tanpa GPU)
≈14,5 dtk/frame/worker × 4 worker pada 1080×1920 (k3-10: 40 dtk = 1200 frame ≈ 74 menit). Angka ini diperbarui
otomatis tiap produksi di `.reditor-work/gaya-bench.json`, jadi `reditor gaya rekomendasi` memberi perkiraan yang nyata.
