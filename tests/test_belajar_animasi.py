"""Tes analisis gaya animasi di yt_reference_learner (tanpa jaringan/ffmpeg)."""
import numpy as np

import yt_reference_learner as L


def _seri(n=60, b0=100.0):
    return [0.5] * n, [b0] * n


def test_cut_keras():
    d, b = _seri()
    d[30] = 40.0
    assert L.classify_cuts(d, b, [3.0]) == ["cut"]


def test_flash_putih():
    d, b = _seri()
    d[30] = 40.0
    b[30] = 220.0
    assert L.classify_cuts(d, b, [3.0]) == ["flash"]


def test_fade_bertahap():
    d, b = _seri()
    for j in range(26, 35):
        d[j] = 12.0
    assert L.classify_cuts(d, b, [3.0]) == ["fade"]


def test_potongan_di_tepi_dilewati():
    d, b = _seri()
    assert L.classify_cuts(d, b, [0.1, 5.9]) == []


def test_palet_latar_datar():
    F = np.zeros((3, 20, 20, 3), np.float32)
    F[..., 2] = 240.0           # biru penuh layar
    F[:, :5, :, :] = 250.0      # pita putih
    pal, flat = L.palette(F)
    assert flat == 100.0
    assert len(pal) == 2 and pal[0].startswith("#")


def test_anim_params_energik_flash():
    rows = [{"animasi": {"transisi": {"cut": 20, "flash": 80}, "gerak_median": 7.0}, "latar_datar_%": 60, "palet": ["#FFFFFF"]}]
    anim, ringkas = L.anim_params(rows, 6.0)
    assert anim["energy"] == "energik"
    assert anim["transition"]["kind"] == "flash"
    assert anim["captionIn"] == L.CAPTION_IN["energik"]
    assert ringkas["jenis"].startswith("motion graphic")


def test_anim_params_tenang():
    rows = [{"animasi": {"transisi": {"fade": 70, "cut": 30}, "gerak_median": 1.2}}]
    anim, _ = L.anim_params(rows, 1.5)
    assert anim["energy"] == "tenang" and anim["transition"]["kind"] == "fade"


def test_anim_params_tanpa_data_animasi_pakai_bawaan():
    anim, ringkas = L.anim_params([{"catatan": ["video tidak bisa diunduh"]}], 1.0)
    assert anim["energy"] == "sedang"
    assert anim["transition"]["kind"] == "flash"     # bawaan kit bila transisi tak terukur
    assert ringkas["transisi_%"] == {}
