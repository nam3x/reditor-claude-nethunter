#!/usr/bin/env python3
"""
story_sfx.py — musik latar + efek suara prosedural untuk video story Remotion, lalu mix di bawah VO (VO tidak diubah).

  python3 editor/story_sfx.py gen                      # buat aset: VFX/sfx/{pen_scratch,stamp,swish,plung}.wav
                                                       #            Musik/bed_deadpan_pluck.wav (petik "deadpan", 96 BPM)
  python3 editor/story_sfx.py cues                     # tulis studio/sfx_cues.json dari timeline (adegan blueprint)
  python3 editor/story_sfx.py mix --video IN.mp4 --out OUT.mp4 [--music-db -8] [--sfx-db -9]
        -> VO apa adanya + musik (di-duck sidechain oleh VO, jeda di momen dramatis) + SFX, loudnorm −14 LUFS,
           video di-copy (tanpa render ulang). Mencetak loudness tiap trek untuk cek aturan "musik/SFX < VO".

Cue (studio/sfx_cues.json): {"sfx": [{"file": "VFX/sfx/stamp.wav", "t": 12.3, "db": -6}],
                             "musicMute": [[t0, t1], ...]}   # musik diredam di rentang ini (jeda komedi)
Semua aset dibuat dari nol dengan numpy (bebas lisensi), tidak ada unduhan.
"""
import argparse
import json
import os
import subprocess
import sys
import wave

import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SR = 48000
FPS = 30


def P(rel):
    return rel if os.path.isabs(rel) else os.path.join(ROOT, rel)


def write_wav(path, x, sr=SR):
    x = np.clip(x, -1, 1)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


def read_wav(path):
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(pcm, np.int16).astype(np.float32) / 32768


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        sys.stderr.write(r.stderr[-2000:]); sys.exit(f"[ERROR] {' '.join(cmd[:4])} ...")
    return r


# ------------------------------------------------------------------------------------------- generator
rng = np.random.default_rng(7)


def t_(d):
    return np.arange(int(d * SR)) / SR


def bandnoise(d, lo, hi):
    """noise berpita via FFT (tanpa scipy)"""
    n = int(d * SR)
    spec = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    spec[(f < lo) | (f > hi)] = 0
    x = np.fft.irfft(spec, n)
    return x / (np.abs(x).max() + 1e-9)


def gen_pen_scratch():
    d = 0.55; t = t_(d)
    am = 0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 11 * t + 2 * np.sin(2 * np.pi * 3 * t)))  # goresan bolak-balik
    env = np.minimum(1, t / 0.02) * np.exp(-t * 2.5)
    return 0.5 * bandnoise(d, 2200, 6500) * am * env


def gen_stamp():
    d = 0.45; t = t_(d)
    thump = np.sin(2 * np.pi * (95 - 45 * t / d) * t) * np.exp(-t * 14)
    click = bandnoise(d, 800, 5000) * np.exp(-t * 70)
    paper = bandnoise(d, 300, 2500) * np.exp(-t * 20) * 0.3
    return 0.9 * thump + 0.45 * click + paper


def gen_swish():
    d = 0.38; t = t_(d); n = len(t)
    seg = 8; out = np.zeros(n)
    for k in range(seg):  # pita naik 700 -> 4500 Hz
        lo = 700 + (3800 * k / seg); a, b = k * n // seg, (k + 1) * n // seg
        out[a:b] = bandnoise(d, lo, lo * 1.6)[a:b]
    env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.5
    return 0.7 * out * env


def gen_plung():
    d = 0.5; t = t_(d)
    f = 280 + 700 * (1 - np.exp(-t * 30))
    ph = 2 * np.pi * np.cumsum(f) / SR
    drop = np.sin(ph) * np.exp(-t * 11)
    splash = bandnoise(d, 1500, 7000) * np.exp(-((t - 0.03) ** 2) / 0.0004) * 0.35
    return 0.8 * drop + splash


def pluck(freq, d, bright=1.0):
    t = t_(d)
    x = sum((0.6 / h) * np.sin(2 * np.pi * freq * h * t) * np.exp(-t * (6 + 5 * h) * (1.2 - 0.2 * bright)) for h in (1, 2, 3, 4))
    return x * np.minimum(1, t / 0.004)


def gen_bed(seconds=110.0, bpm=96):
    """petik pizzicato deadpan: C–Am–F–G, bass jalan staccato, shaker lembut. Bebas lisensi (buatan sendiri)."""
    beat = 60 / bpm; n = int(seconds * SR); out = np.zeros(n + SR)
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)  # noqa: E731
    prog = [(48, [60, 64, 67, 72]), (45, [57, 60, 64, 69]), (41, [53, 57, 60, 65]), (43, [55, 59, 62, 67])]
    pattern = [0, 2, 1, 3, 2, 1, 3, 1]  # pola arpeggio per 1/2 ketukan
    bar = 0; t0 = 0.0
    while t0 < seconds:
        root, chord = prog[(bar // 2) % 4]
        for step in range(8):  # 4 ketukan, tiap 1/2 ketukan
            ts = t0 + step * beat / 2
            if ts >= seconds: break
            i = int(ts * SR)
            if step % 2 == 0 or step in (3, 7):
                note = chord[pattern[step]] + (12 if (bar % 4 == 3 and step == 7) else 0)
                p = pluck(hz(note), 0.45, 0.8) * (0.32 if step % 2 == 0 else 0.22)
                out[i:i + len(p)] += p
            if step in (0, 4):  # bass staccato
                b = pluck(hz(root - 12 + (7 if step == 4 else 0)), 0.3, 0.5) * 0.55
                out[i:i + len(b)] += b
            sh = bandnoise(0.05, 6000, 12000) * np.exp(-t_(0.05) * 90) * (0.05 if step % 2 else 0.08)
            out[i:i + len(sh)] += sh
        bar += 1; t0 += 4 * beat
    out = out[:n]
    # gema ruang kecil (2 pantulan) + fade
    for dly, g in ((0.11, 0.25), (0.23, 0.12)):
        k = int(dly * SR); out[k:] += g * out[:-k]
    tt = np.arange(n) / SR
    out *= np.minimum(1, tt / 1.0) * np.minimum(1, (seconds - tt) / 2.0)
    return 0.6 * out / (np.abs(out).max() + 1e-9)


def kick(d=0.35):
    t = t_(d)
    f = 45 + 110 * np.exp(-t * 28)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)


def gen_bed_pulse(seconds=40.0, bpm=112):
    """pulse ringan & optimis untuk konten edukasi/proses pabrik: Am–F–C–G, kick lembut, hat offbeat,
    clap tipis di 2 & 4, arpeggio petik oktaf. Bebas lisensi (buatan sendiri)."""
    beat = 60 / bpm; n = int(seconds * SR); out = np.zeros(n + SR)
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)  # noqa: E731
    prog = [(45, [69, 72, 76, 81]), (41, [65, 69, 72, 77]), (48, [67, 72, 76, 79]), (43, [67, 71, 74, 79])]
    arp = [0, 1, 2, 3, 2, 1, 2, 3]
    bar, t0 = 0, 0.0
    while t0 < seconds:
        root, chord = prog[bar % 4]
        for step in range(8):
            ts = t0 + step * beat / 2
            if ts >= seconds:
                break
            i = int(ts * SR)
            if step % 2 == 0:
                k = kick() * 0.55; out[i:i + len(k)] += k
                b = pluck(hz(root - 12), 0.28, 0.4) * 0.45; out[i:i + len(b)] += b
            else:
                h = bandnoise(0.06, 7000, 13000) * np.exp(-t_(0.06) * 70) * 0.10; out[i:i + len(h)] += h
            if step in (2, 6):
                c = bandnoise(0.12, 900, 4000) * np.exp(-t_(0.12) * 30) * 0.10; out[i:i + len(c)] += c
            p = pluck(hz(chord[arp[step]]), 0.4, 1.0) * 0.20; out[i:i + len(p)] += p
        bar += 1; t0 += 4 * beat
    out = out[:n]
    for dly, g in ((0.134, 0.22), (0.268, 0.1)):
        k = int(dly * SR); out[k:] += g * out[:-k]
    tt = np.arange(n) / SR
    out *= np.minimum(1, tt / 0.8) * np.minimum(1, (seconds - tt) / 1.5)
    return 0.6 * out / (np.abs(out).max() + 1e-9)


def cmd_gen(a):
    if a.bed == "pulse":
        write_wav(P("Musik/bed_pulse_pabrik.wav"), gen_bed_pulse(a.seconds)); print("OK Musik/bed_pulse_pabrik.wav")
        return
    for name, fn in (("pen_scratch", gen_pen_scratch), ("stamp", gen_stamp), ("swish", gen_swish), ("plung", gen_plung)):
        write_wav(P(f"VFX/sfx/{name}.wav"), fn()); print(f"OK VFX/sfx/{name}.wav")
    write_wav(P("Musik/bed_deadpan_pluck.wav"), gen_bed(a.seconds)); print("OK Musik/bed_deadpan_pluck.wav")


# ------------------------------------------------------------------------------------------- cues
# Cue per adegan blueprint: (sfx, indeks kata | None=awal adegan, offset frame, dB). Indeks kata = sama dengan
# momen animasi di studio/src/blueprint/BlueprintScene.tsx agar suara jatuh tepat di frame gambarnya.
BP_CUES = {
    "hook": [("stamp", None, 2, -4), ("pop", 8, 0, -8)],
    "kebun": [("pen_scratch", None, 4, -12)],
    "gigit": [("pen_scratch", None, 0, -12), ("click", 3, 0, -6), ("whoosh_soft", 6, 0, -12)],
    "panik": [("pop", 4, 0, -10), ("impact_low", 13, 0, -8)],
    "pisau": [("pen_scratch", 2, 0, -6)],
    "golok": [("pen_scratch", 3, 0, -12)],
    "tebas": [("swish", 1, -6, -3), ("impact_low", 1, 2, -4), ("plung", 8, 0, -4)],
    "tunggu": [("stamp", None, 4, -4)],
    "puskesmas": [("pen_scratch", None, 0, -12)],
    "diagnosis": [("ding", 4, 0, -10)],
    "lemas": [("stamp", 3, 0, -5)],
    "tunjuk": [("pen_scratch", 3, 0, -12)],
    "salahjari": [("stamp", 4, 0, -2)],
    "aturan": [("pen_scratch", 6, 0, -6)],
    "berbisa": [("pop", 4, 0, -10), ("pop", 5, 0, -10), ("pop", 8, 0, -10)],
    "penutup": [("pop", 12, 0, -8), ("pop", 14, 0, -8)],
}


# Cue adegan Kraft & CMYK (studio/src/kraft/KraftScene.tsx): (sfx, indeks kata | None, offset frame, dB)
KR_CUES = {
    "proof": [("whoosh_soft", None, 0, -14)],
    "full": [("whoosh_soft", None, 0, -14)],
    "gair": [("stamp", 1, 0, -4), ("whoosh_soft", 2, 0, -12), ("impact_low", 8, 0, -7), ("swish", 10, 0, -6), ("pop", 11, 0, -9)],
    "cmyk": [("pop", 2, 0, -8), ("pop", 4, 0, -11), ("pop", 5, 0, -11), ("pop", 6, 0, -11), ("ding", 8, 10, -10)],
    "end": [("stamp", None, 0, -4)],
}


def cmd_cues(a):
    tl = json.load(open(P("studio/src/timeline.generated.json")))
    sfx, mute = [], []
    for sc in tl["fullScenes"]:
        bp, ws, s0, dur = sc.get("bp"), sc["wordTimings"], sc["startFrame"], sc["durationInFrames"]
        at = lambda i, off=0, s0=s0, ws=ws: (s0 + (ws[i]["startFrame"] if i is not None and i < len(ws) else 0) + off) / FPS  # noqa: E731
        for name, wi, off, db in BP_CUES.get(bp, []):
            sfx.append({"file": f"VFX/sfx/{name}.wav", "t": round(at(wi, off), 3), "db": db})
        kr = sc.get("kr")
        if sc.get("visualType") == "kraft":
            for name, wi, off, db in KR_CUES.get(kr or "proof", []):
                if kr == "end" and wi is None:
                    wi = sc.get("endAt", 4)  # stempel kartu akhir
                sfx.append({"file": f"VFX/sfx/{name}.wav", "t": round(at(wi, off), 3), "db": db})
            if sc.get("tag") and kr != "end":
                sfx.append({"file": "VFX/sfx/stamp.wav", "t": round(at(sc.get("endAt", 2)), 3), "db": -6})
            for c in (sc.get("clips") or [])[1:]:
                if sc.get("tag") and c.get("at") == sc.get("endAt"):
                    continue  # sudah ada stempel label di kata yang sama
                sfx.append({"file": "VFX/sfx/click.wav", "t": round(at(c.get("at", 0)), 3), "db": -12})
        if bp == "penutup":  # stempel akhir = max(hide+10, dur-30) seperti di komponen
            hide = s0 + (ws[14]["startFrame"] if len(ws) > 14 else int(0.85 * dur))
            sfx.append({"file": "VFX/sfx/stamp.wav", "t": round(max(hide + 10, s0 + dur - 30) / FPS, 3), "db": -4})
        if bp == "tebas":  # musik diam sesaat saat golok jatuh (jeda komedi)
            mute.append([round(at(1, -8), 3), round(at(1, 40), 3)])
        if bp == "salahjari":  # hening sebelum "jari tengah"
            mute.append([round(at(3, -6), 3), round(at(4, 30), 3)])
    sfx.sort(key=lambda c: c["t"])
    out = P("studio/sfx_cues.json")
    json.dump({"sfx": sfx, "musicMute": mute}, open(out, "w"), indent=1)
    gaps = [round(b["t"] - a_["t"], 2) for a_, b in zip(sfx, sfx[1:]) if b["t"] - a_["t"] < 1.0]
    print(f"OK {os.path.relpath(out, ROOT)}: {len(sfx)} SFX, {len(mute)} jeda musik"
          + (f"; [WARN] SFX berdekatan < 1 dtk: {gaps}" if gaps else ""))


# ------------------------------------------------------------------------------------------- mix
def loud(path):
    r = subprocess.run(["ffmpeg", "-nostats", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
    summ = r[r.rfind("Summary:"):]
    I = float(summ.split("I:")[1].split("LUFS")[0]); pk = float(summ.split("Peak:")[1].split("dBFS")[0])
    return I, pk


def cmd_mix(a):
    tl = json.load(open(P("studio/src/timeline.generated.json")))
    vo = P(os.path.join("studio/public", tl.get("audioPath") or "audio/voiceover.mp3"))
    cues = json.load(open(P("studio/sfx_cues.json")))
    T = float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", a.video]).stdout)
    n = int(T * SR) + SR
    work = P("studio/out/mix"); os.makedirs(work, exist_ok=True)

    # musik: ulang bila perlu, redam di jendela jeda komedi (fade 80 ms)
    m = read_wav(P(a.music))
    m = np.tile(m, int(np.ceil(n / len(m))))[:n]
    env = np.ones(n)
    for t0, t1 in cues.get("musicMute", []):
        i0, i1, f = int(t0 * SR), int(t1 * SR), int(0.08 * SR)
        env[i0:i1] = 0.0
        env[max(0, i0 - f):i0] = np.linspace(1, 0, i0 - max(0, i0 - f))
        env[i1:i1 + f] = np.linspace(0, 1, len(env[i1:i1 + f]))
    tt = np.arange(n) / SR
    env *= np.minimum(1, tt / 0.8) * np.clip((T - tt) / 1.0, 0, 1)
    write_wav(os.path.join(work, "music.wav"), m * env)

    # SFX: tempel di waktu cue
    s = np.zeros(n); cache = {}
    for c in cues["sfx"]:
        x = cache.setdefault(c["file"], read_wav(P(c["file"])))
        i = int(c["t"] * SR); g = 10 ** (c.get("db", 0) / 20)
        s[i:i + len(x)] += (x * g)[: max(0, n - i)]
    write_wav(os.path.join(work, "sfx.wav"), s * 10 ** (a.sfx_db / 20))

    # campur: VO apa adanya; musik di-duck oleh VO; lalu loudnorm 2-pass ke −14 LUFS (gain linear, timing tetap)
    fc = (f"[1:a]volume={a.music_db}dB[m];[0:a]aformat=sample_rates={SR}:channel_layouts=mono,asplit[v][sc];"
          f"[m][sc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400[md];"
          f"[v][md][2:a]amix=inputs=3:normalize=0:duration=longest,atrim=0:{T:.3f}")
    pre = os.path.join(work, "premix.wav")
    run(["ffmpeg", "-v", "error", "-y", "-i", vo, "-i", os.path.join(work, "music.wav"), "-i", os.path.join(work, "sfx.wav"),
         "-filter_complex", fc, "-ar", str(SR), pre])
    # trek terpisah (setelah gain/duck) untuk cek aturan loudness
    run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(work, "music.wav"), "-i", vo, "-filter_complex",
         f"[0:a]volume={a.music_db}dB[m];[1:a]aformat=sample_rates={SR}:channel_layouts=mono[sc];"
         f"[m][sc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=400", os.path.join(work, "music_ducked.wav")])
    j = run(["ffmpeg", "-nostats", "-i", pre, "-af", "loudnorm=I=-14:TP=-1:LRA=11:print_format=json", "-f", "null", "-"]).stderr
    js = json.loads(j[j.rfind("{"):j.rfind("}") + 1])
    ln = (f"loudnorm=I=-14:TP=-1:LRA=11:measured_I={js['input_i']}:measured_TP={js['input_tp']}:"
          f"measured_LRA={js['input_lra']}:measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true")
    run(["ffmpeg", "-v", "error", "-y", "-i", a.video, "-i", pre, "-map", "0:v", "-map", "1:a", "-c:v", "copy",
         "-af", ln, "-ar", str(SR), "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", a.out])

    (vi, vp), (mi, mp), (si, sp) = loud(vo), loud(os.path.join(work, "music_ducked.wav")), loud(os.path.join(work, "sfx.wav"))
    fi, fp = loud(a.out)
    print(f"VO   : {vi:6.1f} LUFS  peak {vp:6.1f} dBFS")
    print(f"Musik: {mi:6.1f} LUFS  peak {mp:6.1f} dBFS  (selisih {vi - mi:4.1f} LU; target 18–22)")
    print(f"SFX  : {si:6.1f} LUFS  peak {sp:6.1f} dBFS  (puncak {vp - sp:4.1f} dB di bawah VO; minimal 6)")
    print(f"Final: {fi:6.1f} LUFS  peak {fp:6.1f} dBFS -> {os.path.relpath(a.out, ROOT)}")
    if vi - mi < 18 or vp - sp < 6:
        print("[WARN] musik/SFX terlalu keras dibanding VO — turunkan --music-db / --sfx-db (jangan ubah VO).")


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    g = sub.add_parser("gen"); g.add_argument("--seconds", type=float, default=110)
    g.add_argument("--bed", default="pluck", choices=["pluck", "pulse"])
    sub.add_parser("cues")
    m = sub.add_parser("mix"); m.add_argument("--video", required=True); m.add_argument("--out", required=True)
    m.add_argument("--music", default="Musik/bed_deadpan_pluck.wav")
    m.add_argument("--music-db", type=float, default=-8); m.add_argument("--sfx-db", type=float, default=-9)
    a = ap.parse_args()
    {"gen": cmd_gen, "cues": cmd_cues, "mix": cmd_mix}[a.cmd](a)


if __name__ == "__main__":
    main()
