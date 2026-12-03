# cadangan/ — jalur cadangan Groq (GPT-OSS 120B)

Dipakai **hanya saat kuota Claude habis**. Terpisah total dari jalur Claude: tidak mengubah WebUI/Studio
(`claude -p`), `reditor multi`, maupun laporan kantor. Hanya Python standar, tanpa `pip install`.

## Pasang kunci (sekali)
Buat kunci di <https://console.groq.com/keys>, lalu simpan di file kunci reditor yang sama dengan Pixabay/Pexels:

```bash
mkdir -p ~/.config/reditor
echo 'GROQ_KEY=gsk_xxxxxxxx' >> ~/.config/reditor/keys
chmod 600 ~/.config/reditor/keys
reditor cadangan cek
```
(Atau `export GROQ_API_KEY=gsk_...`.)

## Pakai
| Perintah | Fungsi |
|---|---|
| `reditor cadangan` | chat interaktif, asisten umum Studio Cetakinds |
| `reditor cadangan --agen naskah` | chat sebagai agen tim (`kepala ide niche naskah editor vfx sfx`); peran diambil dari `references/tim-agen.md` |
| `reditor cadangan -p "5 ide video soal kertas"` | sekali jalan, hasil ke stdout |
| `cat naskah/draf.txt \| reditor cadangan --agen naskah -p -` | kirim isi file lewat stdin |
| `reditor cadangan --simpan ...` | simpan percakapan ke `naskah/cadangan/` (tidak ikut di-commit) |
| `reditor cadangan --model openai/gpt-oss-20b` | model lebih ringan/cepat (atau env `REDITOR_GROQ_MODEL`) |

Di dalam chat: `/reset`, `/simpan`, `/model <id>`, `/effort low|medium|high`, `/exit`.

## Batasan (beda dengan Claude)
- Tidak bisa riset web, menjalankan `reditor ...`, atau membaca/mengubah file proyek. Cocok untuk tahap hulu:
  ide, sudut niche, draf naskah, judul/deskripsi, rancangan SFX dalam bentuk teks.
- Klaim faktual ditandai `[perlu cek sumber]`; wajib dicek ulang (oleh Claude atau manual) sebelum tampil di video.
- Aturan tim tetap: setelah naskah VO selesai, berhenti dan tunggu VO.
- Saat Claude kembali tersedia, lanjutkan dari file di `naskah/cadangan/`.
