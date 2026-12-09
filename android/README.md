# Aplikasi Android "Reditor"

Antarmuka chat untuk **Hermes Agent** yang berjalan lokal di chroot **Kali NetHunter**. Polanya mengikuti aplikasi chat AI
modern (laci percakapan, jawaban mengalir, markdown, tombol stop, pilihan model), tetapi nama, lambang, dan warnanya milik
Reditor sendiri.

| Sambutan | Chat | Gelap | NetHunter | Pengaturan |
|---|---|---|---|---|
| ![](app/src/test/snapshots/images/id.cetakinds.reditor_TangkapanLayarTest_sambutan.png) | ![](app/src/test/snapshots/images/id.cetakinds.reditor_TangkapanLayarTest_chatTerang.png) | ![](app/src/test/snapshots/images/id.cetakinds.reditor_TangkapanLayarTest_chatGelap.png) | ![](app/src/test/snapshots/images/id.cetakinds.reditor_TangkapanLayarTest_nethunter.png) | ![](app/src/test/snapshots/images/id.cetakinds.reditor_TangkapanLayarTest_pengaturan.png) |

## Cara kerja
```
Aplikasi (Android)  ──HTTP 127.0.0.1:5174──▶  kantor/app_server.py (chroot Kali)  ──▶  hermes chat --format stream-json
        │                                              │                                   └─▶ 9Router 127.0.0.1:20128
        └── su (root): mount proc/sys/dev, chroot, `bin/reditor app start`, baca token, terminal chroot
```
- Tiap percakapan = satu sesi Hermes (`--resume`), disimpan di `.reditor-web/percakapan/` di repo.
- Akses root (Magisk/KernelSU/SukiSU) dipakai untuk: menyalakan/mematikan server, mengambil token
  (`.reditor-work/webui.token`), dan layar **NetHunter** (status + terminal chroot).
- Chroot dicari otomatis di `/data/local/nhsystem/kalifs` (atau atur di Pengaturan).

## Pasang
1. Di NetHunter: `bash install/nethunter-setup.sh` (memasang Hermes) lalu `hermes model` → endpoint 9Router.
2. Unduh APK dari artifact workflow **Android APK** (`reditor-apk` → `app-release.apk`), pasang, buka, izinkan root.
3. Aplikasi menyalakan `reditor app` sendiri bila belum jalan. Manual: `reditor app start|status|stop`.

## Bangun sendiri
```bash
cd android && ./gradlew assembleRelease          # APK: app/build/outputs/apk/release/app-release.apk
./gradlew recordPaparazziDebug                   # perbarui tangkapan layar (tanpa emulator)
```
APK rilis ditandatangani kunci debug (untuk dipasang sendiri, bukan Play Store).
