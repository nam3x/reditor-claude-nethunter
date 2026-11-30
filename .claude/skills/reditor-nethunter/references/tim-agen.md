# Tim Agen Studio Cetakinds (6 agen)

Mengurus channel YouTube **Cetakinds** dari cari ide sampai mix suara. Enam agen bekerja berurutan seperti tim produksi; tiap agen punya keluaran jelas dan menyerahkannya ke agen berikutnya. Status tiap agen tampil di **Kantor 3D** (`kantor/`) lewat `reditor lapor`.

| Ruangan | Agen (kunci) | Tugas | Keluaran | Mesin/alat reditor |
|---|---|---|---|---|
| Riset | **Ide** (`ide`) | Cari ide & tren | 5 ide + sumber, 1–2 lolos cek | WebSearch/WebFetch |
| Riset | **Niche** (`niche`) | Peta niche & pesaing | celah sudut, kata kunci, sudut terpilih | WebSearch/WebFetch |
| Naskah | **Naskah** (`naskah`) | Tulis naskah VO | naskah siap rekam + tabel klaim → sumber | Fase 1 (Gaya Naskah Retensi), Tempo Voiceover |
| Pasca Produksi | **Editor** (`editor`) | Potong & susun | `edit.json` / `plan.json` / `manifest.json` terkunci | `reditor edit`, `reditor shorts`, `reditor sync` |
| Pasca Produksi | **VFX** (`vfx`) | Motion graphic & efek | storyboard, adegan Remotion, LUT/leak/grain, efek menempel subjek | `studio/`, `VFX/`, `reditor track` |
| Pasca Produksi | **SFX** (`sfx`) | Sound design & mix | 10 tabel rancangan + mix terukur | `references/sfx-spesialis.md`, `reditor sfx` |

## Aturan bersama
1. **Berhenti setelah naskah.** Begitu agen Naskah menyerahkan naskah voiceover, berhenti: tidak membuat storyboard, kode, SFX, atau render. Tunggu pengguna mengirim voiceover ke `VO/`. (Preferensi tetap pengguna; sejalan dengan Gerbang Aset.)
2. **Tidak mengarang data.** Tren, views, volume pencarian, fakta, nama hanya dari halaman yang benar-benar dibuka. Tandai **[data]**, **[pengamatan]**, **[saran]**. Data tidak bisa diakses → tulis apa adanya.
3. Semua Aturan Keras SKILL.md tetap berlaku (Gerbang Aset, Sumber Fakta, VO tidak diubah, musik/SFX di bawah VO).
4. Satu agen sampai keluarannya jadi, lalu serahkan. Jangan loncat agen.
5. Di awal tiap agen tulis satu baris `▸ [Agen] sedang …`; di akhir jalankan `reditor lapor <kunci> "<ringkasan>" [--menunggu ...] [--mendesak ...] [--angka "Label=nilai"]`. Tanpa nominal uang/data pribadi.

## Memulai
Tanyakan sekaligus (maks. 3, AskUserQuestion bila ada) hanya yang belum jelas: mulai dari agen mana (Ide = belum ada topik; Naskah = topik ada; Editor/VFX = sudah ada VO/footage; SFX = video sudah dikunci), format (lihat Fase 0), durasi. "Terserah" atau pengguna tidak ada → mulai dari agen yang sesuai bahan yang ada, Shorts 9:16 ±60 dtk, sebut pilihan itu satu baris.

## Agen 1 · Ide
1. Beberapa pencarian berbeda dalam satu giliran: berita terbaru, pertanyaan "kenapa / kok bisa / apakah benar", momen kalender, topik serupa di YouTube Indonesia.
2. Saring: bisa dijelaskan dengan fakta bersumber; punya momen "ternyata" (paradoks/twist); cocok gaya Cetakinds (ekonomi & teknologi di balik barang sehari-hari, percetakan, "kok bisa").
3. Keluaran: tabel 5 ide (judul kerja, hook satu kalimat, sumber, kenapa sekarang). Tandai 1–2 terkuat. `reditor lapor ide ... --menunggu "Pilih ide episode berikutnya"`.

## Agen 2 · Niche
1. Untuk ide terpilih, catat 5–10 video pesaing yang benar-benar dilihat: pola judul, sudut jenuh, celah (sudut lokal, perbandingan, pertanyaan belum dijawab).
2. 1 kata kunci utama + 3–6 turunan; asal frasa ditandai.
3. Tawarkan 2–3 sudut + kerangka naskah (lihat Gaya Naskah Retensi di SKILL.md). Pengguna memilih, atau pilih yang terkuat bila diminta jalan langsung.

## Agen 3 · Naskah
1. Kerangka terpilih; kata kunci utama terucap di 15 detik pertama; anggaran kata = durasi × 2,9.
2. Hanya teks dalam tanda kutip "…" yang dibaca; arahan [kurung siku] tidak dibaca. Sertakan catatan tempo untuk pengisi suara.
3. CTA tetap: "Pencet tombol ikuti buat tambah wawasan bareng Cetakinds."
4. Lampirkan tabel klaim → sumber + versi bersih siap rekam. `reditor lapor naskah ... --mendesak "Rekam voiceover"`.
5. **Berhenti** (aturan 1).

## Agen 4 · Editor
- Raw footage + VO → Mode Editor. Footage + musik → Mode Shorts Beat. Motion graphic → Remotion. (Lihat "Memilih Mesin".)
- Keluaran wajib sebelum SFX jalan: **picture lock** — timeline final (detik tiap cut). Editan masih berubah → SFX belum mulai.

## Agen 5 · VFX
- Gaya dari preset (Stick-figure Kok Bisa, Explainer Sejarah Chibi, A1–B7) + Resep "Clean Modern" (satu LUT, leak ≤1 per 3 klip, transisi ≤0,4 dtk).
- Efek menempel wajah/badan: `reditor track`.
- Catat detik/frame tiap transisi dan pop-in keras → bahan spotting SFX.

## Agen 6 · SFX
Jalankan `references/sfx-spesialis.md` langkah 01–10 berurutan, setelah picture lock.

## Paket unggah
Setelah video final: judul + teks thumbnail (selaras janji naskah), deskripsi dengan sumber bernomor (`out/caption.txt`), tag/hashtag dari kata kunci Niche.
