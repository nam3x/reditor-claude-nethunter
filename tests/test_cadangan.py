import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "cadangan"))
import groq_cadangan as g  # noqa: E402


def test_parse_sse_gabung_potongan():
    baris = [
        b'data: {"choices":[{"delta":{"role":"assistant"}}]}',
        b"",
        b'data: {"choices":[{"delta":{"content":"Halo "}}]}',
        b": keep-alive",
        b'data: {"choices":[{"delta":{"content":"Cetakinds"}}]}',
        b"data: [DONE]",
        b'data: {"choices":[{"delta":{"content":"tidak ikut"}}]}',
    ]
    assert "".join(g.parse_sse(baris)) == "Halo Cetakinds"


def test_kunci_dari_file(tmp_path, monkeypatch):
    f = tmp_path / "keys"
    f.write_text("# komentar\nPIXABAY_KEY=abc\nGROQ_KEY='gsk_123'\n")
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.setattr(g, "KEYS_FILE", str(f))
    assert g.baca_kunci() == "gsk_123"


def test_kunci_env_didahulukan(monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "gsk_env")
    assert g.baca_kunci() == "gsk_env"


def test_tanpa_kunci_keluar(tmp_path, monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.setattr(g, "KEYS_FILE", str(tmp_path / "tidak-ada"))
    with pytest.raises(SystemExit):
        g.baca_kunci()


@pytest.mark.parametrize("agen", sorted(g.AGEN))
def test_peran_agen_dari_tim_agen(agen):
    sp = g.system_prompt(agen)
    assert "Aturan bersama" in sp and f"agen {g.AGEN[agen]}" in sp
    assert len(sp) > len(g.DASAR) + 200  # bagian peran benar-benar terambil


def test_naskah_bawa_aturan_berhenti():
    assert "Berhenti" in g.system_prompt("naskah")
