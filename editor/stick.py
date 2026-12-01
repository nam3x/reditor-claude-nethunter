#!/usr/bin/env python3
"""reditor stick — alur satu pintu komposisi Stick Explainer (preset S1 Cetakinds).

  reditor stick new <slug>                     buat projects/<slug>/ dari contoh
  reditor stick transcribe <slug> <vo.mp3>     salin VO apa adanya ke public/audio/, transkrip per kata
  reditor stick build <slug>                   (build_manifest.py) -> sync -> ejaan takarir -> audio -> src/timeline.stick.json
  reditor stick still <slug> [frame ...]       render frame inspeksi (default: tengah tiap adegan) -> out/<slug>_sheet.jpg
  reditor stick thumb <slug>                   thumbnail 16:9 (varian teks manifest "thumbnail") + cover Shorts -> out/
  reditor stick render <slug> [vN]             video final + loudness 2-pass -14 LUFS + .srt + caption.txt + salin ke galeri

Proyek: studio/projects/<slug>/manifest.json (+ transcript.json). Kosakata manifest: studio/projects/README.md.
"""
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
STUDIO = os.path.join(ROOT, "studio")
TL = os.path.join(STUDIO, "src", "timeline.stick.json")
OUT = os.path.join(STUDIO, "out")
GALERI = "/sdcard/Movies/reditor"
BROWSER = os.environ.get("REDITOR_BROWSER") or ("/usr/bin/chromium" if os.path.exists("/usr/bin/chromium") else "")


def sh(cmd, **kw):
    print("$", " ".join(cmd) if isinstance(cmd, list) else cmd, flush=True)
    return subprocess.run(cmd, check=True, **kw)


def proj(slug):
    d = os.path.join(STUDIO, "projects", slug)
    if not os.path.isdir(d):
        sys.exit(f"proyek tidak ada: {d}  (buat: reditor stick new {slug})")
    return d


def remotion_flags():
    f = ["--gl=swangle"]
    if BROWSER:
        f.append(f"--browser-executable={BROWSER}")
    return f


def aktif(slug):
    """Pastikan timeline aktif milik proyek ini."""
    if not os.path.exists(TL) or json.load(open(TL)).get("slug") != slug:
        build(slug)


# ---------------------------------------------------------------- new / transcribe
def new(slug):
    d = os.path.join(STUDIO, "projects", slug)
    if os.path.exists(d):
        sys.exit(f"sudah ada: {d}")
    os.makedirs(d)
    contoh = json.load(open(os.path.join(STUDIO, "projects", "hp128", "manifest.json")))
    contoh.update({"projectTitle": slug, "audioPath": f"audio/voiceover_{slug}.mp3", "musicPath": f"stick/{slug}/music.wav",
                   "sources": [], "keywords": [], "bigWords": [], "scenes": contoh["scenes"][:2] + contoh["scenes"][-1:]})
    json.dump(contoh, open(os.path.join(d, "manifest.json"), "w"), ensure_ascii=False, indent=1)
    print(f"OK {d}/manifest.json (3 adegan contoh; ganti isinya, lihat projects/README.md)")


def transcribe(slug, vo):
    d = proj(slug)
    dst = os.path.join(STUDIO, "public", "audio", f"voiceover_{slug}.mp3")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copyfile(vo, dst)  # VO apa adanya (tidak diolah)
    sh([sys.executable, os.path.join(ROOT, "editor", "transcribe.py"), dst, "--model", "small", "--lang", "id", "--out", os.path.join(d, "transcript.json")])


# ---------------------------------------------------------------- build
def build(slug):
    d = proj(slug)
    bm = os.path.join(d, "build_manifest.py")
    if os.path.exists(bm):
        sh([sys.executable, bm])
    man = os.path.join(d, "manifest.json")
    tr = os.path.join(d, "transcript.json")
    cmd = [sys.executable, os.path.join(STUDIO, "scripts", "sync_timeline.py"), "--manifest", man, "--out", TL]
    if os.path.exists(tr):
        cmd += ["--transcript", tr]
    else:
        print("[WARN] belum ada transcript.json: durasi diperkirakan dari jumlah kata (jalankan `reditor stick transcribe`).")
    sh(cmd, cwd=STUDIO)
    if os.path.exists(tr):
        sh([sys.executable, os.path.join(STUDIO, "scripts", "stick_captions.py"), TL], cwd=STUDIO, stdout=subprocess.DEVNULL)
    t = json.load(open(TL))
    m = json.load(open(man))
    for k in ("keywords", "bigWords", "thumbnail", "upload"):  # kolom manifest yang tidak dibawa sync_timeline
        if k in m:
            t[k] = m[k]
    t["slug"] = slug
    json.dump(t, open(TL, "w"), ensure_ascii=False, indent=1)
    sh([sys.executable, os.path.join(ROOT, "editor", "gen_stick_audio.py"), slug])
    t = json.load(open(TL))  # musik baru ada setelah gen_stick_audio (sync membuang musicPath yang belum ada)
    if m.get("musicPath") and os.path.exists(os.path.join(STUDIO, "public", m["musicPath"])):
        t["musicPath"], t["musicVolume"] = m["musicPath"], m.get("musicVolume", 0.1)
        json.dump(t, open(TL, "w"), ensure_ascii=False, indent=1)
    print(f"OK timeline aktif = {slug} ({t['fullDurationInFrames'] / 30:.1f} dtk, {len(t['fullScenes'])} adegan)")


# ---------------------------------------------------------------- still / sheet
def bundle():
    b = os.path.join(OUT, ".bundle")
    sh(["npx", "remotion", "bundle", "src/index.ts", "--out-dir", b], cwd=STUDIO, stdout=subprocess.DEVNULL)
    return b


def still(slug, frames):
    aktif(slug)
    t = json.load(open(TL))
    if not frames:
        frames = [s["startFrame"] + int(s["durationInFrames"] * 0.7) for s in t["fullScenes"]]
    b = bundle()
    d = os.path.join(OUT, f"{slug}_stills")
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)
    for f in frames:
        sh(["npx", "remotion", "still", b, "StickExplainer", os.path.join(d, f"f{int(f):05d}.jpg"), f"--frame={int(f)}", "--scale=0.5",
            "--image-format=jpeg", *remotion_flags()], cwd=STUDIO, stdout=subprocess.DEVNULL)
    cols = 6 if len(frames) > 6 else len(frames)
    rows = -(-len(frames) // cols)
    sheet = os.path.join(OUT, f"{slug}_sheet.jpg")
    sh(["ffmpeg", "-v", "error", "-y", "-pattern_type", "glob", "-i", os.path.join(d, "*.jpg"),
        "-vf", f"scale=270:-1,tile={cols}x{rows}:padding=6:color=white", "-frames:v", "1", sheet])
    print("OK", sheet)


# ---------------------------------------------------------------- thumbnail
def thumb(slug):
    aktif(slug)
    t = json.load(open(TL))
    th = t.get("thumbnail") or {}
    teks = th.get("text") or [t.get("projectTitle", slug).upper()]
    b = bundle()
    outs = []
    for i, tx in enumerate(teks):
        o = os.path.join(OUT, f"{slug}_thumb{i + 1}.jpg")
        props = json.dumps({"text": tx, "variant": i})
        sh(["npx", "remotion", "still", b, "StickThumb", o, f"--props={props}", "--image-format=jpeg", "--jpeg-quality=92", *remotion_flags()],
           cwd=STUDIO, stdout=subprocess.DEVNULL)
        outs.append(o)
    cover = os.path.join(OUT, f"{slug}_cover.jpg")
    sh(["npx", "remotion", "still", b, "StickExplainer", cover, f"--frame={th.get('coverFrame', 20)}", "--image-format=jpeg", *remotion_flags()],
       cwd=STUDIO, stdout=subprocess.DEVNULL)
    print("OK thumbnail:", *outs, "| cover Shorts:", cover)
    return outs + [cover]


# ---------------------------------------------------------------- srt / caption
def ts(sec):
    ms = int(round(sec * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def srt(slug, path):
    t = json.load(open(TL))
    fps = t.get("fps", 30)
    words = [dict(w, s0=(sc["startFrame"] + w["startFrame"]) / fps, s1=(sc["startFrame"] + w["endFrame"]) / fps)
             for sc in t["fullScenes"] for w in sc.get("wordTimings", [])]
    cues, cur = [], []
    for w in words:
        cur.append(w)
        line = " ".join(x["word"] for x in cur)
        if len(line) >= 34 or cur[-1]["s1"] - cur[0]["s0"] >= 2.6 or re.search(r"[.?!]$", w["word"]):
            cues.append(cur)
            cur = []
    if cur:
        cues.append(cur)
    with open(path, "w", encoding="utf-8") as f:
        for i, c in enumerate(cues, 1):
            f.write(f"{i}\n{ts(c[0]['s0'])} --> {ts(max(c[-1]['s1'], c[0]['s0'] + 0.5))}\n{' '.join(x['word'] for x in c)}\n\n")
    return len(cues)


def caption(slug, path):
    t = json.load(open(TL))
    up = t.get("upload") or {}
    lines = []
    if up.get("title"):
        lines += ["JUDUL", up["title"], ""]
    if (t.get("thumbnail") or {}).get("text"):
        lines += ["TEKS THUMBNAIL", *t["thumbnail"]["text"], ""]
    lines += ["DESKRIPSI", up.get("description", ""), ""]
    if t.get("sources"):
        lines.append("Sumber:")
        lines += [f"{i}. {s['full']}. {s['url']}" for i, s in enumerate(t["sources"], 1)]
        lines.append("")
    if up.get("hashtags"):
        lines.append(" ".join(up["hashtags"]))
    lines += ["", "KOMENTAR PIN (sumber):", "Sumber video ini: " + " · ".join(f"{s['short']} {s['url']}" for s in t.get("sources", []))]
    open(path, "w", encoding="utf-8").write("\n".join(lines).strip() + "\n")


# ---------------------------------------------------------------- render
def loudnorm(src, dst):
    """Loudness 2-pass: ukur dulu, lalu normalisasi linear ke -14 LUFS / TP -1.5 (VO tidak diubah tempo/timing-nya)."""
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", src, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
                       capture_output=True, text=True, check=True)
    m = json.loads(r.stderr[r.stderr.rindex("{"):r.stderr.rindex("}") + 1])
    af = (f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
          f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true")
    sh(["ffmpeg", "-v", "error", "-y", "-i", src, "-c:v", "copy", "-af", af, "-ar", "48000", "-c:a", "aac", "-b:a", "192k", dst])
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", dst, "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True)
    i = re.findall(r"I:\s+(-?[\d.]+) LUFS", r.stderr)
    p = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", r.stderr)
    return (i[-1] if i else "?"), (p[-1] if p else "?")


def render(slug, ver):
    aktif(slug)
    os.makedirs(OUT, exist_ok=True)
    raw = os.path.join(OUT, f"{slug}_{ver}_raw.mp4")
    fin = os.path.join(OUT, f"{slug}_{ver}.mp4")
    t0 = time.time()
    sh(["npx", "remotion", "render", "src/index.ts", "StickExplainer", raw, f"--concurrency={os.environ.get('REDITOR_CONCURRENCY', '2')}",
        *remotion_flags()], cwd=STUDIO)
    lufs, peak = loudnorm(raw, fin)
    n = srt(slug, os.path.join(OUT, f"{slug}_{ver}.srt"))
    caption(slug, os.path.join(OUT, f"{slug}_caption.txt"))
    dst = os.path.join(GALERI, slug)
    if os.path.isdir("/sdcard"):
        os.makedirs(dst, exist_ok=True)
        for f in [fin, os.path.join(OUT, f"{slug}_{ver}.srt"), os.path.join(OUT, f"{slug}_caption.txt"), *glob.glob(os.path.join(OUT, f"{slug}_thumb*.jpg")),
                  *glob.glob(os.path.join(OUT, f"{slug}_cover.jpg"))]:
            if os.path.exists(f):
                shutil.copy(f, dst)
    print(f"OK {fin}  ({time.time() - t0:.0f} dtk) | loudness {lufs} LUFS, puncak {peak} dBFS | SRT {n} baris | galeri: {dst}")


def main():
    a = sys.argv[1:]
    if not a or a[0] in ("-h", "--help", "help"):
        print(__doc__)
        return
    cmd, rest = a[0], a[1:]
    if cmd == "new" and rest:
        new(rest[0])
    elif cmd == "transcribe" and len(rest) == 2:
        transcribe(*rest)
    elif cmd == "build" and rest:
        build(rest[0])
    elif cmd == "still" and rest:
        still(rest[0], rest[1:])
    elif cmd == "thumb" and rest:
        thumb(rest[0])
    elif cmd == "render" and rest:
        render(rest[0], rest[1] if len(rest) > 1 else "v1")
    else:
        print(__doc__)
        sys.exit(2)


if __name__ == "__main__":
    main()
