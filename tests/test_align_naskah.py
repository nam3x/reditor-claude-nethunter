import pytest
from align_naskah import align, naskah_words


def _tr(words):
    return {"segments": [{"words": [{"word": w, "start": s, "end": e} for w, s, e in words]}]}


def test_naskah_words_abaikan_arahan_dan_bagian_lain():
    teks = "judul\nTEKS VO\n[arahan kamera]\nHalo dunia\n---\nini tes\nCATATAN LOOP\nabaikan"
    assert naskah_words(teks) == ["Halo", "dunia", "ini", "tes"]


def test_align_kata_sama_persis():
    hasil, n, t = align("halo dunia", _tr([("Halo", 0.0, 0.5), ("dunia", 0.5, 1.0)]), fps=30, tail=0)
    assert (n, t) == (2, 2)
    assert [w["s"] for w in hasil["words"]] == [0, 15]
    assert hasil["total"] == 30


def test_align_ejaan_beda_tetap_berurutan():
    hasil, _, _ = align("Indomie goreng", _tr([("indo", 0.0, 0.4), ("mi", 0.4, 0.6), ("goreng", 0.6, 1.0)]))
    s = [w["s"] for w in hasil["words"]]
    assert s == sorted(s)


def test_align_input_kosong_error():
    with pytest.raises(ValueError):
        align("", _tr([("a", 0, 1)]))
