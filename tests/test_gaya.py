"""Tes pustaka gaya animasi (editor/gaya/gaya.py): kalimat, skor, keputusan kombinasi, estimasi render. Tanpa browser."""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "editor", "gaya"))
import gaya as G  # noqa: E402


def _plan(teks, **kw):
    words = teks.split()
    sents = G.sentences(words)
    times, real = G.sentence_times(None, sents, len(words))
    assert not real
    return G.rekomendasi(sents, times, **kw)


def test_kalimat_dipisah_tanda_akhir():
    s = G.sentences("Kok bisa? Ternyata begitu. Ini akhir".split())
    assert [t for _, _, t in s] == ["Kok bisa?", "Ternyata begitu.", "Ini akhir"]


def test_naskah_umum_satu_gaya_tanpa_kombinasi():
    utama, _, segs = _plan("Kamu pernah merasa HP getar padahal tidak ada notifikasi? Ternyata otak kita yang salah tangkap. "
                           "Ini terjadi pada banyak orang setiap hari.")
    assert utama == "kartun-cerah"
    assert len({s["gaya"] for s in segs}) == 1


def test_bagian_rute_yang_panjang_jadi_kombinasi():
    utama, _, segs = _plan(
        "Kamu pernah lewat stasiun ini setiap hari? Ternyata di sinilah titik nol kereta kita dimulai. "
        "Dari stasiun ini rute menuju kota sebelah berjarak tiga kilometer lewat jalan raya, perjalanan sembilan menit ke tujuan berikutnya di peta lama. "
        "Bayangkan kamu berdiri di sana sekarang.")
    gs = [s["gaya"] for s in segs]
    assert "peta-rute" in gs and utama in gs
    assert len(segs) == 3


def test_bagian_sekunder_pendek_dilebur_ke_gaya_utama():
    _, _, segs = _plan("Kamu pasti pernah lihat ini. Rute peta jarak. Ternyata jawabannya sederhana sekali kalau kita lihat dari dekat.")
    assert {s["gaya"] for s in segs} == {"kartun-cerah"}
    assert segs[0]["kalimat"] == [1, 3]


def test_sisipan_tidak_pernah_jadi_pembawa():
    utama, _, segs = _plan("Layar HP terdiri dari banyak lapisan dan komponen. Baterai, chip, prosesor dan kamera ada di bagian dalam. "
                           "Casing dan kaca melindungi semua komponen itu.")
    assert utama == "kartun-cerah"                       # templat 4 dtk tidak membawa seluruh cerita
    assert any(s["gaya"] == "urai-lapisan" for s in segs)


def test_pembawa_3d_bila_naskah_uji_fisik():
    utama, _, _ = _plan("Peluru menghantam zirah lalu retak dan penyok. Benturan itu membuat logam remuk karena tekanan. "
                        "Pedang dipukul ke zirah rantai, tidak tembus tapi bengkok. Kamu kira itu aman?")
    assert utama == "kartun-3d"


def test_sisipan_panjang_dipecah_jadi_beberapa_spek():
    assert G.instances("garis-grafik", 5.5) == 1
    assert G.instances("garis-grafik", 7.0) == 2
    assert G.instances("kartun-3d", 30) == 1


def test_maksimal_tiga_gaya():
    teks = ("Rute perjalanan menuju lokasi stasiun berjarak jauh di peta kota. " * 2 +
            "Harga naik lima puluh persen menjadi dua juta dalam setahun, pertumbuhan data rekor. " * 2 +
            "Planet bumi, bulan dan matahari punya orbit dan diameter berbeda di tata surya. " * 2 +
            "Peluru menghantam zirah lalu retak, pecah, dan penyok karena tekanan. " * 2)
    _, _, segs = _plan(teks, maks_gaya=3)
    assert len({s["gaya"] for s in segs}) <= 3


def test_segmen_bersambung_tanpa_celah():
    _, rows, segs = _plan("Kamu tahu? Rute perjalanan menuju lokasi stasiun di peta kota berjarak tiga kilometer lewat jalan raya. Selesai.")
    assert segs[0]["kalimat"][0] == 1 and segs[-1]["kalimat"][1] == len(rows)
    for x, y in zip(segs, segs[1:]):
        assert y["kalimat"][0] == x["kalimat"][1] + 1


def test_durasi_alami_template():
    assert G.natural("garis-grafik", {}) == 4.0
    assert abs(G.natural("garis-cabang", {"depth": 9}) - (0.3 + 8 * 0.25 + 0.27 + 1.43)) < 1e-9
    assert G.natural("kartun-3d", {}) == 0


def test_estimasi_template_hanya_frame_animasi():
    seg_pendek = [{"gaya": "garis-grafik", "a": 0, "b": 5.0}]
    seg_panjang = [{"gaya": "garis-grafik", "a": 0, "b": 5.9}]
    _, r1 = G.estimasi(seg_pendek)
    _, r2 = G.estimasi(seg_panjang)
    assert r1[0]["frame"] == r2[0]["frame"] == 120          # 4 dtk animasi, sisanya ditahan
    _, r3 = G.estimasi([{"gaya": "kartun-3d", "a": 0, "b": 5.0}])
    assert r3[0]["frame"] == 150                             # adegan-kode: seluruh durasi dirender


def test_katalog_lengkap_dan_berkas_ada():
    for gid, K in G.KATALOG.items():
        assert K["dimensi"] in ("2d", "2.5d", "3d", "rute"), gid
        if K["mesin"] == "hf":
            assert os.path.exists(os.path.join(G.HERE, "templates", K["templat"] + ".html")), gid
        if K["mesin"] in ("renderAt", "frame"):
            assert os.path.isdir(os.path.join(G.HERE, "engine", K["engine"])), gid
    assert len([k for k in G.KATALOG if k != "remotion-kit"]) == 10


def test_cta_window_kalimat_ajakan_terakhir():
    words = "Halo semua. Ini isinya. Pencet tombol ikuti buat tambah wawasan.".split()
    sents = G.sentences(words)
    times = [(0.0, 1.0), (1.0, 3.0), (3.0, 6.0)]
    assert G.cta_window(None, sents, times, 6.4) == {"a": 3.0, "b": 6.4}
    assert G.cta_window(2, sents, times, 6.4) == {"a": 1.0, "b": 6.4}
    assert G.cta_window(False, sents, times, 6.4) is None
    assert G.cta_window(None, sents[:2], times[:2], 3.0) is None
