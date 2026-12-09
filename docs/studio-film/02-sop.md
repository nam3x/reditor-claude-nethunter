# SOP: memasang dan membuat satu video

Pemasangan atau pembaruan: lihat `README.md` di folder ini (`install/studio-setup.sh`). Setelah itu, isi env sekali. Token disimpan di luar repo, dan `reditor-studio` memuatnya otomatis setiap kali dipanggil:

```bash
cd /root/reditor-claude-nethunter
mkdir -p ~/.config/reditor
cp kantor/studio.env.contoh ~/.config/reditor/studio.env
nano ~/.config/reditor/studio.env                    # opsional; model diatur lewat `hermes model` (9Router)
reditor-studio cek
```

Nama combo (`combo-gratis`, `combo-bayar`) ada di `kantor/studio_film.json`.

Satu film:

```bash
S=reditor-studio
$S baru hp-panas --topik "kenapa HP cepat panas saat dicas"
$S lanjut hp-panas --jalankan        # Periset -> studio/projects/hp-panas/pitch.md
echo "2" > studio/projects/hp-panas/pilihan-ide.txt && $S setujui hp-panas pilih-ide
$S lanjut hp-panas --jalankan        # Analis -> sudut.md
$S lanjut hp-panas --jalankan        # Penulis -> naskah.txt + klaim-sumber.md, lalu BERHENTI
#   rekam naskah.txt -> studio/projects/hp-panas/vo.mp3
$S setujui hp-panas rekam-vo
$S lanjut hp-panas --jalankan        # cek level VO
#   (opsional) tambah link Pinterest/YouTube/dll. di studio/projects/hp-panas/referensi.txt
$S lanjut hp-panas --jalankan        # unduh referensi -> referensi-unduh/
$S lanjut hp-panas --jalankan        # rea-video bedah video referensi (dilewati bila tidak ada video)
$S lanjut hp-panas --jalankan        # Sutradara+DP+Art Director -> storyboard.json, lookbook.md
$S mesin hp-panas                    # cek pembagian mesin
$S setujui hp-panas greenlight
$S lanjut hp-panas --jalankan        # sprite pixelfx (dilewati bila tidak dipakai)
$S lanjut hp-panas --jalankan        # Animator -> adegan/ dan/atau kompositor/*.json
$S lanjut hp-panas --jalankan        # kompositor (mode & skala dari studio.env: KOMPOSITOR_MODE, KOMPOSITOR_OPSI)
$S lanjut hp-panas --jalankan        # impeccable detect (gagal bila ada temuan)
$S lanjut hp-panas --jalankan        # render + VO + -14 LUFS -> out/hp-panas.mp4
$S setujui hp-panas dailies          # atau: tulis catatan-revisi.md && $S ulang hp-panas animasi
$S lanjut hp-panas --jalankan        # Tim Rilis -> rilis.md
$S status hp-panas
```

- Tanpa `--jalankan`, `lanjut` hanya menampilkan perintah dan prompt kru. Ini aman untuk memeriksa dulu.
- `reditor-studio prompt <slug> <tahap>` menampilkan prompt lengkap seorang kru.

## Yang masih perlu kamu lengkapi

1. Pastikan 9Router jalan di chroot yang sama dan kedua combo (`combo-gratis`, `combo-bayar`) muncul di daftar modelnya.
2. **Node 22.19+** untuk HyperFrames. Node dari apt Kali mungkin lebih lama, jadi cek dengan `reditor-studio cek`. Remotion dan pixelfx cukup Node 18+.
3. **ffmpeg 7+** khusus untuk lemo-opuscar. Reditor dan studio film ini tetap jalan di ffmpeg 6.
4. `npx impeccable install` (interaktif) bila ingin design hook otomatis di Hermes.
5. `~/.hermes/youtube/voice.md` dari `youtube-agent-skill/templates/voice.md`, diisi gaya bicaramu.
6. VLM untuk rea-video (opsional): isi baris `REA_VLM_*` di `studio.env`, misalnya ke 9Router bila ada combo yang bisa membaca gambar. Tanpa VLM, rea-video hanya memakai statistik piksel.
