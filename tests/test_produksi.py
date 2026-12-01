"""Tes fungsi murni & QC di editor/produksi.py (tanpa Remotion)."""
import json
import shutil
import subprocess

import pytest

import produksi as P

FFMPEG = shutil.which("ffmpeg") and shutil.which("ffprobe")
butuh_ffmpeg = pytest.mark.skipif(not FFMPEG, reason="ffmpeg/ffprobe tidak ada")


# ------------------------------------------------------------------ sha (kunci cache)
def test_sha_stabil_dan_peka_isi(tmp_path):
    a = tmp_path / "a.txt"
    a.write_text("satu")
    h1 = P.sha([str(a)])
    assert h1 == P.sha([str(a)]) and len(h1) == 20
    a.write_text("dua")
    assert P.sha([str(a)]) != h1


def test_sha_folder_rekursif_dan_extra(tmp_path):
    (tmp_path / "sub").mkdir()
    (tmp_path / "sub" / "x.json").write_text("{}")
    h = P.sha([str(tmp_path)])
    assert h != P.sha([str(tmp_path)], extra="beda")
    (tmp_path / "sub" / "y.json").write_text("{}")
    assert P.sha([str(tmp_path)]) != h


def test_sha_abaikan_path_tidak_ada(tmp_path):
    assert P.sha([str(tmp_path / "tidak-ada")]) == P.sha([])


# ------------------------------------------------------------------ tempo VO
def test_tempo_kata_per_detik():
    tr = {"segments": [{"words": [{"start": 0.0, "end": 0.5}, {"start": 0.5, "end": 1.0}]},
                       {"words": [{"start": 1.0, "end": 1.5}, {"start": 1.5, "end": 2.0}]}]}
    assert P.tempo(tr) == pytest.approx(2.0)


def test_tempo_transkrip_kosong():
    assert P.tempo({"segments": []}) == 0


# ------------------------------------------------------------------ concurrency
def test_concurrency_env_menang(monkeypatch):
    monkeypatch.setenv("REDITOR_CONCURRENCY", "3")
    assert P.auto_concurrency() == 3


def test_concurrency_dalam_batas(monkeypatch):
    monkeypatch.delenv("REDITOR_CONCURRENCY", raising=False)
    assert 1 <= P.auto_concurrency() <= 4


# ------------------------------------------------------------------ status untuk WebUI
def test_status_ditulis_atomik(tmp_path, monkeypatch):
    monkeypatch.setattr(P, "STATUS", str(tmp_path))
    monkeypatch.setattr(P, "SLUG", "uji")
    monkeypatch.setattr(P, "STATE", {})
    P.status(stage="render", persen=42)
    d = json.loads((tmp_path / "uji.json").read_text())
    assert d["stage"] == "render" and d["persen"] == 42 and "updated" in d
    assert not (tmp_path / "uji.json.tmp").exists()


def test_status_tanpa_slug_tidak_menulis(tmp_path, monkeypatch):
    monkeypatch.setattr(P, "STATUS", str(tmp_path))
    monkeypatch.setattr(P, "SLUG", None)
    monkeypatch.setattr(P, "STATE", {})
    P.status(stage="x")
    assert list(tmp_path.iterdir()) == []


def test_sh_gagal_keluar_nonzero(tmp_path, monkeypatch):
    monkeypatch.setattr(P, "SLUG", None)
    with pytest.raises(SystemExit) as e:
        P.sh(["sh", "-c", "echo gagal; exit 7"], cwd=str(tmp_path), quiet=True)
    assert e.value.code == 1


# ------------------------------------------------------------------ probe & ritme visual (QC)
def _video(path, src, dur):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"{src}:s=108x192:r=10:d={dur}",
                    "-pix_fmt", "yuv420p", path], check=True)


@butuh_ffmpeg
def test_probe_baca_resolusi(tmp_path):
    v = str(tmp_path / "v.mp4")
    _video(v, "color=c=black", 2)
    s = [x for x in P.probe(v)["streams"] if x["codec_type"] == "video"][0]
    assert (s["width"], s["height"]) == (108, 192)


@butuh_ffmpeg
def test_ritme_video_diam_terdeteksi(tmp_path):
    v = str(tmp_path / "diam.mp4")
    _video(v, "color=c=gray", 6)
    r = P.visual_rhythm(v, None, 6.0, max_static=2.5)
    assert r["perubahanVisual"] == 0
    assert r["diamTerlamaDtk"] >= 5


@butuh_ffmpeg
def test_ritme_ganti_adegan_terhitung(tmp_path):
    # hitam/putih bergantian tiap 1 dtk -> banyak peristiwa, tidak ada rentang diam
    v = str(tmp_path / "kedip.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=black:s=108x192:r=10:d=6",
                    "-vf", "geq=lum='if(lt(mod(T\\,2)\\,1)\\,16\\,235)':cb=128:cr=128", "-pix_fmt", "yuv420p", v], check=True)
    r = P.visual_rhythm(v, None, 6.0, max_static=2.5)
    assert r["perubahanVisual"] >= 3
    assert r["rentangDiam"] == []
