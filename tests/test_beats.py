import numpy as np
from beats import estimate_period, track_beats


def _env(period, n=600):
    env = np.zeros(n)
    env[::period] = 1.0
    return env


def test_estimate_period_klik_teratur():
    fps = 43.0  # SR/HOP
    p = estimate_period(_env(22), fps)  # ~117 BPM
    assert abs(p - 22) < 1.0


def test_track_beats_jarak_konsisten():
    beats = track_beats(_env(20), 20.0)
    gaps = np.diff(beats)
    assert len(beats) > 10
    assert np.all(np.abs(gaps - 20) <= 1)
