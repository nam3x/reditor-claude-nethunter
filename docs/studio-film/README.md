# Studio Film Cetakinds (reditor-studio)

Tambahan untuk reditor: alur produksi dengan hierarki kru film, dari ide sampai paket rilis YouTube. Tahapnya: pitch → naskah → (kamu rekam VO) → referensi → storyboard → animasi/kompositor → QC → render → rilis. Setiap film adalah proyek reditor biasa di `studio/projects/<slug>/`, dan hasilnya keluar di `out/<slug>.mp4`. Semua perintah lewat `reditor-studio`.

## Pasang atau perbarui (Kali NetHunter, root)

```bash
cd /sdcard/Download && unzip -o reditor-studio.zip            # paket berisi bin/ kantor/ editor/ install/ docs/
bash reditor-studio/install/studio-setup.sh --kering          # lihat dulu yang akan dilakukan
bash reditor-studio/install/studio-setup.sh --apt             # repo reditor dicari otomatis (/root/reditor-claude-nethunter)
```

Pemasang ini:

- **Mencari repo reditor** (`bin/reditor`). Kalau tidak ketemu, berhenti. Lokasi lain bisa ditentukan dengan `--target /path`.
- **Mengganti berkas, folder, dan skill lama** yang namanya sama dengan versi baru. Versi lamanya diarsipkan ke `.reditor-work/arsip-studio/<waktu>/`.
  - Skill yang dicek ada di `.claude/skills` proyek maupun `~/.claude/skills` global.
  - Skill `reditor-nethunter` tidak disentuh.
- **Merapikan sisa versi lama:** `pipeline/` diarsipkan, `film/<slug>` dipindah ke `studio/projects/<slug>`, dan `vendor-repos/` menjadi `vendor/`.
- **Menautkan perintah** `reditor-studio` ke `/usr/local/bin`, seperti `reditor` dan `reditor-multi`.

Setelah terpasang, pembaruan berikutnya cukup dengan `reditor-studio setup`.

## Mulai cepat

```bash
mkdir -p ~/.config/reditor && cp kantor/studio.env.contoh ~/.config/reditor/studio.env
nano ~/.config/reditor/studio.env                             # isi token 9Router
reditor-studio cek
reditor-studio baru hp-panas --topik "kenapa HP cepat panas saat dicas"
reditor-studio lanjut hp-panas --jalankan                     # ulangi; studio berhenti di setiap keputusanmu
reditor-studio status
```

## Letak berkas di repo reditor

```
bin/reditor-studio            pintu masuk: memuat ~/.config/reditor/studio.env + PATH alat
kantor/studio_film.py         orkestrator tahap & kru (Python stdlib)
kantor/studio_film.json       tahap, kru, combo 9Router, aturan mesin, link referensi bawaan  ← paling sering diubah
kantor/studio.env.contoh      template env (salin ke ~/.config/reditor/studio.env)
editor/kompositor/            kompositor ringan pengganti EffectCraft (render.mjs, runtime, contoh/)
install/studio-setup.sh       pemasang / pembaru
docs/studio-film/             dokumentasi ini

dibuat saat jalan (sudah masuk .gitignore reditor):
vendor/                       salinan tipis 13 repo sumber, alat npm (vendor/node), venv cadangan
editor/kompositor/node_modules/
studio/projects/<slug>/       per film: status-studio.json, brief.md, referensi.txt, referensi-unduh/, naskah.txt,
                              vo.*, storyboard.json, lookbook.md, adegan/, kompositor/, manifest.json (Remotion), rilis.md
out/<slug>.mp4                hasil akhir (sama seperti reditor produksi)
.reditor-work/arsip-studio/   versi lama yang diganti pemasang
~/.config/reditor/studio.env  token & rahasia (di luar repo)
```

## Dokumentasi

| Berkas | Isi |
|---|---|
| `01-arsitektur.md` | diagram alur, aturan memilih mesin per adegan |
| `02-sop.md` | langkah lengkap satu video + yang masih perlu dilengkapi |
| `03-referensi.md` | Pinterest/YouTube, cookies, aturan karakter orisinal |
| `04-kompositor.md` | skema `komposisi.json`, daftar efek, mode cpu/angle |
| `05-repo-dan-lisensi.md` | status & peran tiap repo sumber, lisensi |
| `06-log-uji.md` | apa yang sudah dan belum diuji |

## Mengubah sesuatu

| Mau mengubah | Buka |
|---|---|
| Combo 9Router per kru, urutan tahap, tugas kru | `kantor/studio_film.json` |
| Token, mode kompositor, cookies | `~/.config/reditor/studio.env` |
| Link referensi bawaan | `kantor/studio_film.json` → `referensi_bawaan` |
| Referensi satu film | `studio/projects/<slug>/referensi.txt` |
| Efek & animasi satu adegan kompositor | `studio/projects/<slug>/kompositor/<adegan>.json` |

`kantor/studio_film.json` ikut diganti saat pembaruan. Kalau kamu sudah mengubahnya, salin ulang perubahanmu dari arsip `.reditor-work/arsip-studio/<waktu>/kantor/studio_film.json`.
