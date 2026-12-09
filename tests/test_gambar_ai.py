"""Gambar dari teks (reditor gambar): prompt ditolak untuk orang nyata/merek, asal-usul & watermark tercatat, latar bisa dipotong."""
import io
import json

import pytest

PIL = pytest.importorskip("PIL")
from PIL import Image, ImageDraw  # noqa: E402

import gambar_ai as g  # noqa: E402
import nalarka as n  # noqa: E402


def _png(w, h):
    im = Image.new("RGB", (w, h), (250, 250, 250))
    ImageDraw.Draw(im).ellipse([w * 0.3, h * 0.3, w * 0.7, h * 0.7], fill=(120, 80, 60))
    b = io.BytesIO()
    im.save(b, "PNG")
    return b.getvalue()


@pytest.fixture
def palsu(monkeypatch):
    panggil = []

    def f(nama):
        def ambil(prompt, w, h, seed, k):
            panggil.append((nama, prompt, w, h, seed))
            return _png(w // 4, h // 4)
        return ambil

    monkeypatch.setattr(g, "PENYEDIA", {k: f(k) for k in ("pollinations", "huggingface", "cloudflare")})
    monkeypatch.setattr(g, "keys", lambda: {})
    return panggil


@pytest.mark.parametrize("prompt", ["foto Prabowo pakai dasi", "Pikachu as a banker", "logo PDIP di jas"])
def test_prompt_orang_nyata_merek_ditolak(prompt):
    assert g.periksa_prompt(prompt)


def test_prompt_metafora_boleh():
    assert g.periksa_prompt("a fat rat wearing a business suit and red necktie") is None


def test_buat_mencatat_asal_usul_dan_watermark(tmp_path, palsu):
    hasil = g.buat("a fat rat wearing a necktie", nama="tikus berdasi", gaya="flat", jumlah=2, ke=str(tmp_path))
    assert [p.split("/")[-1] for p in hasil] == ["tikus-berdasi-1.png", "tikus-berdasi-2.png"]
    m = json.load(open(hasil[0][:-4] + ".json"))
    assert m["ai"] and m["penyedia"] == "pollinations" and m["watermark"] is True
    assert "flat vector" in m["prompt_lengkap"] and m["seed"] + 1 == json.load(open(hasil[1][:-4] + ".json"))["seed"]
    assert (tmp_path / "tikus-berdasi-lembar.jpg").exists()
    assert palsu[0][2:4] == (768, 1344)


def test_urutan_penyedia_utamakan_yang_berkunci():
    assert g.urutan_penyedia("auto", {"HF_TOKEN": "x"})[0] == "huggingface"
    assert g.urutan_penyedia("auto", {})[0] == "pollinations"
    assert g.urutan_penyedia("cloudflare", {})[0] == "cloudflare"
    assert not g.ber_watermark("pollinations", {"POLLINATIONS_TOKEN": "t"}) and g.ber_watermark("pollinations", {})


def test_potong_latar_transparan():
    im = g.potong_latar(Image.open(io.BytesIO(_png(200, 200))))
    assert im.mode == "RGBA" and im.getpixel((2, 2))[3] == 0 and im.getpixel((100, 100))[3] == 255


def test_qc_nalarka_tolak_gambar_ber_watermark():
    ai = [{"file": "a.png", "penyedia": "pollinations", "watermark": True}, {"file": "b.png", "penyedia": "huggingface", "watermark": False}]
    m = n.masalah_watermark(ai)
    assert len(m) == 1 and "a.png" in m[0] and "b.png" not in m[0]
    assert n.masalah_watermark([]) == []


def test_teks_kredit(tmp_path, palsu, monkeypatch):
    g.buat("a fat rat", nama="r", ke=str(tmp_path))
    assert "AI" in g.teks_kredit(str(tmp_path))
