# Aturan Gambar dari Teks (text-to-image)

Claude **boleh** membuat gambar dari teks untuk bahan video: ilustrasi adegan, metafora/simbol, karakter orisinal, latar,
objek, dan bahan thumbnail. Contoh: **tikus berdasi** sebagai simbol koruptor, celengan retak untuk krisis tabungan,
gunung tumpukan sampah plastik, kota masa depan.

## Perkakas
- Satu gambar / beberapa variasi: `reditor gambar buat "<prompt bahasa Inggris>" --nama tikus-berdasi --gaya flat --jumlah 4`
  → `referensi/ai/<nama>-<n>.png` + `.json` asal-usul (prompt, penyedia, seed, watermark) + `<nama>-lembar.jpg`.
- Di proyek Nalarka: kolom adegan `"gambarAi": "<prompt>"` (atau daftar prompt), opsional `"gambarAiGaya"`, `"gambarAiPotong": true`,
  lalu `reditor nalarka gambar <slug> [--jumlah 3]` → `studio/projects/<slug>/ai/` dan kolom `gambar` terisi otomatis.
  Gaya mengikuti preset (malam→malam, arsip→arsip, editorial→editorial + latar dipotong, klip→kartun-3d, ui→realistis, umum→flat).
- `--potong`: latar polos dibuang jadi PNG transparan (potongan objek untuk preset editorial/arsip).
- `reditor gambar kredit`: kalimat kredit untuk deskripsi/caption.

## Cara menulis prompt
- **Selalu bahasa Inggris** (model jauh lebih nurut). "tikus berdasi" → `a fat rat wearing a business suit and red necktie, sitting in a luxurious office chair, hugging a sack of money, smug expression`.
- Sebut subjek, aksi, latar, sudut kamera, dan suasana. Akhiran gaya ditambahkan otomatis oleh `--gaya`; jangan menulis teks/huruf di prompt (model sering salah eja; teks dibuat oleh Nalarka).
- Buat 2–4 variasi (`--jumlah`), lihat lembarnya, pilih yang paling sesuai naskah, dan sebut pilihan itu di serah terima.

## Penyedia & kualitas
- `HF_TOKEN` (Hugging Face, gratis) atau `CF_ACCOUNT_ID` + `CF_API_TOKEN` (Cloudflare Workers AI) di `~/.config/reditor/keys`:
  FLUX.1-schnell, resolusi penuh, tanpa watermark. Dipakai otomatis bila kuncinya ada.
- Tanpa kunci: Pollinations. Hasilnya resolusi rendah (±580×1015) dan **ber-watermark**: hanya untuk draf/pratinjau.
  Tercatat `"watermark": true`, diberi peringatan saat `bangun`, dan **QC final gagal** bila gambar itu masuk video
  (aturan repo: video tanpa watermark). Jangan memotong/menutupi watermark penyedia; buat ulang dengan penyedia berkunci.

## Batas (wajib)
1. **Tanpa orang nyata yang bisa dikenali**: jangan membuat wajah, nama, atau ciri khas tokoh nyata (politisi, artis, pejabat,
   orang biasa). Metafora seperti tikus berdasi boleh selama **tidak** ditempeli nama, wajah, logo partai/instansi, atau teks yang
   menuduh orang/lembaga nyata tertentu. Perkakas menolak sebagian nama tokoh umum, tetapi penilaian tetap di tangan Claude.
2. **Tanpa tokoh/karakter berhak cipta dan logo merek** (kartun, gim, film, maskot perusahaan).
3. **Bukan bukti**: gambar AI adalah ilustrasi, bukan dokumentasi. Jangan memakainya sebagai "foto asli" peristiwa, tempat, atau
   produk nyata, dan jangan sebagai pendukung fakta (Sumber Fakta tetap dari sumber nyata). Gambar fotorealistik yang bisa dikira
   kejadian nyata diberi label kecil "Ilustrasi AI" di layar (kolom `sumber: "Ilustrasi AI"`).
4. Tanpa konten seksual, kekerasan grafis, atau yang merendahkan kelompok.
5. **Aset pengguna tetap utama**: gambar dari pengguna tidak diganti gambar AI. Gambar AI mengisi adegan yang belum punya gambar,
   atau dibuat karena pengguna memintanya.
6. **Jujur**: sebut di serah terima gambar mana yang dibuat AI dan penyedianya; tambahkan `reditor gambar kredit` ke deskripsi.
   Untuk YouTube, sarankan pengguna mengaktifkan label "konten yang diubah/sintetis" bila ada gambar AI yang realistis.

## Hubungan dengan Gerbang Aset
Membuat gambar AI bukan render, jadi boleh dilakukan sebelum voiceover ada. Gambar AI yang sudah dilihat dan disetujui pengguna
dihitung sebagai acuan visual (setara style yang dikonfirmasi). Gambar AI tidak pernah menggantikan voiceover.
