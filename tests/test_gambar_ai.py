"""Gambar dari teks lewat Hermes saja: prompt tersusun, hasil dicari dari keluaran Hermes, cek lokal, juri & ulang otomatis."""
import json
import os

import pytest

pytest.importorskip("PIL")
from PIL import Image, ImageDraw  # noqa: E402

import gambar_ai as g  # noqa: E402
import nalarka as n  # noqa: E402


def _gambar(path, w=900, h=1600, polos=False):
    im = Image.new("RGB", (w, h), (240, 236, 228))
    if not polos:
        d = ImageDraw.Draw(im)
        d.ellipse([w * 0.25, h * 0.3, w * 0.75, h * 0.7], fill=(110, 90, 80))
        d.rectangle([w * 0.4, h * 0.5, w * 0.6, h * 0.65], fill=(200, 30, 40))
    im.save(path)
    return path


class HermesPalsu:
    """Meniru `hermes chat -Q -q`: panggilan buat -> MEDIA:<path>, panggilan juri (--image) -> JSON skor bergiliran."""

    def __init__(self, tmp, skor=None, ukuran=(900, 1600), polos=False, tanpa_media=False):
        self.tmp, self.skor, self.ukuran, self.polos, self.tanpa_media = tmp, list(skor or []), ukuran, polos, tanpa_media
        self.prompt_buat, self.n = [], 0

    def __call__(self, prompt, gambar=None, timeout=480):
        if gambar:
            s = self.skor.pop(0) if self.skor else None
            return 0, ("Here is my review:\n" + json.dumps(s)) if s else "I cannot see images."
        self.prompt_buat.append(prompt)
        self.n += 1
        if self.tanpa_media:
            return 1, "error: image provider not configured"
        p = _gambar(str(self.tmp / f"hermes-{self.n}.png"), *self.ukuran, polos=self.polos)
        return 0, f"Done.\nMEDIA:{p}\n"


def test_susun_prompt_lengkap():
    p = g.susun_prompt("a fat rat wearing a red necktie", "flat", "9:16")
    assert p.startswith("a fat rat wearing a red necktie, ")
    assert "flat vector" in p and "vertical composition" in p and "no watermark" in p and "no text" in p
    assert "white background" in g.susun_prompt("a rat", "editorial", "1:1", potong=True)


@pytest.mark.parametrize("prompt", ["foto Prabowo pakai dasi", "Pikachu as a banker", "logo PDIP di jas"])
def test_prompt_orang_nyata_merek_ditolak(prompt):
    assert g.periksa_prompt(prompt)


def test_metafora_tikus_berdasi_boleh():
    assert g.periksa_prompt("a fat rat wearing a business suit and red necktie") is None
    assert g.tampak_indonesia("tikus berdasi duduk di kursi") and not g.tampak_indonesia("a fat rat in a suit")


def test_cari_hasil_dari_berbagai_bentuk(tmp_path):
    f = _gambar(str(tmp_path / "x.png"))
    assert g.cari_hasil(f"ok MEDIA:{f}", 0) == f
    assert g.cari_hasil(f"saved to {f}.", 0) == f
    assert g.cari_hasil("MEDIA:https://cdn.example/x.png", 0) == "https://cdn.example/x.png"


def test_buat_lulus_juri_pertama(tmp_path):
    h = HermesPalsu(tmp_path, skor=[{"cocok": 9, "kualitas": 8, "teks_atau_watermark": False, "cacat": [], "perbaikan": ""}])
    hasil = g.buat("a fat rat wearing a red necktie", nama="tikus berdasi", ke=str(tmp_path / "ai"), jalankan=h)
    assert [os.path.basename(x) for x in hasil] == ["tikus-berdasi-1.png"]
    m = json.load(open(hasil[0][:-4] + ".json"))
    assert m["penyedia"] == "hermes" and m["lulus_juri"] and not m["watermark"] and len(m["riwayat"]) == 1
    assert "aspect_ratio: portrait" in h.prompt_buat[0] and "image_generate" in h.prompt_buat[0]
    w, hh = Image.open(hasil[0]).size
    assert abs(w / hh - 9 / 16) < 0.01


def test_juri_jelek_diulang_dengan_perbaikan(tmp_path):
    h = HermesPalsu(tmp_path, skor=[
        {"cocok": 4, "kualitas": 8, "teks_atau_watermark": False, "cacat": ["no necktie"], "perbaikan": "clearly visible red necktie"},
        {"cocok": 9, "kualitas": 8, "teks_atau_watermark": False, "cacat": [], "perbaikan": ""}])
    hasil = g.buat("a fat rat wearing a red necktie", nama="r", ke=str(tmp_path / "ai"), jalankan=h)
    m = json.load(open(hasil[0][:-4] + ".json"))
    assert len(h.prompt_buat) == 2 and "clearly visible red necktie" in h.prompt_buat[1]
    assert m["juri"]["cocok"] == 9 and m["lulus_juri"]
    assert not [f for f in os.listdir(tmp_path / "ai") if ".coba" in f]  # file sementara dibersihkan


def test_teks_watermark_menurut_juri_ditandai(tmp_path):
    jelek = {"cocok": 9, "kualitas": 9, "teks_atau_watermark": True, "cacat": ["watermark"], "perbaikan": "no watermark"}
    h = HermesPalsu(tmp_path, skor=[jelek, jelek])
    hasil = g.buat("a fat rat", nama="r", coba=2, ke=str(tmp_path / "ai"), jalankan=h)
    m = json.load(open(hasil[0][:-4] + ".json"))
    assert m["watermark"] is True
    assert n.masalah_watermark([{"file": hasil[0], "watermark": m["watermark"]}])


def test_cek_lokal_tolak_kecil_dan_polos(tmp_path):
    assert g.rapikan_lokal(_gambar(str(tmp_path / "k.png"), 300, 500), "9:16")[0] is False
    assert g.rapikan_lokal(_gambar(str(tmp_path / "p.png"), polos=True), "9:16")[0] is False
    ok, cat = g.rapikan_lokal(_gambar(str(tmp_path / "s.png"), 1024, 1024), "9:16")
    assert ok and "dipotong" in cat and abs(Image.open(tmp_path / "s.png").width / Image.open(tmp_path / "s.png").height - 9 / 16) < 0.01


def test_tanpa_juri_tetap_jalan_dan_tercatat(tmp_path):
    h = HermesPalsu(tmp_path, skor=[])  # model Hermes tidak bisa membaca gambar
    hasil = g.buat("a fat rat", nama="r", ke=str(tmp_path / "ai"), jalankan=h)
    m = json.load(open(hasil[0][:-4] + ".json"))
    assert m["juri"] is None and m["lulus_juri"] is False


def test_hermes_gagal_pesan_jelas(tmp_path):
    with pytest.raises(SystemExit) as e:
        g.buat("a fat rat", nama="r", coba=2, ke=str(tmp_path / "ai"), jalankan=HermesPalsu(tmp_path, tanpa_media=True))
    assert "reditor gambar cek" in str(e.value)


def test_potong_latar_transparan(tmp_path):
    im = g.potong_latar(Image.open(_gambar(str(tmp_path / "c.png"), 600, 600)))
    assert im.mode == "RGBA" and im.getpixel((2, 2))[3] == 0 and im.getpixel((300, 300))[3] == 255


def test_perintah_siapkan_arah_9router():
    c = g.perintah_siapkan("http://127.0.0.1:20128", "gemini/gemini-image")
    flat = [" ".join(x[1:]) for x in c]
    assert "config set image_gen.provider openai" in flat
    assert "config set image_gen.openai.base_url http://127.0.0.1:20128/v1" in flat
    assert "config set image_gen.openai.key_env NINEROUTER_KEY" in flat


def test_kredit(tmp_path):
    h = HermesPalsu(tmp_path, skor=[{"cocok": 9, "kualitas": 9}])
    g.buat("a fat rat", nama="r", ke=str(tmp_path / "ai"), jalankan=h)
    assert "Hermes" in g.teks_kredit(str(tmp_path / "ai"))


def test_token_tidak_dikirim_ke_luar(monkeypatch, tmp_path):
    monkeypatch.setenv("HOME", str(tmp_path))
    monkeypatch.delenv("NINEROUTER_URL", raising=False)
    monkeypatch.delenv("NINEROUTER_KEY", raising=False)
    monkeypatch.setenv("ANTHROPIC_BASE_URL", "https://api.anthropic.com")
    monkeypatch.setenv("ANTHROPIC_AUTH_TOKEN", "rahasia")
    url, kunci = g.url_9router()
    assert url == "http://127.0.0.1:20128" and kunci == ""
    monkeypatch.setenv("ANTHROPIC_BASE_URL", "http://127.0.0.1:20128/v1")
    assert g.url_9router() == ("http://127.0.0.1:20128", "rahasia")
    monkeypatch.setenv("NINEROUTER_URL", "https://contoh.com")
    assert g.model_9router()[0] is None
