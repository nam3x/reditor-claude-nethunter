"""Tes mixer audio: fungsi analisis + satu mix ujung-ke-ujung dengan audio sintetis."""
import json
import os
import shutil
import subprocess
import sys

import numpy as np
import pytest

import mix_audio as M

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
butuh_ffmpeg = pytest.mark.skipif(not shutil.which("ffmpeg"), reason="ffmpeg tidak ada")


def test_win_db_sinus_penuh_sekitar_min3db():
    t = np.arange(M.SR) / M.SR
    x = np.sin(2 * np.pi * 440 * t).astype(np.float32)
    assert np.allclose(M.win_db(x), -3.01, atol=0.05)


def test_win_db_sinyal_terlalu_pendek():
    assert M.win_db(np.zeros(10, np.float32)).tolist() == [-120.0]


def test_speech_mask_dari_transkrip(tmp_path):
    tr = tmp_path / "t.json"
    tr.write_text(json.dumps({"segments": [{"words": [{"start": 0.2, "end": 0.45}]}]}))
    m = M.speech_mask(10, str(tr), np.zeros(10))
    assert m.tolist() == [False, False, True, True, True] + [False] * 5


def test_speech_mask_tanpa_transkrip_pakai_level():
    db = np.array([-80, -80, -10, -12, -80, -11], float)
    assert M.speech_mask(6, None, db).tolist() == [False, False, True, True, False, True]


def _gen(path, expr, dur, extra_af=""):
    af = f",{extra_af}" if extra_af else ""
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"{expr}:d={dur}", "-af", f"aformat=sample_rates=48000{af}",
                    path], check=True)


@butuh_ffmpeg
def test_loud_baca_ebur128(tmp_path):
    p = str(tmp_path / "s.wav")
    # sine lavfi beramplitudo 1/8 (-18 dBFS) -> -20 dB lagi -> ~-41 LUFS
    _gen(p, "sine=f=1000:r=48000", 4, "volume=-20dB")
    L = M.loud(p)
    assert L["I"] == pytest.approx(-41, abs=1.5)
    assert L["TP"] == pytest.approx(-38, abs=1.0)


@butuh_ffmpeg
def test_build_sfx_durasi_tetap(tmp_path):
    out = str(tmp_path / "sfx.wav")
    M.build_sfx([{"t": 0.5, "file": "VFX/sfx/pop.wav"}, {"t": 1.5, "file": "VFX/sfx/click.wav", "gain": -20}], 3.0, out, ROOT)
    n = len(M.pcm_bytes(out))
    assert abs(n / M.SR - 3.0) < 0.05


@butuh_ffmpeg
def test_build_sfx_file_hilang_gagal(tmp_path):
    with pytest.raises(SystemExit):
        M.build_sfx([{"t": 0, "file": "tidak/ada.wav"}], 1.0, str(tmp_path / "x.wav"), ROOT)


@butuh_ffmpeg
def test_mix_ujung_ke_ujung_memenuhi_standar(tmp_path):
    D = 8
    vo, mus, out, rep, tr = (str(tmp_path / n) for n in ("vo.wav", "mus.wav", "mix.wav", "qc.json", "tr.json"))
    # "VO": derau pita bicara, bicara 1,2 dtk lalu jeda 0,8 dtk
    _gen(vo, "anoisesrc=r=48000:c=pink:a=0.5", D, "bandpass=f=1500:w=2500,volume='if(lt(mod(t,2),1.2),1,0)':eval=frame")
    # "musik": akor sinus rendah
    _gen(mus, "sine=f=220:r=48000", D, "volume=-12dB")
    words = [{"word": "x", "start": s + 0.05, "end": s + 1.15} for s in range(0, D, 2)]
    with open(tr, "w") as f:
        json.dump({"segments": [{"words": words}]}, f)
    p = subprocess.run([sys.executable, os.path.join(ROOT, "editor", "mix_audio.py"), "--vo", vo, "--music", mus,
                        "--dur", str(D), "--transcript", tr, "--out", out, "--report", rep], capture_output=True, text=True)
    assert p.returncode in (0, 3), p.stdout + p.stderr
    r = json.load(open(rep))
    assert r["lulus"]["loudness_-14"], r["master"]
    assert r["lulus"]["true_peak_<=-1"], r["master"]
    assert r["lulus"]["vo_jelas_di_atas_musik"], r["music"]
    assert abs(len(M.pcm_bytes(out)) / M.SR - D) < 0.1


@butuh_ffmpeg
def test_mix_tanpa_musik(tmp_path):
    D = 3
    vo, out, rep = (str(tmp_path / n) for n in ("vo.wav", "mix.wav", "qc.json"))
    _gen(vo, "anoisesrc=r=48000:c=pink:a=0.5", D, "bandpass=f=1500:w=2500")
    p = subprocess.run([sys.executable, os.path.join(ROOT, "editor", "mix_audio.py"), "--vo", vo,
                        "--dur", str(D), "--out", out, "--report", rep], capture_output=True, text=True)
    assert p.returncode == 0, p.stdout + p.stderr
    r = json.load(open(rep))
    assert "music" not in r and all(r["lulus"].values())
