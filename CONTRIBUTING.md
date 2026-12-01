# Berkontribusi ke reditor

## Persiapan
```bash
pip install -r requirements-dev.txt
cd studio && npm ci
```

## Sebelum membuat commit / PR
```bash
ruff check .            # lint Python (aturan di pyproject.toml)
pytest -q               # tes unit + uji asap sintaks/JSON
(cd studio && npm run typecheck)
shellcheck -S error install/*.sh editor/*.sh studio/scripts/*.sh bin/reditor bin/reditor-multi
```
Semua pemeriksaan ini juga dijalankan GitHub Actions (`.github/workflows/ci.yml`).

## Aturan
- Cek peta kode dulu (`reditor graph`, `graphify explain`) sebelum mengubah kode — lihat `CLAUDE.md`.
- Jangan commit media pribadi (raw-footage, VO, Musik, naskah) maupun kunci API.
- Fungsi baru di `editor/` yang berisi logika (bukan sekadar memanggil ffmpeg) sebaiknya punya tes di `tests/`.
- Catat perubahan yang terlihat pengguna di `CHANGELOG.md`.
- Pesan commit dan dokumentasi memakai Bahasa Indonesia.
