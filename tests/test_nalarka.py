"""Uji perkakas Nalarka (motion graphic explainer <=60 dtk): durasi, sinkron adegan, gaya & karakter dari referensi."""
import json
import os
import shutil
import subprocess

import numpy as np
import pytest

import nalarka as n

ADA_FFMPEG = shutil.which("ffmpeg") is not None


@pytest.mark.parametrize("vo,total", [(37.3, 40), (52.6, 56), (22.29, 25), (0.4, 3), (57.5, 60)])
def test_durasi_mengikuti_vo(vo, total):
    t, err = n.hitung_durasi(vo)
    assert err is None and t == total


def test_durasi_lebih_60_berhenti():
    t, err = n.hitung_durasi(57.6)
    assert t is None and "60" in err


def test_target_durasi():
    assert n.hitung_durasi(20.0, target=30)[0] == 30
    t, err = n.hitung_durasi(29.0, target=30)
    assert t is None and "tidak muat" in err
    assert n.hitung_durasi(20.0, target=65)[0] is None


def test_parse_layar_tekan():
    assert n.parse_layar("Satu *lintasan* saja") == [("Satu", False), ("lintasan", True), ("saja", False)]


def test_peran_warna_kontras():
    pal = [((27, 41, 72), 0.6), ((242, 234, 218), 0.25), ((252, 122, 25), 0.08), ((36, 165, 153), 0.05), ((12, 11, 16), 0.02)]
    r = n.peran_warna(pal)
    assert r["latar"] == "#1b2948" and r["tinta"] == "#f2eada" and r["aksen"] == "#fc7a19" and r["aksen2"] == "#24a599"


def _gambar_karakter():
    pytest.importorskip("PIL")
    from PIL import Image, ImageDraw
    im = Image.new("RGB", (400, 800), (255, 255, 255))
    d = ImageDraw.Draw(im)
    d.rectangle([150, 520, 250, 760], fill=(40, 48, 80))       # celana
    d.rectangle([120, 300, 280, 520], fill=(38, 166, 154))     # baju
    d.ellipse([130, 40, 270, 290], fill=(198, 134, 94))        # kepala
    d.chord([125, 30, 275, 200], 180, 360, fill=(25, 20, 30))  # rambut
    d.rectangle([140, 760, 260, 790], fill=(240, 240, 240))    # sepatu
    return np.asarray(im)


def test_spec_karakter_dari_gambar():
    spec, info = n.spec_dari_gambar(_gambar_karakter())
    assert 0.28 < spec["kepalaRasio"] < 0.4
    def dekat(h, rgb):
        c = [int(h[i:i + 2], 16) for i in (1, 3, 5)]
        return sum(abs(a - b) for a, b in zip(c, rgb)) < 45
    assert dekat(spec["kulit"], (198, 134, 94))
    assert dekat(spec["bajuWarna"], (38, 166, 154))
    assert dekat(spec["celanaWarna"], (40, 48, 80))
    assert dekat(spec["rambutWarna"], (25, 20, 30))


def test_kmeans_deterministik():
    rng = np.random.default_rng(0)
    px = np.concatenate([rng.normal(30, 3, (200, 3)), rng.normal(220, 3, (200, 3))])
    a, _ = n.kmeans(px.copy(), 2)
    b, _ = n.kmeans(px.copy(), 2)
    assert np.allclose(a, b)


@pytest.mark.skipif(not ADA_FFMPEG, reason="ffmpeg tidak ada")
def test_bangun_sinkron_vo(tmp_path, monkeypatch):
    # VO uji: 3 "kalimat" bunyi dipisah jeda
    vo = tmp_path / "vo.wav"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i",
                    "sine=f=220:d=2[a];sine=f=0:d=0.6[b];sine=f=330:d=2[c];sine=f=0:d=0.6[d];sine=f=440:d=1.5[e];[a][b][c][d][e]concat=n=5:v=0:a=1",
                    str(vo)], check=True)
    slug = "_uji_nalarka"
    proj = tmp_path / "studio" / "projects" / slug
    proj.mkdir(parents=True)
    data = json.load(open(os.path.join(n.STUDIO, "projects", "contoh-nalarka", "nalarka.json"), encoding="utf-8"))
    data.update({"slug": slug, "vo": str(vo), "musik": None})
    data["adegan"] = [
        {"jenis": "judul", "teks": "Satu dua tiga empat", "layar": "Satu *dua*", "transisi": "potong"},
        {"jenis": "daftar", "teks": "lima enam tujuh delapan", "layar": "Lima enam", "daftar": ["tujuh", "delapan"], "transisi": "mask"},
        {"jenis": "angka", "teks": "sembilan sepuluh", "layar": "sepuluh", "angka": "10", "transisi": "skala"},
        {"jenis": "penutup", "teks": "", "layar": "Selesai", "transisi": "wipe"},
    ]
    (proj / "nalarka.json").write_text(json.dumps(data), encoding="utf-8")
    monkeypatch.setattr(n, "STUDIO", str(tmp_path / "studio"))
    monkeypatch.setattr(n, "AKTIF", str(tmp_path / "aktif.json"))
    aktif, _, total, draf = n.bangun(slug)
    assert not draf and total == 10 and aktif["totalFrames"] == 300
    ad = aktif["adegan"]
    assert ad[0]["mulai"] == 0 and ad[-1]["selesai"] == 300
    assert all(a["selesai"] == b["mulai"] for a, b in zip(ad, ad[1:]))
    assert ad[1]["mulai"] > 60 and ad[2]["mulai"] > ad[1]["mulai"]   # adegan ke-2 mulai setelah kalimat pertama
    assert ad[0]["layar"][1].get("tekan") is True
    for a in ad:  # semua kata layar tampil sebelum adegan habis
        for k in a["layar"]:
            assert a["mulai"] <= k["f0"] < a["selesai"]
    assert len(aktif["mulut"]) == 300 and max(aktif["mulut"][:30]) == 0 and max(aktif["mulut"]) > 0.3
    assert aktif["width"] == 1080 and aktif["height"] == 1920 and aktif["voMulai"] == 30


@pytest.mark.parametrize("preset", list(n.GAYA_PRESET))
def test_preset_gaya_lengkap(preset):
    g = n.gabung_gaya({"gaya": {"preset": preset}})
    assert g["preset"] == preset
    assert set(n.GAYA_BAWAAN) <= set(g)
    for k in ("latar", "tinta", "aksen"):
        assert g[k].startswith("#") and len(g[k]) == 7


def test_preset_tidak_dikenal():
    with pytest.raises(SystemExit):
        n.gabung_gaya({"gaya": {"preset": "pixar"}})


def test_takarir_hanya_adegan_tanpa_layar():
    per = {0: [("Halo", 10, 20), ("dunia.", 22, 30), ("Ini", 40, 48)], 1: [("judul", 60, 70)]}
    ad = [{"layar": "", "takarirTekan": "dunia"}, {"layar": "Judul *besar*"}]
    t = n.susun_takarir(per, ad, 100)
    assert [k["w"] for b in t for k in b["kata"]] == ["Halo", "dunia", "Ini"]
    assert t[0]["kata"][1].get("tekan") is True
    assert all(b["f0"] < b["f1"] <= 100 for b in t)


def test_rentang_gelap():
    akt = {"gaya": {"preset": "editorial"}, "adegan": [
        {"jenis": "editorial", "mulai": 0, "selesai": 60}, {"jenis": "editorial", "gelap": True, "mulai": 60, "selesai": 120},
        {"jenis": "pil", "mulai": 120, "selesai": 150}]}
    assert n.rentang_gelap(akt) == [(2.0, 4.0), (4.0, 5.0)]


def test_contoh_malam_valid():
    d = json.load(open(os.path.join(n.STUDIO, "projects", "contoh-malam", "nalarka.json"), encoding="utf-8"))
    assert d["gaya"]["preset"] == "malam" and d["orientasi"] == "9:16"
    ids = set(d["karakter"])
    for a in d["adegan"]:
        assert a["jenis"] in n.JENIS
        for t in a.get("tokoh", []):
            assert t["id"] in ids
