#!/usr/bin/env python3
"""
vo_olah.py — olah tempo & jeda voiceover (aturan skill "Tempo & Intonasi Voiceover").

  python3 editor/vo_olah.py VO/cetak.mp3 --out VO/olahan/cetak_olah.wav --pause-min 0.5 --pause-to 0.3 --tempo 1.35 [--pitch 0]

- File asli TIDAK ditimpa. Hasil WAV 48 kHz mono.
- Jeda hening >= pause-min dipendekkan menjadi pause-to (dipotong di tengah hening, crossfade 25 ms).
- Tempo lewat ffmpeg rubberband (pitch tetap, formant dijaga); batas aman 0.85–1.35.
- Pitch opsional dalam semitone (maks ±2).
- Mencetak resep JSON untuk manifest.json -> "voProcessing". Setelah ini WAJIB transkripsi ulang file olahan.
"""
import argparse, json, os, subprocess, sys
import numpy as np

SR = 48000


def decode(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


def silences(path, noise_db, min_d):
    err = subprocess.run(["ffmpeg", "-hide_banner", "-i", path, "-af", f"silencedetect=noise={noise_db}dB:d={min_d}",
                          "-f", "null", "-"], capture_output=True, text=True).stderr
    out, st = [], None
    for ln in err.splitlines():
        if "silence_start:" in ln:
            st = float(ln.split("silence_start:")[1].split()[0])
        elif "silence_end:" in ln and st is not None:
            en = float(ln.split("silence_end:")[1].split()[0])
            out.append((max(0.0, st), en))
            st = None
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("audio")
    ap.add_argument("--out", required=True)
    ap.add_argument("--pause-min", type=float, default=0.5, help="jeda sepanjang ini atau lebih akan dipendekkan")
    ap.add_argument("--pause-to", type=float, default=0.3, help="panjang jeda setelah dipendekkan (0.25–0.4)")
    ap.add_argument("--tempo", type=float, default=1.0)
    ap.add_argument("--pitch", type=float, default=0.0, help="semitone, maks ±2")
    ap.add_argument("--noise", type=float, default=-38.0)
    a = ap.parse_args()
    if not 0.85 <= a.tempo <= 1.35:
        sys.exit("tempo di luar batas aman 0.85–1.35")
    if abs(a.pitch) > 2:
        sys.exit("pitch maks ±2 semitone")
    x = decode(a.audio)
    dur0 = len(x) / SR
    sil = silences(a.audio, a.noise, a.pause_min)
    fade = int(0.025 * SR)
    keep, cur, cut_total = [], 0, 0.0
    for st, en in sil:
        if st <= 0.01 or en >= dur0 - 0.01:  # hening di awal/akhir: biarkan (dipangkas tipis di bawah)
            continue
        half = a.pause_to / 2  # sisakan pause_to total: separuh di awal hening, separuh di akhir
        c0, c1 = int((st + half) * SR), int((en - half) * SR)
        if c1 - c0 <= fade * 2:
            continue
        keep.append((cur, c0))
        cur = c1
        cut_total += (c1 - c0) / SR
    keep.append((cur, len(x)))
    parts = []
    for i, (s, e) in enumerate(keep):
        seg = x[s:e].copy()
        if i > 0:
            seg[:fade] *= np.linspace(0, 1, fade, dtype=np.float32)
        if i < len(keep) - 1:
            seg[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)
        parts.append(seg)
    y = np.concatenate(parts)
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    tmp = a.out + ".cut.f32"
    y.astype(np.float32).tofile(tmp)
    filt = []
    if a.tempo != 1.0 or a.pitch:
        filt.append(f"rubberband=tempo={a.tempo}:pitch={2 ** (a.pitch / 12):.5f}:formant=preserved:pitchq=quality:transients=crisp")
    filt.append("alimiter=limit=0.89:level=false")  # cegah clipping (puncak <= -1 dBFS)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", tmp,
                    "-af", ",".join(filt), "-ar", str(SR), "-c:a", "pcm_s16le", a.out], check=True)
    os.remove(tmp)
    dur1 = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", a.out],
                                capture_output=True, text=True).stdout.strip().rstrip(","))
    recipe = {"source": a.audio, "output": a.out, "tempo": a.tempo, "pitchSemitone": a.pitch,
              "pauseMin": a.pause_min, "pauseTo": a.pause_to, "pausesShortened": len(keep) - 1,
              "secondsCut": round(cut_total, 2), "durationBefore": round(dur0, 2), "durationAfter": round(dur1, 2)}
    print(json.dumps(recipe, ensure_ascii=False))


if __name__ == "__main__":
    main()
