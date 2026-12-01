# kantor/ — Multi-agent terminal + laporan agen

Aplikasi Python stdlib (tanpa dependensi, ringan untuk NetHunter arm64):

| File | Perintah | Fungsi |
|---|---|---|
| `multi_tui.py` | `reditor multi` / `reditor-multi` | Satu terminal: Claude Code mengerjakan semua agen (Ide → Niche → Naskah → Editor → VFX → SFX). `/prompt` membuat prompt Gemini siap salin, `/tempel` memasukkan jawabannya ke brief. Gemini tidak dijalankan dari terminal. |
| `laporan.json` | `reditor lapor ...` | Laporan Kepala Divisi + 6 agen (dibuat otomatis, tidak di-commit). |

Lingkungan: `REDITOR_DOWNLOAD_DIR` (folder salinan prompt Gemini; default Download HP).

Riwayat: folder ini dulu berisi dashboard Kantor 3D (React/Three.js) turunan template Kantor AI karya
Maliki Saputra. Frontend 3D dan WebUI Process Monitor (`webui.py`) sudah dihapus; `LICENSE` asli tetap disimpan sebagai kredit.
