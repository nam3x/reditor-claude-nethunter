# kantor/ — Multi-agent terminal + WebUI Process Monitor

Dua aplikasi Python stdlib (tanpa dependensi, ringan untuk NetHunter arm64):

| File | Perintah | Fungsi |
|---|---|---|
| `multi_tui.py` | `reditor multi` / `reditor-multi` | Satu terminal: Claude Code mengerjakan semua agen (Ide → Niche → Naskah → Editor → VFX → SFX). `/prompt` membuat prompt Gemini siap salin, `/tempel` memasukkan jawabannya ke brief. Gemini tidak dijalankan dari terminal. |
| `webui.py` | `reditor kantor` | Monitor proses di `http://localhost:5173` (gelap, monospace, auto-refresh 2 detik, tanpa animasi). `GET /api/status` untuk JSON. |
| `laporan.json` | `reditor lapor ...` | Laporan Kepala Divisi + 6 agen (dibuat otomatis, tidak di-commit). |

Lingkungan: `REDITOR_WEBUI_PORT` (default 5173), `REDITOR_WEBUI_HOST` (default `0.0.0.0`; pakai `127.0.0.1`
agar monitor hanya bisa dibuka dari HP ini), `REDITOR_DOWNLOAD_DIR` (folder salinan prompt Gemini; default Download HP).

Riwayat: folder ini dulu berisi dashboard Kantor 3D (React/Three.js) turunan template Kantor AI karya
Maliki Saputra. Frontend 3D sudah dihapus; `LICENSE` asli tetap disimpan sebagai kredit.
