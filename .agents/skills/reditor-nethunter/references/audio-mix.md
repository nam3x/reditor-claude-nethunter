# Standar mix audio studio (VO jernih, musik tetap terdengar)

Satu mixer untuk semua mesin: `editor/mix_audio.py` (dipanggil otomatis oleh `reditor produksi`, juga `reditor sfx mix`).
Jangan menulis rantai ffmpeg mix sendiri per proyek.

## Rantai
| Trek | Proses | Alasan |
|---|---|---|
| VO | `highpass=f=80` → `equalizer=f=3000:t=q:w=0.8:g=2.5` → `acompressor` 2,5:1 (thr −20 dB, attack 8 ms, release 120 ms) | buang rumble; presence 2,5–3,5 kHz +2,5 dB; volume antar-kalimat konsisten |
| Musik | `highpass=f=40` → `equalizer=f=2450:t=o:w=1.4:g=-4` (≈1,5–4 kHz, −4 dB, Q lebar) → gain dasar adaptif → `sidechaincompress` dipicu VO: threshold −28 dB (0,0398), ratio 4:1, attack 20 ms, release 300 ms, knee 4 → fade in 0,6 / out 0,8 dtk | ruang bicara terbuka tanpa musik "mendem"; turun halus saat VO masuk, naik lagi di jeda tanpa pumping |
| SFX | bus di atas trek hening sepanjang durasi (`anullsrc` + `adelay` + `amix duration=first`), highpass 90 Hz | tidak pernah macet (bug lama `apad` + `atrim`) |
| Master | `loudnorm` 2-pass I −14 LUFS, TP −1,0 dBTP, LRA 11, linear → `alimiter` 0,891 | target platform; true peak aman |

Gain dasar musik dicari otomatis (maks 5 putaran): mulai VO − 6 LU, lalu disetel sampai QC lolos. Batas atas musik ditentukan VO (total & pita bicara), batas bawahnya keterdengaran di jeda.

## QC (tercatat di `out/<slug>-qc.json` → `audioQC`)
| Ukuran | Target | Arti |
|---|---|---|
| `vo_minus_music_saat_bicara_db` | ≥ 11 dB | VO selalu di depan saat bicara (riset: narasi ≥ 10 LU di atas musik) |
| `vo_minus_music_pita_1_4kHz_saat_bicara_db` | ≥ 20 dB | carving bekerja: konsonan tidak tertutup (pelindung utama kejelasan) |
| `musik_saat_jeda_di_bawah_level_bicara_db` | 4–8 dB | musik terdengar jelas & hidup saat jeda (keputusan pengguna 1 Des 2026: musik lama kurang terdengar) |
| `kedalaman_ducking_db` | 3–9 dB | ducking halus, bukan pumping |
| master I / TP | −14 ±0,6 LUFS / ≤ −1,0 dBTP | |
| SFX TP | ≥ 6 dB di bawah TP VO | |

Ini menggantikan aturan lama "musik 18–22 LU di bawah VO (integrated)": angka integrated saja tidak menjamin musik terdengar di jeda
maupun tidak bertabrakan saat bicara. Selisih integrated hasil standar ini biasanya 7–10 LU.

## Musik
- File pengguna di `Musik/` (punya hak pakai) atau `Musik/bed_procedural_clean.mp3` (prosedural, bebas lisensi). Musik di-loop bila lebih pendek dari video.
- Stick Explainer membuat musik pizz+glock sendiri (`editor/gen_stick_audio.py`) yang mengikuti babak.
- Tetap uji di speaker HP: `reditor sfx hp out/<slug>.mp4`.
