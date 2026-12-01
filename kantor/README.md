# kantor/ — pusat kendali (terminal multi-agen, WebUI, referensi YouTube, data channel)

Aplikasi Python stdlib (tanpa dependensi, ringan untuk NetHunter arm64):

| File | Perintah | Fungsi |
|---|---|---|
| `multi_tui.py` | `reditor multi` / `reditor-multi` | Satu terminal: Claude Code mengerjakan semua agen (Ide → Niche → Naskah → Editor → VFX → SFX). `/prompt` membuat prompt Gemini siap salin, `/tempel` memasukkan jawabannya ke brief. Gemini tidak dijalankan dari terminal. |
| `webui.py` | `reditor kantor [start|stop|status]` | Pantau & kendali http://127.0.0.1:5173/?t=<token> (token di `.reditor-work/webui.token`): proses (PID/CPU/RAM/uptime), progres render (frame/%/ETA), papan 7 tahap agen, aset, QC, pratinjau + SEO, aksi (render, stop, bersihkan, sinkron, belajar), log viewer. SSE tiap 2 dtk, tanpa animasi. `REDITOR_WEBUI_HOST=0.0.0.0` untuk dibuka dari perangkat lain. |
| `yt_reference_learner.py` | `reditor belajar "<link|topik>"` | Profil gaya dari video/Shorts/playlist/channel/topik -> `referensi/learned-styles/`, aktif di `referensi/active-style.json`. |
| `youtube_channel.py` | `reditor channel sync|laporan` | Semua video publik channel + analisis tinggi/rendah -> `yt-channel-data.json` + `yt-channel-brief.md`. |
| `laporan.json` | `reditor lapor ...` | Laporan Kepala Divisi + 6 agen (dibuat otomatis, tidak di-commit). |

Lingkungan: `REDITOR_DOWNLOAD_DIR` (folder salinan prompt Gemini; default Download HP).

Riwayat: folder ini dulu berisi dashboard Kantor 3D (React/Three.js) turunan template Kantor AI karya
Maliki Saputra. Frontend 3D sudah dihapus; WebUI ditulis ulang 1 Des 2026; `LICENSE` asli tetap disimpan sebagai kredit.
