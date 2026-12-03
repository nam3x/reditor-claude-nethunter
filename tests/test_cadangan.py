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


# --- reditor riset ---------------------------------------------------------
import groq_riset as gr  # noqa: E402

CONTOH = """## Ringkasan
Harga kertas naik karena pulp.【1†L2-L4】

## Temuan
- Harga pulp naik 12% [sumber: https://contoh.id/pulp-2026].
- Impor turun [sumber: https://bps.go.id/a?b=1]

## Belum pasti
-

## Prompt untuk Claude
```text
Agen Ide: buat 5 ide video harga kertas.
```
"""


def test_slugify():
    assert gr.slugify("Ide video: Harga Kertas NAIK!") == "ide-video-harga-kertas-naik"
    assert gr.slugify("!!!") == "riset"


def test_kumpulkan_url_unik_dan_bersih():
    alat = [{"type": "browser_search", "output": "lihat https://bps.go.id/a?b=1 dan https://x.org/y."}]
    urls = gr.kumpulkan_url(CONTOH, alat)
    assert urls == ["https://contoh.id/pulp-2026", "https://bps.go.id/a?b=1", "https://x.org/y"]


def test_ambil_prompt_dari_blok_kode():
    assert gr.ambil_prompt(CONTOH) == "Agen Ide: buat 5 ide video harga kertas."


def test_tanda_kutip_groq_dibuang():
    assert "【" not in gr.CITE_RE.sub("", CONTOH)


def test_bungkus_prompt_wajib_verifikasi():
    p = gr.bungkus_prompt("Agen Ide: buat ide.", "naskah/riset/x.md", "ide")
    assert "naskah/riset/x.md" in p and "BELUM DIVERIFIKASI" in p and "buka URL" in p
    assert "agen Ide" in p and p.rstrip().endswith("Agen Ide: buat ide.")


def test_kirim_slug_tidak_ada(tmp_path, monkeypatch):
    monkeypatch.setattr(gr, "RISET_DIR", str(tmp_path))
    with pytest.raises(SystemExit):
        gr.cari_slug("tidak-ada")


def test_riset_ujung_ke_ujung_tanpa_jaringan(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(gr, "RISET_DIR", str(tmp_path))
    monkeypatch.setenv("GROQ_API_KEY", "gsk_x")
    monkeypatch.setattr(gr, "panggil_groq", lambda *a: (CONTOH, [{"output": "https://x.org/y"}], {"total_tokens": 9}))
    gr.main(["harga kertas naik", "--agen", "ide", "--slug", "kertas"])
    md = (tmp_path / "kertas.md").read_text()
    assert "BELUM DIVERIFIKASI" in md and "- https://x.org/y" in md and "【" not in md
    assert "Agen Ide: buat 5 ide" in (tmp_path / "kertas.prompt.txt").read_text()
    gr.main(["kirim", "kertas", "--cetak"])
    assert "naskah/riset/kertas.md" not in capsys.readouterr().err
