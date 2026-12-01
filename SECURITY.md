# Kebijakan Keamanan

## Melaporkan kerentanan
Jangan buka issue publik untuk celah keamanan. Laporkan lewat
[GitHub Security Advisories](https://github.com/nam3x/reditor-claude-nethunter/security/advisories/new)
dengan langkah reproduksi, dampak, dan versi/commit. Tanggapan pertama diusahakan dalam 7 hari.

## Cakupan & model ancaman
- **WebUI kantor** (`reditor kantor`, port 5173) hanya mendengarkan `127.0.0.1` secara bawaan dan
  memerlukan token acak di URL (`?t=<token>`). Mengubah `REDITOR_WEBUI_HOST` ke `0.0.0.0` membuka akses
  ke jaringan — lakukan hanya di jaringan tepercaya.
- **Kunci API** (YouTube, Pixabay, Pexels) dibaca dari env atau `~/.config/reditor/keys`; jangan pernah
  di-commit. File data channel & laporan agen sudah ada di `.gitignore`.
- **Unduhan** stok/YouTube hanya menerima URL `https://`.
- Hash SHA-1 di kode hanya dipakai sebagai kunci cache (`usedforsecurity=False`), bukan untuk keamanan.
- Skrip installer berjalan sebagai root di chroot NetHunter; baca `install/nethunter-setup.sh` sebelum menjalankan.

## Versi yang didukung
Hanya cabang `sistem-produksi` terbaru yang menerima perbaikan keamanan.
