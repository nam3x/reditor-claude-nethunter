"""Tes penilaian QC keterbacaan tulisan adegan kartun-3d (gaya.nilai_teks). Tanpa browser: sampel dibuat tangan."""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "editor", "gaya"))
import gaya as G  # noqa: E402


def _t(label, terlihat=1.0, huruf=30.0, y=1000, di=1.0, wajib=True, latar=False, hadap=True):
    return {"label": label, "wajib": wajib, "latar": latar, "diBingkai": di, "terlihat": terlihat,
            "hurufPx": huruf, "yPx": y, "menghadap": hadap}


def _sampel(shot, teks, n=6, t0=0.0):
    return [{"t": t0 + i * 0.5, "shot": shot, "teks": [dict(x) for x in teks]} for i in range(n)]


def test_tanpa_tulisan_bertanda_tidak_dinilai():
    r = G.nilai_teks(_sampel(0, []))
    assert r == {"dipakai": False, "lulus": True, "shot": [], "masalah": [], "peringatan": []}


def test_dua_tulisan_terbaca_lulus():
    r = G.nilai_teks(_sampel(0, [_t("papan proyek"), _t("rambu helm")]))
    assert r["lulus"] and r["shot"][0]["terbaca"] == ["papan proyek", "rambu helm"]


def test_kurang_dari_dua_tulisan_gagal():
    r = G.nilai_teks(_sampel(0, [_t("warung")]))
    assert not r["lulus"]
    assert any("hanya 1 tulisan terbaca" in m for m in r["masalah"])


def test_tulisan_tertutup_disebut_tertutup():
    r = G.nilai_teks(_sampel(0, [_t("a"), _t("b"), _t("rambu kerja", terlihat=0.2)]))
    assert not r["lulus"]
    assert any("'rambu kerja' tertutup" in m for m in r["masalah"])


def test_huruf_kecil_disebut_kecil_dengan_angka():
    r = G.nilai_teks(_sampel(0, [_t("a"), _t("b"), _t("pintu", huruf=15.0)]))
    assert any("'pintu' hurufnya terlalu kecil (maks 15.0 px < 22 px)" in m for m in r["masalah"])


def test_terpotong_bingkai_disebut_sebagian():
    r = G.nilai_teks(_sampel(0, [_t("a"), _t("b"), _t("papan", terlihat=0.7)]))
    assert any("'papan' hanya sebagian terlihat" in m for m in r["masalah"])


def test_ambang_terlihat_90_persen():
    # 13 dari 15 titik (0,87) belum dianggap terbaca: huruf terakhir bisa tertutup kepala tokoh
    r = G.nilai_teks(_sampel(0, [_t("a"), _t("rambu", terlihat=13 / 15)]))
    assert r["shot"][0]["terbaca"] == ["a"] and not r["lulus"]


def test_latar_boleh_tertutup_tapi_dihitung_bila_terbaca():
    r = G.nilai_teks(_sampel(0, [_t("a"), _t("ruko 1", latar=True), _t("ruko 2", latar=True, terlihat=0.1)]))
    assert r["lulus"] and r["shot"][0]["terbaca"] == ["a", "ruko 1"]


def test_tidak_wajib_tidak_dihitung_dan_tidak_dihukum():
    r = G.nilai_teks(_sampel(0, [_t("a"), _t("b"), _t("pelat", huruf=5.0, wajib=False)]))
    assert r["lulus"] and "pelat" not in r["shot"][0]["terbaca"]


def test_membelakangi_kamera_tidak_tampil():
    r = G.nilai_teks(_sampel(0, [_t("a"), _t("b"), _t("belakang", terlihat=0.0, hadap=False)]))
    assert r["lulus"]


def test_harus_terbaca_cukup_lama():
    # shot 3 dtk (6 sampel): butuh terbaca >= 1 dtk (2 sampel); terbaca sekejap (1 sampel) tidak cukup
    s = _sampel(0, [_t("a"), _t("b")])
    s[0]["teks"].append(_t("kilat"))
    for x in s[1:]:
        x["teks"].append(_t("kilat", terlihat=0.3))
    r = G.nilai_teks(s)
    assert "kilat" not in r["shot"][0]["terbaca"]
    assert any("'kilat' tertutup" in m for m in r["masalah"])


def test_shot_pendek_butuh_setengah_durasi():
    s = _sampel(0, [_t("a"), _t("b")], n=2)   # shot 1 dtk -> cukup 1 sampel (0,5 dtk)
    assert G.nilai_teks(s)["lulus"]


def test_kecuali_shot_dan_zona_atas():
    s = _sampel(0, [_t("a"), _t("b", y=300)]) + _sampel(1, [_t("cta")], t0=3)
    r = G.nilai_teks(s, kecuali=(1,))
    assert r["lulus"] and r["shot"][1]["bebas"]
    assert any("'b' di sepertiga atas" in m for m in r["peringatan"])


def test_produksi_membaca_laporan_teks():
    # kunci QC produksi memakai nama tetap supaya muncul di qc.json & WebUI
    src = open(os.path.join(ROOT, "editor", "produksi.py")).read()
    assert '"teks_adegan_terbaca"' in src and "teks-qc" in src
