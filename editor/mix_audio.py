#!/usr/bin/env python3
"""mix_audio.py — satu-satunya mixer audio proyek: VO jernih di depan, musik tetap terdengar tanpa menabrak vokal.

  python3 editor/mix_audio.py --vo VO.wav --dur 37.7 --out mix.wav [--music Musik/x.mp3] [--cues cues.json]
                              [--transcript transcript.json] [--report qc.json] [--keep-stems DIR]

Rantai (standar proyek, lihat references/audio-mix.md):
  VO     : highpass 80 Hz -> presence +2,5 dB @3 kHz (Q lebar) -> kompresi ringan (2,5:1) -> 48 kHz
  Musik  : highpass 40 Hz -> carving -4 dB pita 1,5-4 kHz (pusat 2,45 kHz, lebar 1,4 oktaf) -> gain dasar adaptif
           -> sidechaincompress dipicu VO (threshold -28 dB, ratio 4:1, attack 20 ms, release 300 ms, knee 4)
           -> fade in 0,6 s / fade out 0,8 s
  SFX    : bus dari cue {t, file, gain}; dasar trek hening sepanjang durasi (tanpa apad, tidak pernah macet)
  Master : loudnorm 2-pass I -14 LUFS, TP -1,0 dBTP, LRA 11 (linear)

Tanpa --vo (video tanpa narasi yang dinyatakan pengguna): musik = trek utama (highpass 40 Hz, tanpa carving/ducking),
SFX di atasnya; QC: master -14 LUFS / -1 dBTP, musik terdengar (<= 6 LU di bawah master), bus SFX tidak menenggelamkan musik.

Gain dasar musik dicari otomatis (maks 5 putaran) agar saat VO bicara musik >= 11 dB di bawah VO,
dan saat jeda musik terdengar jelas (4-8 dB di bawah level bicara); pita bicara 1-4 kHz VO >= 20 dB di atas musik. Laporan QC (JSON) berisi semua angka.
"""
import argparse, json, os, subprocess, sys, tempfile
import numpy as np

SR = 48000
VO_CHAIN = "highpass=f=80,equalizer=f=3000:t=q:w=0.8:g=2.5,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120:makeup=1.5"
MUSIC_EQ = "highpass=f=40,equalizer=f=2450:t=o:w=1.4:g=-4"
DUCK_RATIO = 4
DUCK_MAX_RATIO = 10


def duck(ratio=DUCK_RATIO):
    return f"sidechaincompress=threshold=0.0398:ratio={ratio:g}:attack=20:release=300:knee=4:makeup=1"


DUCK = duck()
TARGET = {"speech_gap_min": 11.0, "band_gap_min": 20.0, "gap_below_min": 4.0, "gap_below_max": 8.0, "I": -14.0, "TP": -1.0}


def run(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True)
    if p.returncode != 0:
        sys.exit(f"[mix_audio] ffmpeg gagal ({p.returncode}): {' '.join(cmd[:6])} ...\n{p.stderr[-1500:]}")
    return p


def ff(*args):
    return run(["ffmpeg", "-hide_banner", "-nostdin", "-v", "error", "-y", *args])


def loud(path):
    """I (LUFS), TP (dBTP), LRA dari ebur128."""
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-nostats", "-i", path, "-af", "ebur128=peak=true", "-f", "null", "-"],
                       capture_output=True, text=True)
    I = TP = LRA = None
    tail = p.stderr.split("Summary:")[-1]
    for line in tail.splitlines():
        t = line.strip()
        if t.startswith("I:"): I = float(t.split()[1])
        elif t.startswith("LRA:"): LRA = float(t.split()[1])
        elif t.startswith("Peak:"): TP = float(t.split()[1])
    return {"I": I, "TP": TP, "LRA": LRA}


def pcm_bytes(path, band=False):
    af = "aformat=channel_layouts=mono" + (",highpass=f=1000,lowpass=f=4000" if band else "")
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-v", "error", "-i", path, "-af", af, "-ar", str(SR), "-f", "f32le", "-"],
                       capture_output=True)
    if p.returncode != 0:
        sys.exit(f"[mix_audio] gagal dekode {path}: {p.stderr.decode()[-500:]}")
    return np.frombuffer(p.stdout, dtype=np.float32)


def win_db(x, win=0.1):
    n = int(SR * win)
    k = len(x) // n
    if k == 0:
        return np.array([-120.0])
    r = np.sqrt(np.mean(x[: k * n].reshape(k, n) ** 2, axis=1) + 1e-12)
    return 20 * np.log10(r)


def speech_mask(n_win, transcript, vo_db, win=0.1):
    m = np.zeros(n_win, bool)
    if transcript and os.path.exists(transcript):
        d = json.load(open(transcript))
        words = [w for s in d.get("segments", []) for w in s.get("words", [])]
        for w in words:
            a, b = int(w["start"] / win), int(np.ceil(w["end"] / win))
            m[max(0, a):min(n_win, b)] = True
    if not m.any():  # tanpa transkrip: aktif bila VO > (puncak - 25 dB)
        m = vo_db > (np.percentile(vo_db, 95) - 25)
    return m


def build_sfx(cues, dur, out, base_dir):
    ins = ["-f", "lavfi", "-t", f"{dur}", "-i", "anullsrc=r=48000:cl=stereo"]
    fc, lab = [], "[0:a]"
    for i, c in enumerate(cues, start=1):
        f = c["file"] if os.path.isabs(c["file"]) else os.path.join(base_dir, c["file"])
        if not os.path.exists(f):
            sys.exit(f"[mix_audio] file SFX tidak ada: {f}")
        ms = int(round(float(c["t"]) * 1000))
        ins += ["-i", f]
        fc.append(f"[{i}:a]aformat=sample_rates=48000:channel_layouts=stereo,highpass=f=90,volume={c.get('gain', -16)}dB,adelay={ms}|{ms}[s{i}]")
        lab += f"[s{i}]"
    fc.append(f"{lab}amix=inputs={len(cues) + 1}:normalize=0:duration=first[out]")
    ff(*ins, "-filter_complex", ";".join(fc), "-map", "[out]", "-ar", "48000", out)


def mix_tanpa_vo(a):
    """Musik + SFX tanpa VO. Kembalikan exit code (0 lulus, 3 QC gagal)."""
    tmp = a.keep_stems or tempfile.mkdtemp(prefix="mix_")
    os.makedirs(tmp, exist_ok=True)
    mus, sfx, pre = (os.path.join(tmp, n) for n in ("music.wav", "sfx.wav", "pre.wav"))
    D = a.dur
    cues = json.load(open(a.cues)) if a.cues else []
    build_sfx(cues, D, sfx, a.root)
    if a.music:
        ff("-stream_loop", "-1", "-i", a.music, "-af",
           f"highpass=f=40,aformat=sample_rates=48000:channel_layouts=stereo,afade=t=in:d=0.5,afade=t=out:st={max(0.0, D - 1.0):.2f}:d=1.0",
           "-t", f"{D}", mus)
    else:
        ff("-f", "lavfi", "-t", f"{D}", "-i", "anullsrc=r=48000:cl=stereo", mus)
    L_m0, L_s = loud(mus), loud(sfx)
    # musik dibawa ke -16 LUFS sebelum master; SFX memakai gain cue apa adanya
    g = (-16.0 - L_m0["I"]) if L_m0["I"] is not None and L_m0["I"] > -70 else 0.0
    ff("-i", mus, "-i", sfx, "-filter_complex", f"[0:a]volume={g:.2f}dB[m];[m][1:a]amix=inputs=2:normalize=0[o]", "-map", "[o]", "-t", f"{D}", pre)
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-i", pre, "-af", "loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json", "-f", "null", "-"],
                       capture_output=True, text=True)
    j = json.loads(p.stderr[p.stderr.rindex("{"):p.stderr.rindex("}") + 1])
    ln = (f"loudnorm=I=-14:TP=-1.0:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}"
          f":measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true")
    # limiter -1,2 dBFS: tanpa VO, transien SFX + musik penuh mudah melewati -1 dBTP (puncak antar-sampel)
    ff("-i", pre, "-af", f"{ln},alimiter=limit=0.871:level=false:attack=3:release=50", "-ar", "48000", a.out)
    off = -14.0 - float(j["input_i"])  # penguatan loudnorm linear
    m_I = (L_m0["I"] + g + off) if L_m0["I"] is not None and L_m0["I"] > -70 else None
    s_I = (L_s["I"] + off) if L_s["I"] is not None and L_s["I"] > -70 else None
    report = {"mode": "tanpa_vo", "music": {"file": a.music, "gain_db": round(g, 2), "I_di_master": None if m_I is None else round(m_I, 1)},
              "sfx": {**L_s, "I_di_master": None if s_I is None else round(s_I, 1), "cues": len(cues)}, "master": loud(a.out)}
    M_ = report["master"]
    report["lulus"] = {
        "loudness_-14": M_["I"] is not None and abs(M_["I"] - TARGET["I"]) <= 0.6,
        "true_peak_<=-1": M_["TP"] is not None and M_["TP"] <= TARGET["TP"] + 0.05,
        "musik_terdengar": m_I is not None and m_I >= M_["I"] - 6.0,
        "sfx_tidak_menenggelamkan_musik": s_I is None or m_I is None or s_I <= m_I + 2.0,
    }
    if a.report:
        json.dump(report, open(a.report, "w"), indent=1)
    if not a.keep_stems:
        for f in (mus, sfx, pre):
            if os.path.exists(f):
                os.remove(f)
        os.rmdir(tmp)
    print(json.dumps({"master": M_, "music": report["music"], "lulus": report["lulus"]}, indent=1))
    return 0 if all(report["lulus"].values()) else 3


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--vo", help="VO; kosongkan untuk video tanpa narasi (musik + SFX saja)")
    ap.add_argument("--music")
    ap.add_argument("--cues", help="JSON list [{t, file, gain}] (path relatif ke root proyek)")
    ap.add_argument("--dur", type=float, required=True)
    ap.add_argument("--transcript")
    ap.add_argument("--out", required=True)
    ap.add_argument("--report")
    ap.add_argument("--keep-stems")
    ap.add_argument("--root", default=os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))
    a = ap.parse_args()

    if not a.vo:
        sys.exit(mix_tanpa_vo(a))
    tmp = a.keep_stems or tempfile.mkdtemp(prefix="mix_")
    os.makedirs(tmp, exist_ok=True)
    vo, mus, mus_d, sfx, pre = (os.path.join(tmp, n) for n in ("vo.wav", "music_eq.wav", "music_duck.wav", "sfx.wav", "pre.wav"))
    D = a.dur
    fade_out = max(0.0, D - 0.8)

    # 1) VO
    ff("-i", a.vo, "-af", f"{VO_CHAIN},aformat=sample_rates=48000:channel_layouts=stereo,apad=whole_dur={D}", "-t", f"{D}", vo)
    L_vo = loud(vo)

    # 2) SFX bus
    cues = json.load(open(a.cues)) if a.cues else []
    build_sfx(cues, D, sfx, a.root)

    # 3) Musik: EQ carving + gain dasar adaptif + ducking
    report = {"vo": L_vo, "chain": {"vo": VO_CHAIN, "music_eq": MUSIC_EQ, "duck": DUCK}}
    vo_x = pcm_bytes(vo); vo_b = pcm_bytes(vo, band=True)
    vo_db, vo_bdb = win_db(vo_x), win_db(vo_b)
    mask = speech_mask(len(vo_db), a.transcript, vo_db)
    gap = ~mask & (np.arange(len(mask)) > 5)
    if a.music:
        ff("-stream_loop", "-1", "-i", a.music, "-af", f"{MUSIC_EQ},aformat=sample_rates=48000:channel_layouts=stereo", "-t", f"{D}", mus)
        L_m = loud(mus)["I"]
        gain = (L_vo["I"] - 6.0) - L_m            # mulai: musik (sebelum duck) 6 LU di bawah VO
        ratio = DUCK_RATIO
        for it in range(6):
            ff("-i", mus, "-i", vo, "-filter_complex",
               f"[0:a]volume={gain:.2f}dB,afade=t=in:d=0.6,afade=t=out:st={fade_out:.2f}:d=0.8[m];[m][1:a]{duck(ratio)}[d]",
               "-map", "[d]", "-t", f"{D}", mus_d)
            m_x = pcm_bytes(mus_d); m_b = pcm_bytes(mus_d, band=True)
            n = min(len(vo_db), len(win_db(m_x)))
            m_db, m_bdb = win_db(m_x)[:n], win_db(m_b)[:n]
            sp, gp = mask[:n], gap[:n]
            v_sp = float(np.median(vo_db[:n][sp]))
            speech_gap = float(np.median(vo_db[:n][sp] - m_db[sp]))
            band_gap = float(np.median(vo_bdb[:n][sp] - m_bdb[sp]))
            gap_below = float(v_sp - np.median(m_db[gp])) if gp.any() else None
            duck_depth = float(np.median(m_db[gp]) - np.median(m_db[sp])) if gp.any() else None
            # batas atas musik: VO tetap di depan (total & pita bicara); batas bawah: musik jelas terdengar di jeda
            room = min(speech_gap - TARGET["speech_gap_min"], band_gap - TARGET["band_gap_min"])
            step = 0.0
            if room < 0:
                step = room - 0.5
            elif gap_below is not None and gap_below > TARGET["gap_below_max"]:
                step = min(gap_below - (TARGET["gap_below_min"] + TARGET["gap_below_max"]) / 2, room)
            elif gap_below is not None and gap_below < TARGET["gap_below_min"]:
                step = gap_below - TARGET["gap_below_min"] - 0.5
            report["music"] = {"file": a.music, "gain_db": round(gain, 2), "iterasi": it + 1,
                               "vo_minus_music_saat_bicara_db": round(speech_gap, 1),
                               "vo_minus_music_pita_1_4kHz_saat_bicara_db": round(band_gap, 1),
                               "musik_saat_jeda_di_bawah_level_bicara_db": None if gap_below is None else round(gap_below, 1),
                               "kedalaman_ducking_db": None if duck_depth is None else round(duck_depth, 1)}
            report["chain"]["duck"] = duck(ratio)
            # VO sudah mentok di depan tapi musik masih terlalu pelan di jeda: perdalam ducking (bukan naikkan musik saat bicara)
            if (abs(step) < 0.5 and room < 0.5 and gap_below is not None and gap_below > TARGET["gap_below_max"]
                    and ratio < DUCK_MAX_RATIO):
                ratio = min(DUCK_MAX_RATIO, ratio + 2)
                gain += 1.0
                continue
            if abs(step) < 0.5:
                break
            gain += step
        report["music"]["I"] = loud(mus_d)["I"]
    else:
        ff("-f", "lavfi", "-t", f"{D}", "-i", "anullsrc=r=48000:cl=stereo", mus_d)

    # 4) Gabung + master 2-pass
    ff("-i", vo, "-i", mus_d, "-i", sfx, "-filter_complex", "[0:a][1:a][2:a]amix=inputs=3:normalize=0[m]", "-map", "[m]", "-t", f"{D}", pre)
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-i", pre, "-af", "loudnorm=I=-14:TP=-1.0:LRA=11:print_format=json", "-f", "null", "-"],
                       capture_output=True, text=True)
    j = json.loads(p.stderr[p.stderr.rindex("{"):p.stderr.rindex("}") + 1])
    ln = (f"loudnorm=I=-14:TP=-1.0:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}"
          f":measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true")
    ff("-i", pre, "-af", f"{ln},alimiter=limit=0.891:level=false:attack=3:release=50", "-ar", "48000", a.out)
    report["sfx"] = {**loud(sfx), "cues": len(cues)}
    report["master"] = loud(a.out)
    vo_peak = L_vo["TP"] or 0
    m = report.get("music", {})
    report["lulus"] = {
        "loudness_-14": report["master"]["I"] is not None and abs(report["master"]["I"] - TARGET["I"]) <= 0.6,
        "true_peak_<=-1": report["master"]["TP"] is not None and report["master"]["TP"] <= TARGET["TP"] + 0.05,
        "vo_jelas_di_atas_musik": m.get("vo_minus_music_saat_bicara_db", 99) >= TARGET["speech_gap_min"] - 0.3
                                  and m.get("vo_minus_music_pita_1_4kHz_saat_bicara_db", 99) >= TARGET["band_gap_min"],
        "musik_terdengar_saat_jeda": (m.get("musik_saat_jeda_di_bawah_level_bicara_db") is None
                                      or m["musik_saat_jeda_di_bawah_level_bicara_db"] <= TARGET["gap_below_max"]),
        "sfx_6dB_di_bawah_vo": (report["sfx"]["TP"] or -99) <= vo_peak - 6 or not cues,
    }
    if a.report:
        json.dump(report, open(a.report, "w"), indent=1)
    if not a.keep_stems:
        for f in (vo, mus, mus_d, sfx, pre):
            if os.path.exists(f):
                os.remove(f)
        os.rmdir(tmp)
    ok = all(report["lulus"].values())
    print(json.dumps({"master": report["master"], "music": report.get("music"), "lulus": report["lulus"]}, indent=1))
    sys.exit(0 if ok else 3)


if __name__ == "__main__":
    main()
