#!/usr/bin/env python3
"""Aset suara prosedural "HP 128GB" (numpy, bebas lisensi, tanpa unduhan) -> studio/public/hp128/
Identitas: D minor (penasaran) -> D mayor saat loop ditutup. Motif 3 nada naik menggantung (D-F-A) dibuka di hook,
diselesaikan (D-F#-A-D) di payoff. Musik dibisukan di "Tunggu dulu" (hening sebelum puncak).
  python3 editor/gen_hp128_audio.py [timeline.json]
"""
import json, os, shutil, sys, wave
import numpy as np

SR = 48000
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "studio", "public", "hp128")
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)


def w(name, x, peak=0.8):
    x = np.asarray(x, dtype=np.float64)
    m = np.max(np.abs(x)) or 1
    x = x / m * peak
    with wave.open(os.path.join(OUT, name + ".wav"), "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
        f.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())


def t(sec):
    return np.arange(int(SR * sec)) / SR


def hz(midi):
    return 440.0 * 2 ** ((midi - 69) / 12)


def env(n, a=0.005, d=0.3, sec=None):
    tt = np.arange(n) / SR
    e = np.minimum(1, tt / max(a, 1e-4)) * np.exp(-tt / d)
    return e


def celesta(midi, sec=1.2):
    tt = t(sec); f = hz(midi)
    x = np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * 2 * f * tt) + 0.12 * np.sin(2 * np.pi * 4.01 * f * tt)
    return x * env(len(tt), 0.003, 0.45)


def pluck(midi, sec=0.6):
    tt = t(sec); f = hz(midi)
    x = sum((0.6 ** k) * np.sin(2 * np.pi * f * (k + 1) * tt) for k in range(5))
    return x * env(len(tt), 0.002, 0.12)


def place(buf, x, at):
    i = int(at * SR)
    if i >= len(buf):
        return
    n = min(len(x), len(buf) - i)
    buf[i:i + n] += x[:n]


# ---------- motif ----------
def motif(notes, gap=0.22, tail=1.4):
    buf = np.zeros(int(SR * (gap * len(notes) + tail)))
    for k, m in enumerate(notes):
        place(buf, celesta(m, tail), k * gap)
    return buf


w("motif_q", motif([74, 77, 81]))            # D5 F5 A5, menggantung
w("motif_res", motif([74, 78, 81, 86], 0.18))  # D F# A D, selesai (mayor)

# ---------- efek ----------
tt = t(1.6)
hum = (np.sin(2 * np.pi * 55 * tt) + 0.5 * np.sin(2 * np.pi * 110 * tt) + 0.25 * np.sin(2 * np.pi * 1650 * tt)) * np.minimum(1, tt / 1.0) * np.exp(-np.maximum(0, tt - 1.2) / 0.15)
w("sfx_hum", hum, 0.5)

tt = t(0.9)
notif = celesta(93, 0.9) + 0.6 * np.pad(celesta(88, 0.75), (int(0.15 * SR), 0))[: len(tt)]
w("sfx_notif", notif, 0.7)

# tape-stop: nada turun cepat + noise, lalu putus
tt = t(0.7)
f = 220 * np.exp(-tt * 4.5)
ph = 2 * np.pi * np.cumsum(f) / SR
ts = (np.sign(np.sin(ph)) * 0.4 + np.sin(ph)) * np.exp(-tt * 2.5) + 0.05 * rng.standard_normal(len(tt)) * np.exp(-tt * 6)
w("sfx_tapestop", ts, 0.7)

tt = t(1.8)
noise = rng.standard_normal(len(tt))
riser = np.convolve(noise, np.ones(8) / 8, "same") * (tt / tt[-1]) ** 2 + 0.4 * np.sin(2 * np.pi * (300 + 900 * (tt / tt[-1]) ** 2) * tt) * (tt / tt[-1]) ** 2
riser[-int(0.03 * SR):] *= np.linspace(1, 0, int(0.03 * SR))
w("sfx_riser", riser, 0.55)

tt = t(0.05)
w("sfx_tap", np.sin(2 * np.pi * 2200 * tt) * env(len(tt), 0.001, 0.008) + 0.3 * rng.standard_normal(len(tt)) * env(len(tt), 0.001, 0.004), 0.6)

# impact: dentuman rendah + klik harmonik 1-3 kHz agar terasa di speaker HP
tt = t(1.4)
boom = np.sin(2 * np.pi * (70 * np.exp(-tt * 3) + 40) * tt) * env(len(tt), 0.002, 0.45)
click = (np.sin(2 * np.pi * 1800 * tt) + 0.5 * np.sin(2 * np.pi * 2700 * tt)) * env(len(tt), 0.001, 0.03)
w("sfx_impact", boom + 0.5 * click + 0.15 * rng.standard_normal(len(tt)) * env(len(tt), 0.001, 0.06), 0.85)

# sisanya pakai kit "weblayers" yang sudah ada
WL = os.path.join(ROOT, "studio", "public", "weblayers")
for n in ["sfx_whoosh", "sfx_pop", "sfx_stamp", "sfx_tick", "sfx_thud", "sfx_ding", "sfx_click", "sfx_scribble", "sfx_bubble", "sfx_type"]:
    shutil.copy(os.path.join(WL, n + ".wav"), os.path.join(OUT, n + ".wav"))
shutil.copy(os.path.join(ROOT, "VFX", "sfx", "swish.wav"), os.path.join(OUT, "sfx_swish.wav"))

# ---------- musik: pizz + glock 100 BPM ----------
tlp = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "studio", "src", "timeline.hp128.json")
T = json.load(open(tlp))
sc = {s["id"]: s for s in T["fullScenes"]}
total = T["fullDurationInFrames"] / 30
mute0 = sc["h07-tunggu"]["startFrame"] / 30
mute1 = sc["h08-windows"]["startFrame"] / 30 + 0.3
major = sc["h16-rumah"]["startFrame"] / 30
beat = 60 / 100
mus = np.zeros(int(SR * (total + 1)))
minor = [[50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64], [45, 52, 57, 61]]   # Dm Bb C A
majr = [[50, 57, 62, 66], [55, 59, 62, 67], [45, 52, 57, 61], [50, 57, 62, 66]]   # D G A D
b = 0.5
while b * beat < total - 0.5:
    tm = b * beat
    if not (mute0 <= tm < mute1):
        prog = majr if tm >= major else minor
        ch = prog[int(b // 4) % 4]
        place(mus, 0.9 * pluck(ch[0] - 12 if int(b) % 2 == 0 else ch[1] - 12), tm)
        place(mus, 0.45 * pluck(ch[2 + int(b) % 2]), tm + beat / 2)
        if int(b) % 4 == 0:
            place(mus, 0.25 * celesta(ch[3] + 12, 1.0), tm)
    b += 1
# fade in/out + jeda halus di sekitar hening
tt = np.arange(len(mus)) / SR
g = np.minimum(1, tt / 0.8) * np.clip((total - tt) / 1.0, 0, 1)
g *= np.where((tt > mute0 - 0.15) & (tt < mute1), 0.0, 1.0)
mus *= g
w("music", mus, 0.7)
print("OK aset ->", OUT)
