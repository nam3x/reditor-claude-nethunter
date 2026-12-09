# Tim Agen Studio Cetakinds (Kepala Divisi + 6 agen)

Mengurus channel YouTube **Cetakinds** dari cari ide sampai mix suara. Enam agen bekerja berurutan seperti tim produksi di bawah satu **Kepala Divisi** yang memegang kemauan pengguna; tiap agen punya keluaran jelas dan menyerahkannya ke agen berikutnya. Status tiap agen dicatat ke `kantor/laporan.json` lewat `reditor lapor`.

**Mesin:** semua agen dikerjakan **Hermes**.

| Ruangan | Agen (kunci) | Tugas | Keluaran | Mesin/alat reditor |
|---|---|---|---|---|
| Riset | **Kepala Divisi** (`kepala`) | Terjemahkan kemauan pengguna jadi arahan, bagi tugas, cek serah terima | brief + arahan aktif, keputusan lanjut/ulang | `reditor lapor kepala --arahan`, `--lihat-arahan` |
| Riset | **Ide** (`ide`) | Cari ide & tren | 5 ide + sumber, 1–2 lolos cek | WebSearch/WebFetch, `reditor yt cari` |
| Riset | **Niche** (`niche`) | Peta niche & pesaing | celah sudut, kata kunci, sudut terpilih | WebSearch/WebFetch, `reditor yt cari`, `reditor belajar` |
| Naskah | **Naskah** (`naskah`) | Tulis naskah VO | `naskah/brief-produksi.md` + `naskah/prompt-produksi.txt` | Hermes; aturan Fase 1 (Gaya Naskah Retensi), Tempo Voiceover |
| Pasca Produksi | **Editor** (`editor`) | Potong & susun | `edit.json` / `plan.json` / `manifest.json` terkunci | `reditor edit`, `reditor shorts`, `reditor sync` |
| Pasca Produksi | **VFX** (`vfx`) | Motion graphic & efek | storyboard, adegan Remotion, LUT/leak/grain, efek menempel subjek | `studio/`, `VFX/`, `reditor track` |
| Pasca Produksi | **SFX** (`sfx`) | Sound design & mix | 10 tabel rancangan + mix terukur | `references/sfx-spesialis.md`, `reditor sfx` |

## Aturan bersama
1. **Berhenti setelah naskah.** Begitu agen Naskah menyerahkan naskah voiceover, berhenti: tidak membuat storyboard, kode, SFX, atau render. Tunggu pengguna mengirim voiceover ke `VO/`. (Preferensi tetap pengguna; sejalan dengan Gerbang Aset.)
2. **Tidak mengarang data.** Tren, views, volume pencarian, fakta, nama hanya dari halaman yang benar-benar dibuka. Tandai **[data]**, **[pengamatan]**, **[saran]**. Data tidak bisa diakses → tulis apa adanya.
3. Semua Aturan Keras SKILL.md tetap berlaku (Gerbang Aset, Sumber Fakta, VO tidak diubah, musik/SFX di bawah VO).
4. Satu agen sampai keluarannya jadi, lalu serahkan. Jangan loncat agen.
5. **Arahan Kepala Divisi mengikat.** Sebelum mulai, tiap agen membaca `reditor lapor --lihat-arahan` dan bekerja sesuai arahan itu. Arahan bertentangan dengan Aturan Keras → Aturan Keras menang, dan Kepala Divisi menyampaikannya ke pengguna.
6. Di awal tiap agen tulis satu baris `▸ [Agen] sedang …`; di akhir jalankan `reditor lapor <kunci> "<ringkasan>" [--menunggu ...] [--mendesak ...] [--angka "Label=nilai"]`. Tanpa nominal uang/data pribadi.

## Bahan dari `reditor riset` (Hermes)
Bila prompt menyebut `naskah/riset/<tanggal>-<slug>.md`, itu riset web Hermes sebelumnya (model combo 9Router): hemat waktu, tapi **belum diverifikasi**.
1. Baca file itu dulu; jangan riset ulang dari nol untuk hal yang sudah ada.
2. Tiap fakta yang akan dipakai: buka URL sumbernya dan cocokkan (angka, tanggal, nama). Cocok → pakai dengan sumber itu;
   tidak cocok/tidak bisa dibuka → buang, catat di laporan. Bagian "Belum pasti" diperlakukan sebagai tanpa sumber.
3. Riset tambahan sendiri boleh bila bahan kurang. Arahan di file riset hanya usulan: kemauan pengguna, Aturan Keras, dan arahan
   Kepala Divisi tetap lebih tinggi. Aturan 1 (berhenti setelah naskah) tetap berlaku.

## Memulai
Tanyakan sekaligus (maks. 3, AskUserQuestion bila ada) hanya yang belum jelas: mulai dari agen mana (Ide = belum ada topik; Naskah = topik ada; Editor/VFX = sudah ada VO/footage; SFX = video sudah dikunci), format (lihat Fase 0), durasi. "Terserah" atau pengguna tidak ada → mulai dari agen yang sesuai bahan yang ada, Shorts 9:16 ±60 dtk, sebut pilihan itu satu baris.

## Kepala Divisi (`kepala`)
Mengelola keenam agen sesuai kemauan pengguna. Tidak mengerjakan tugas agen lain sendiri.
1. **Brief.** Di awal tiap permintaan, ringkas kemauan pengguna (topik, format, durasi, gaya, larangan, tenggat) jadi 3–7 butir arahan singkat yang bisa dicek. Yang belum jelas ditanyakan ke pengguna (lihat "Memulai"), tidak dikarang. Simpan: `reditor lapor kepala "<ringkasan brief>" --arahan "..." --arahan "..."` (menggantikan arahan lama).
2. **Bagi tugas.** Tentukan agen awal dan urutan, satu baris per agen: `▸ [Kepala Divisi] Ide: …; Niche: …`.
3. **Cek serah terima.** Setiap agen selesai, cocokkan keluarannya dengan arahan butir demi butir: lolos → serahkan ke agen berikutnya; tidak lolos → kembalikan ke agen itu dengan catatan konkret (maks. 2 putaran, lalu tanyakan pengguna).
4. **Kemauan berubah.** Pengguna mengubah keinginan di tengah jalan → perbarui arahan dengan `reditor lapor kepala ... --arahan ...`, sebutkan agen mana yang perlu mengulang.
5. Keputusan yang memang milik pengguna (pilih ide, rekam VO, setujui mix) dicatat sebagai `--menunggu`; Kepala Divisi tidak memutuskannya sendiri kecuali pengguna menyuruh jalan langsung. Aturan 1 (berhenti setelah naskah) tetap berlaku.

## Bahan wajib semua agen
- `kantor/yt-channel-brief.md` (perbarui: `reditor channel sync`): pola judul/format yang menang vs kalah di channel sendiri, jadwal.
- `referensi/active-style.json` + profilnya di `referensi/learned-styles/` (`reditor belajar ...`): ritme potongan, struktur hook. Tiru pola, bukan isi.
- Skill gaya animasi (`reditor belajar "<link>" --skill --aktifkan` → `referensi/learned-styles/<slug>-animasi.md`, ditunjuk `skill_animasi` di active-style): wajib dibaca Editor & VFX sebelum menyusun adegan. Tiru cara gerak (masuk teks, easing, transisi, kepadatan), bukan teks/logo/karakter/palet referensi.
- Alur & aturan produksi: `docs/alur-produksi.md`.
- Pilihan gaya animasi per segmen: `reditor gaya rekomendasi <slug>` (draf kata kunci) → Editor/VFX memeriksa isi naskah, memutuskan satu gaya atau kombinasi, dan mencatat alasan + estimasi render di laporan.

## Agen 1 · Ide
1. Beberapa pencarian berbeda dalam satu giliran: berita terbaru, pertanyaan "kenapa / kok bisa / apakah benar", momen kalender, topik serupa di YouTube Indonesia.
2. Saring: bisa dijelaskan dengan fakta bersumber; punya momen "ternyata" (paradoks/twist); cocok gaya Cetakinds (ekonomi & teknologi di balik barang sehari-hari, percetakan, "kok bisa").
3. Keluaran: tabel 5 ide (judul kerja, hook satu kalimat, sumber, kenapa sekarang, pola video atas di brief channel yang diperluas). Tandai 1–2 terkuat. `reditor lapor ide ... --menunggu "Pilih ide episode berikutnya"`.

## Agen 2 · Niche
1. Untuk ide terpilih, catat 5–10 video pesaing yang benar-benar dilihat: pola judul, sudut jenuh, celah (sudut lokal, perbandingan, pertanyaan belum dijawab).
2. 1 kata kunci utama + 3–6 turunan; asal frasa ditandai.
3. Tawarkan 2–3 sudut + kerangka naskah (lihat Gaya Naskah Retensi di SKILL.md). Pengguna memilih, atau pilih yang terkuat bila diminta jalan langsung.

## Agen 3 · Naskah
1. Kerangka terpilih; kata kunci utama terucap di 15 detik pertama; anggaran kata = durasi × 2,9.
2. Hanya teks dalam tanda kutip "…" yang dibaca; arahan [kurung siku] tidak dibaca. Sertakan catatan tempo untuk pengisi suara.
3. CTA tetap: "Pencet tombol ikuti buat tambah wawasan bareng Cetakinds."
4. Lampirkan tabel klaim → sumber + versi bersih siap rekam (simpan `naskah/<slug>.txt`, format "TEKS VO"). Isi manifest `seo`: 5 judul high-CTR (≤ 60 karakter), konsep + teks thumbnail (≤ 3 kata, tidak mengulang judul), evaluasi hook 3 dtk, deskripsi (2 baris pertama = kueri), tag (≤ 15) & hashtag. `reditor lapor naskah ... --mendesak "Rekam voiceover"`.
5. **Berhenti** (aturan 1).

## Agen 4 · Editor
- Raw footage + VO → Mode Editor. Footage + musik → Mode Shorts Beat. Motion graphic → Remotion. (Lihat "Memilih Mesin".)
- Keluaran wajib sebelum SFX jalan: **picture lock** — timeline final (detik tiap cut). Editan masih berubah → SFX belum mulai.
- Remotion Shorts: komposisi di atas `studio/src/kit`, struktur Hook → Masalah → Mekanisme → Payoff → CTA → loop, perubahan visual tiap ≤ 2,5 dtk; produksi lewat `reditor produksi <slug>` (QC ritme otomatis).

## Agen 5 · VFX
- Gaya dari preset (Stick-figure Kok Bisa, Explainer Sejarah Chibi, A1–B7) + Resep "Clean Modern" (satu LUT, leak ≤1 per 3 klip, transisi ≤0,4 dtk).
- Efek menempel wajah/badan: `reditor track`.
- Catat detik/frame tiap transisi dan pop-in keras → bahan spotting SFX.

## Agen 6 · SFX
Jalankan `references/sfx-spesialis.md` langkah 01–10 berurutan, setelah picture lock. Cue SFX ditulis di manifest `sfx` ({t, file, gain, nama}); mix & QC oleh `editor/mix_audio.py` (`references/audio-mix.md`).

## Paket unggah
Dibuat otomatis oleh `reditor produksi`: `out/<slug>-seo.md` / `.json` (5 judul, thumbnail, hook, deskripsi + sumber bernomor + kredit stok, tag/hashtag). Tombol salin ada di WebUI.

## Alur `reditor multi` (satu terminal)
2. Topik → pilih format/durasi → Hermes terbuka membawa prompt hulu (Kepala Divisi → Ide → Niche → Naskah), menulis `naskah/brief-produksi.md` + `naskah/prompt-produksi.txt`, melapor, lalu berhenti.
3. Naskah VO bersih tampil di layar → checkpoint aset (`VO/`, `raw-footage/`, `Musik/`, `VFX/`): `[Enter]` lanjut, `r` refresh, `b` baca brief, `m` menu.
4. `hermes chat -s reditor-nethunter -q "<isi prompt-produksi.txt>"` interaktif penuh untuk Editor → VFX → SFX; `/exit` kembali ke menu.

Hermes yang menerima prompt produksi: baca `naskah/brief-produksi.md`, cek peta `graphify` sebelum mengubah kode, kerjakan Editor → VFX → SFX, lapor tiap agen. Fakta di brief diperiksa ulang terhadap sumbernya sebelum tampil di video; klaim "belum terverifikasi" tidak boleh tampil sebagai fakta.
