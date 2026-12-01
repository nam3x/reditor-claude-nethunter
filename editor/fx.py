#!/usr/bin/env python3
"""
fx.py — pustaka efek ala CapCut untuk Mode Editor (ffmpeg, CPU arm64).

Dipakai otomatis oleh reditor_edit.py lewat edit.json:
  klip  "effects":   [ {"type": "shake", "start": 0.5, "end": 1.2, ...}, {"type": "textBehind", "text": "HALO"} ]
  klip  "transition": {"type": "whip"}            # preset (lihat TRANSITIONS) atau nama xfade apa pun
  global "texts":    [ {"text": "Judul", "start": 1, "end": 3, "anim": "pop", "y": 0.3} ]

CLI:
  python3 editor/fx.py list                         # katalog efek, transisi, animasi teks
  python3 editor/fx.py coba raw-footage/x.mp4 --in 2 --dur 3 --fx '[{"type":"textBehind","text":"HALO"}]'
        -> out/fx_coba.mp4 + out/fx_coba.jpg (strip 4 frame)  — uji satu efek tanpa render penuh
  python3 editor/fx.py matte studio/out/klip.mp4 [--model cepat]  # matte orang saja (debug)

Efek bertanda [matte] memakai segmentasi orang (u2net_human_seg / u2netp, ONNX) yang dihitung ±8 fps lalu
diinterpolasi; hasil di-cache di .reditor-work/matte_*.mkv sehingga render ulang tidak menghitung ulang.
"""
import argparse
import hashlib
import json
import math
import os
import random
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
WORK = os.path.join(ROOT, ".reditor-work")
MODELS = os.path.join(ROOT, "editor", "models")
SFX = "VFX/sfx"

# ----------------------------------------------------------------------------- katalog
EFFECTS = {
    # --- kamera / gerak
    "shake":      "goyang kamera. amp px (18), speed (1)",
    "zoomPulse":  "punch-zoom di detik tertentu. at [dtk..] (relatif klip), amount (0.12)",
    "zoomIn":     "zoom pelan sepanjang window. amount (0.15)",
    "zoomOut":    "kebalikan zoomIn. amount (0.15)",
    "spinIn":     "masuk berputar + zoom di awal klip. dur (0.4)",
    "freeze":     "bekukan frame. at (dtk), dur (dtk) — panjang klip tetap",
    "reverse":    "putar mundur (klip pendek saja)",
    "mirror":     "cermin horizontal",
    # --- glitch / retro
    "glitch":     "glitch acak (RGB split + noise + geser). intensity 1-3, bursts (4)",
    "rgbSplit":   "pecah warna konstan. amount px (10)",
    "vhs":        "VHS: chroma shift, noise, scanline, blur tipis",
    "pixelate":   "pixel blok. size (24)",
    "ghost":      "jejak bayangan (echo). decay (0.93)",
    "motionBlur": "blur gerak. frames (3)",
    "dirBlur":    "blur searah (whip). x (40), y (1)",
    # --- cahaya / warna
    "flash":      "kilat putih. at [dtk..], strength (0.7)",
    "blurIn":     "dari blur ke tajam. dur (0.5), sigma (30)",
    "blurOut":    "dari tajam ke blur di akhir. dur (0.5)",
    "bw":         "hitam putih", "sepia": "sepia", "vintage": "kurva vintage", "invert": "negatif",
    "adjust":     "brightness (-1..1), contrast (1), saturation (1), gamma (1)",
    "sharpen":    "pertajam. amount (1.0)",
    "letterbox":  "bar sinema. ratio (2.39)",
    "vignette":   "vignette per klip. strength (0.4)",
    # --- berbasis segmentasi orang
    "textBehind": "[matte] TEKS DI BELAKANG KEPALA/ORANG. text, + gaya teks (lihat TEXT)",
    "bgBlur":     "[matte] latar blur (mode potret). sigma (18)",
    "colorPop":   "[matte] orang berwarna, latar hitam-putih",
    "bgColor":    "[matte] ganti latar dengan warna. color (#111111)",
    "bgImage":    "[matte] ganti latar dengan gambar/video. file",
    "outline":    "[matte] garis tepi di sekeliling orang (stroke). color (#FFFFFF), width (10)",
    "glow":       "[matte] cahaya di sekeliling orang. color (#E8C27A), size (24), opacity (0.8)",
}
MATTE_FX = {"textBehind", "bgBlur", "colorPop", "bgColor", "bgImage", "outline", "glow"}

# preset transisi: xfade + efek tepi (ekor klip A / kepala klip B) + SFX otomatis
TRANSITIONS = {
    "whip":      {"xfade": "smoothleft", "d": 0.25, "edge": {"type": "dirBlur", "x": 60}, "edgeD": 0.15, "sfx": "whoosh_soft"},
    "whipUp":    {"xfade": "smoothup", "d": 0.25, "edge": {"type": "dirBlur", "x": 1, "y": 60}, "edgeD": 0.15, "sfx": "whoosh_soft"},
    "zoom":      {"xfade": "zoomin", "d": 0.3, "edge": {"type": "zoomIn", "amount": 0.12}, "edgeD": 0.15, "sfx": "whoosh_soft"},
    "flash":     {"xfade": "fadewhite", "d": 0.3, "sfx": "click"},
    "glitch":    {"xfade": "pixelize", "d": 0.25, "edge": {"type": "glitch", "intensity": 3, "bursts": 99}, "edgeD": 0.2, "sfx": "click"},
    "blur":      {"xfade": "hblur", "d": 0.4},
    "dip":       {"xfade": "fadeblack", "d": 0.4},
    "spin":      {"xfade": "fade", "d": 0.2, "head": {"type": "spinIn", "dur": 0.35}, "sfx": "whoosh_soft"},
    "slice":     {"xfade": "hlslice", "d": 0.35, "sfx": "whoosh_soft"},
    "circle":    {"xfade": "circleopen", "d": 0.4},
    "squeeze":   {"xfade": "squeezeh", "d": 0.35},
    "cover":     {"xfade": "coverleft", "d": 0.3, "sfx": "whoosh_soft"},
    "radial":    {"xfade": "radial", "d": 0.4},
    "pixel":     {"xfade": "pixelize", "d": 0.35},
}
XFADE_ALL = ("fade wipeleft wiperight wipeup wipedown slideleft slideright slideup slidedown circlecrop rectcrop "
             "distance fadeblack fadewhite radial smoothleft smoothright smoothup smoothdown circleopen circleclose "
             "vertopen vertclose horzopen horzclose dissolve pixelize diagtl diagtr diagbl diagbr hlslice hrslice "
             "vuslice vdslice hblur fadegrays wipetl wipetr wipebl wipebr squeezeh squeezev zoomin fadefast fadeslow "
             "hlwind hrwind vuwind vdwind coverleft coverright coverup coverdown revealleft revealright revealup "
             "revealdown").split()

TEXT = {
    "anim": "pop | bounce | rise | slide | typewriter | zoomOut | fade | none",
    "gaya": "font (Inter), size px@1080x1920 (96), color, outline (0), outlineColor, shadow (2), bold (true), "
            "box (warna latar kotak), glow (warna), uppercase, spacing, x/y (0..1, tengah teks), start/end (dtk)",
}


def resolve_transition(tr):
    """-> (nama xfade, durasi, preset|None). 'cut' -> ('cut', 0, None)."""
    tr = tr or {}
    typ = tr.get("type", "cut")
    if typ == "cut":
        return "cut", 0.0, None
    if typ in TRANSITIONS:
        p = TRANSITIONS[typ]
        return p["xfade"], float(tr.get("duration", p["d"])), p
    if typ not in XFADE_ALL:
        print(f"  [WARN] transisi '{typ}' tidak dikenal -> fade", file=sys.stderr)
        typ = "fade"
    return typ, float(tr.get("duration", 0.35)), None


# ----------------------------------------------------------------------------- util
def esc_path(p):
    return p.replace("\\", "\\\\").replace(":", "\\:").replace("'", "\\'").replace(",", "\\,")


def ass_color(hex_rgb, alpha="00"):
    h = (hex_rgb or "#FFFFFF").lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    return f"&H{alpha}{h[4:6]}{h[2:4]}{h[0:2]}".upper()


def ass_time(t):
    t = max(0.0, t)
    cs = int(round(t * 100))
    return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"


def _f(v):
    return f"{float(v):.4f}".rstrip("0").rstrip(".")


# ----------------------------------------------------------------------------- teks animasi (ASS)
def text_style_events(texts, w, h, prefix="T"):
    """texts -> (style lines, dialogue lines). Waktu relatif timeline ASS-nya."""
    scale = h / (1920 if h > w else 1080)
    styles, events = [], []
    for i, t in enumerate(texts):
        name = f"{prefix}{i}"
        size = float(t.get("size", 96)) * scale
        bold = -1 if t.get("bold", True) else 0
        ol = float(t.get("outline", 0)) * scale
        shd = float(t.get("shadow", 2)) * scale
        col = t.get("color", "#FFFFFF")
        border = 3 if t.get("box") else 1
        outc = t.get("box") or t.get("outlineColor", "#000000")
        if t.get("box"):
            ol = max(ol, 14 * scale)
        styles.append(
            f"Style: {name},{t.get('font', 'Inter')},{size:.0f},{ass_color(col)},{ass_color(col)},{ass_color(outc)},"
            f"&H80000000,{bold},0,0,0,100,100,{_f(t.get('spacing', 0))},0,{border},{ol:.1f},{shd:.1f},5,20,20,20,1")
        x, y = int(float(t.get("x", 0.5)) * w), int(float(t.get("y", 0.35)) * h)
        st, en = float(t.get("start", 0)), float(t.get("end", t.get("start", 0) + 2.5))
        raw = str(t.get("text", "")).replace("{", "(").replace("}", ")")
        if t.get("uppercase"):
            raw = raw.upper()
        txt = raw.replace("\n", "\\N")
        glow = f"\\3c{ass_color(t['glow'])}\\bord{8*scale:.0f}\\blur{10*scale:.0f}" if t.get("glow") else ""
        anim = t.get("anim", "pop")
        out_fade = int(t.get("fadeOut", 150))
        if anim == "pop":
            tag = f"\\pos({x},{y})\\fscx20\\fscy20\\t(0,160,\\fscx112\\fscy112)\\t(160,260,\\fscx100\\fscy100)\\fad(60,{out_fade})"
        elif anim == "bounce":
            tag = (f"\\pos({x},{y})\\fscx0\\fscy0\\t(0,140,\\fscx125\\fscy125)\\t(140,240,\\fscx92\\fscy92)"
                   f"\\t(240,330,\\fscx104\\fscy104)\\t(330,400,\\fscx100\\fscy100)\\fad(0,{out_fade})")
        elif anim == "rise":
            tag = f"\\move({x},{y + int(70*scale)},{x},{y},0,320)\\fad(220,{out_fade})"
        elif anim == "slide":
            tag = f"\\move({-w//2},{y},{x},{y},0,300)\\fad(0,{out_fade})"
        elif anim == "zoomOut":
            tag = f"\\pos({x},{y})\\fscx180\\fscy180\\t(0,300,0.6,\\fscx100\\fscy100)\\fad(200,{out_fade})"
        elif anim == "typewriter":
            per = float(t.get("charMs", 55))
            chars = []
            k = 0
            for part in txt.split("\\N"):
                seg = "".join(f"{{\\alpha&HFF&\\t({int((k + j) * per)},{int((k + j) * per) + 1},\\alpha&H00&)}}{c}"
                              for j, c in enumerate(part))
                k += len(part)
                chars.append(seg)
            txt = "\\N".join(chars)
            tag = f"\\pos({x},{y})\\fad(0,{out_fade})"
        elif anim == "fade":
            tag = f"\\pos({x},{y})\\fad(300,{out_fade})"
        else:
            tag = f"\\pos({x},{y})"
        events.append(f"Dialogue: 3,{ass_time(st)},{ass_time(en)},{name},,0,0,0,,{{{tag}{glow}}}{txt}")
    return styles, events


def write_text_ass(texts, w, h, path):
    styles, events = text_style_events(texts, w, h)
    head = ["[Script Info]", "ScriptType: v4.00+", f"PlayResX: {w}", f"PlayResY: {h}", "WrapStyle: 2", "",
            "[V4+ Styles]",
            "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, "
            "Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, "
            "MarginR, MarginV, Encoding", *styles, "", "[Events]",
            "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text", *events]
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(head) + "\n")
    return path


def subtitles_filter(ass):
    fonts = os.path.join(ROOT, "studio", "public", "fonts")
    return f"subtitles='{esc_path(ass)}'" + (f":fontsdir='{esc_path(fonts)}'" if os.path.isdir(fonts) else "")


# ----------------------------------------------------------------------------- efek video (tanpa matte)
def _filter_for(e, w, h, fps, total, uid):
    """-> string filter (rantai linier, ukuran keluaran tetap w x h) atau None."""
    t = e["type"]
    s0 = float(e.get("start", 0))
    if t == "shake":
        a = int(e.get("amp", 18)) // 2 * 2 or 2
        sp = float(e.get("speed", 1))
        return (f"scale={w + 2*a}:{h + 2*a},crop={w}:{h}:"
                f"x='{a}+{a}*sin(t*{31*sp:.2f})*cos(t*{17*sp:.2f})':y='{a}+{a}*sin(t*{23*sp:.2f}+1.3)'")
    if t in ("zoomPulse", "zoomIn", "zoomOut"):
        A = float(e.get("amount", 0.12 if t == "zoomPulse" else 0.15))
        if t == "zoomPulse":
            ats = e.get("at", [s0]) if isinstance(e.get("at", [s0]), list) else [e["at"]]
            z = "+".join(f"{A}*exp(-(t-{float(x):.3f})*7)*gte(t,{float(x):.3f})" for x in ats)
        else:
            en = float(e.get("end", total))
            p = f"clip((t-{s0:.3f})/{max(0.05, en - s0):.3f},0,1)"
            z = f"{A}*{p}" if t == "zoomIn" else f"{A}*(1-{p})"
        return (f"scale=w='trunc({w}*(1+{z})/2)*2':h='trunc({h}*(1+{z})/2)*2':eval=frame:flags=bicubic,"
                f"crop={w}:{h}:(iw-{w})/2:(ih-{h})/2")
    if t == "spinIn":
        d = float(e.get("dur", 0.4))
        p = f"clip((t-{s0:.3f})/{d:.3f},0,1)"
        ang = f"(1-{p})*(1-{p})*{math.pi:.4f}*0.5"
        return (f"scale=w='trunc({w}*(1+0.5*(1-{p}))/2)*2':h='trunc({h}*(1+0.5*(1-{p}))/2)*2':eval=frame,"
                f"rotate=a='{ang}':ow={w}:oh={h}:c=black")
    if t == "freeze":
        at, d = float(e.get("at", 0.5)), float(e.get("dur", 0.6))
        return f"loop=loop={int(d*fps)}:size=1:start={int(at*fps)},setpts=N/{fps}/TB"
    if t == "reverse":
        return "reverse"
    if t == "mirror":
        return "hflip"
    if t == "glitch":
        k = int(e.get("intensity", 2))
        return (f"scale={w + 40*k}:{h},crop={w}:{h}:x='{20*k}+{20*k}*sin(t*173)*sin(t*61)':y=0,"
                f"rgbashift=rh={-8*k}:bh={8*k}:gv={3*k},noise=alls={10+8*k}:allf=t+u,eq=contrast=1.15")
    if t == "rgbSplit":
        a = int(e.get("amount", 10))
        return f"rgbashift=rh={-a}:bh={a}"
    if t == "vhs":
        return ("chromashift=cbh=5:crh=-5,noise=alls=14:allf=t,eq=saturation=1.25:contrast=1.06,gblur=sigma=0.7,"
                "drawgrid=w=iw:h=4:t=1:c=black@0.22")
    if t == "pixelate":
        b = int(e.get("size", 24))
        return f"pixelize=w={b}:h={b}"
    if t == "ghost":
        return f"lagfun=decay={float(e.get('decay', 0.93))}"
    if t == "motionBlur":
        return f"tmix=frames={int(e.get('frames', 3))}"
    if t == "dirBlur":
        return f"avgblur=sizeX={int(e.get('x', 40))}:sizeY={int(e.get('y', 1))}"
    if t == "flash":
        ats = e.get("at", [s0]) if isinstance(e.get("at", [s0]), list) else [e["at"]]
        S = float(e.get("strength", 0.7))
        b = "+".join(f"{S}*exp(-pow((t-{float(x):.3f})/0.07,2))" for x in ats)
        return f"eq=brightness='min(1,{b})':eval=frame"
    if t == "bw":
        return "hue=s=0"
    if t == "sepia":
        return "colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131"
    if t == "vintage":
        return "curves=preset=vintage"
    if t == "invert":
        return "negate"
    if t == "adjust":
        return (f"eq=brightness={_f(e.get('brightness', 0))}:contrast={_f(e.get('contrast', 1))}:"
                f"saturation={_f(e.get('saturation', 1))}:gamma={_f(e.get('gamma', 1))}")
    if t == "sharpen":
        return f"unsharp=5:5:{_f(e.get('amount', 1.0))}"
    if t == "letterbox":
        bar = max(0, int((h - w / float(e.get("ratio", 2.39))) / 2)) if w > h else int(h * 0.11)
        return f"drawbox=0:0:iw:{bar}:black:fill,drawbox=0:ih-{bar}:iw:{bar}:black:fill"
    if t == "vignette":
        return f"vignette=angle={0.35 + float(e.get('strength', 0.4))*0.5:.3f}"
    return None


# efek yang sudah mengatur waktunya sendiri (tidak perlu window/overlay)
SELF_TIMED = {"zoomPulse", "zoomIn", "zoomOut", "spinIn", "freeze", "flash", "blurIn", "blurOut"}


def video_chain(src_label, effects, w, h, fps, total, uid="e"):
    """Rangkai efek non-matte. -> (potongan graph tanpa ';' awal, label keluaran)."""
    parts, last = [], src_label
    for k, e in enumerate(effects or []):
        t = e.get("type")
        if t in MATTE_FX:
            continue
        n = f"{uid}{k}"
        if t in ("blurIn", "blurOut"):
            d, sg = float(e.get("dur", 0.5)), float(e.get("sigma", 30))
            st = float(e.get("start", 0 if t == "blurIn" else max(0, total - d)))
            fd = f"fade=t=out:st={st:.3f}:d={d:.3f}:alpha=1" if t == "blurIn" else f"fade=t=in:st={st:.3f}:d={d:.3f}:alpha=1"
            parts.append(f"[{last}]split[{n}a][{n}b];[{n}b]gblur=sigma={sg},format=yuva420p,{fd}[{n}c];"
                         f"[{n}a][{n}c]overlay=format=auto[{n}]")
            last = n
            continue
        if t == "glitch" and "start" not in e:
            # semburan acak (deterministik per klip) — bukan sepanjang klip
            rnd = random.Random(int(e.get("seed", 7)) + k)
            nb = min(int(e.get("bursts", 4)), 99)
            wins = []
            if nb >= 99:
                wins = [(0, total)]
            else:
                for _ in range(nb):
                    a = rnd.uniform(0, max(0.01, total - 0.2))
                    wins.append((a, a + rnd.uniform(0.06, 0.18)))
            en_expr = "+".join(f"between(t,{a:.3f},{b:.3f})" for a, b in wins)
            filt = _filter_for(e, w, h, fps, total, n)
            parts.append(f"[{last}]split[{n}a][{n}b];[{n}b]{filt}[{n}c];[{n}a][{n}c]overlay=enable='{en_expr}'[{n}]")
            last = n
            continue
        filt = _filter_for(e, w, h, fps, total, n)
        if not filt:
            print(f"  [WARN] efek '{t}' tidak dikenal (dilewati). Lihat: reditor fx list", file=sys.stderr)
            continue
        s, en = e.get("start"), e.get("end")
        if t in SELF_TIMED or (s is None and en is None):
            parts.append(f"[{last}]{filt}[{n}]")
        else:
            s, en = float(s or 0), float(en if en is not None else total + 1)
            parts.append(f"[{last}]split[{n}a][{n}b];[{n}b]{filt}[{n}c];"
                         f"[{n}a][{n}c]overlay=enable='between(t,{s:.3f},{en:.3f})'[{n}]")
        last = n
    return ";".join(parts), last


# ----------------------------------------------------------------------------- matte orang (segmentasi)
_SESS = {}


def _session(model):
    import onnxruntime as ort
    fn = {"cepat": "u2netp.onnx", "akurat": "u2net_human_seg.onnx"}[model]
    path = os.path.join(MODELS, fn)
    if not os.path.exists(path):
        alt = os.path.join(MODELS, "u2netp.onnx" if model == "akurat" else "u2net_human_seg.onnx")
        if os.path.exists(alt):
            print(f"  [WARN] {fn} tidak ada, pakai {os.path.basename(alt)}", file=sys.stderr)
            path = alt
        else:
            sys.exit("[ERROR] model segmentasi belum ada -> jalankan: reditor models")
    if path not in _SESS:
        so = ort.SessionOptions()
        so.intra_op_num_threads = max(1, (os.cpu_count() or 2) - 1)
        _SESS[path] = ort.InferenceSession(path, so, providers=["CPUExecutionProvider"])
    return _SESS[path]


def _probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries",
                          "stream=width,height,nb_read_packets,r_frame_rate", "-of", "json", path],
                         capture_output=True, text=True).stdout
    s = json.loads(out)["streams"][0]
    num, den = s["r_frame_rate"].split("/")
    return int(s["width"]), int(s["height"]), int(s["nb_read_packets"]), float(num) / float(den)


def make_matte(video, model="akurat", step_fps=8, outline_px=0, glow_px=0):
    """Matte orang seukuran-frame (skala kecil) untuk setiap frame `video`. -> {'m': path, 'o': path|None, 'g': ...}"""
    import numpy as np
    import cv2
    st = os.stat(video)
    key = hashlib.sha1(json.dumps([os.path.abspath(video), st.st_size, int(st.st_mtime), model, step_fps,
                                   outline_px, glow_px]).encode(), usedforsecurity=False).hexdigest()[:12]
    os.makedirs(WORK, exist_ok=True)
    outs = {"m": os.path.join(WORK, f"matte_{key}.mkv"),
            "o": os.path.join(WORK, f"matte_{key}_o.mkv") if outline_px else None,
            "g": os.path.join(WORK, f"matte_{key}_g.mkv") if glow_px else None}
    if all(p is None or os.path.exists(p) for p in outs.values()):
        print(f"  [cache] matte {os.path.basename(video)}")
        return outs
    W, H, N, fps = _probe(video)
    mw = 540 if W >= H else int(540 * W / H) // 2 * 2
    mh = int(mw * H / W) // 2 * 2
    sess = _session(model)
    iname = sess.get_inputs()[0].name
    step = max(1, int(round(fps / step_fps)))
    # dekode semua frame kecil (BGR) lalu inferensi tiap `step` frame
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", video, "-vf", f"scale={mw}:{mh}", "-f", "rawvideo",
                          "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE)
    frames = []
    while True:
        b = p.stdout.read(mw * mh * 3)
        if len(b) < mw * mh * 3:
            break
        frames.append(np.frombuffer(b, np.uint8).reshape(mh, mw, 3))
    p.wait()
    N = len(frames)
    idx = sorted(set(list(range(0, N, step)) + [N - 1]))
    mean = np.array([0.485, 0.456, 0.406], np.float32)
    std = np.array([0.229, 0.224, 0.225], np.float32)
    samples = {}
    print(f"  matte ({model}): {len(idx)} sampel dari {N} frame …", flush=True)
    for _j, i in enumerate(idx):
        x = cv2.resize(cv2.cvtColor(frames[i], cv2.COLOR_BGR2RGB), (320, 320)).astype(np.float32) / 255.0
        x = ((x - mean) / std).transpose(2, 0, 1)[None]
        o = sess.run(None, {iname: x})[0][0, 0]
        o = (o - o.min()) / (o.max() - o.min() + 1e-9)
        m = cv2.resize(o, (mw, mh), interpolation=cv2.INTER_CUBIC)
        samples[i] = np.clip((m - 0.2) / 0.6, 0, 1)  # kontras tepi
    writers = {}
    for k, path in outs.items():
        if path:
            writers[k] = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray",
                                           "-s", f"{mw}x{mh}", "-r", f"{fps:.4f}", "-i", "-", "-c:v", "ffv1", path],
                                          stdin=subprocess.PIPE)
    ko = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * outline_px + 1,) * 2) if outline_px else None
    kg = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * glow_px + 1,) * 2) if glow_px else None
    prev = None
    for i in range(N):
        a = max(s for s in idx if s <= i)
        b = min(s for s in idx if s >= i)
        m = samples[a] if a == b else samples[a] + (samples[b] - samples[a]) * ((i - a) / (b - a))
        if prev is not None:
            m = 0.6 * m + 0.4 * prev  # redam kedip antar sampel
        prev = m
        u8 = (m * 255).astype(np.uint8)
        writers["m"].stdin.write(u8.tobytes())
        if "o" in writers:
            writers["o"].stdin.write(cv2.dilate(u8, ko).tobytes())
        if "g" in writers:
            g = cv2.GaussianBlur(cv2.dilate(u8, kg), (0, 0), glow_px * 0.8)
            writers["g"].stdin.write(g.tobytes())
    for wr in writers.values():
        wr.stdin.close(); wr.wait()
    return outs


def matte_pass(clip_path, effects, w, h, fps, total, preview=False):
    """Lapis efek [matte] ke klip yang sudah dinormalkan. -> path baru (cache)."""
    mfx = [e for e in (effects or []) if e.get("type") in MATTE_FX]
    if not mfx:
        return clip_path
    key = hashlib.sha1(json.dumps([clip_path, mfx, w, h, fps]).encode(), usedforsecurity=False).hexdigest()[:12]
    out = os.path.join(WORK, f"mfx_{key}.mp4")
    if os.path.exists(out):
        print("  [cache] efek matte")
        return out
    model = next((e.get("model") for e in mfx if e.get("model")), "akurat")
    step = int(next((e.get("matteFps") for e in mfx if e.get("matteFps")), 8))
    scale_px = 540 / max(w, h) if w >= h else 540 / w
    ol = next((e for e in mfx if e["type"] == "outline"), None)
    gl = next((e for e in mfx if e["type"] == "glow"), None)
    o_px = int(float(ol.get("width", 10)) * scale_px) + 1 if ol else 0
    g_px = int(float(gl.get("size", 24)) * scale_px) + 1 if gl else 0
    mt = make_matte(clip_path, model, step, o_px, g_px)
    inputs = ["-i", clip_path, "-i", mt["m"]]
    n_in = 2
    g = [f"[1:v]scale={w}:{h}:flags=bicubic,format=gray,gblur=sigma=1.2[m]", "[0:v]split=2[bg0][fgsrc]"]
    bg = "bg0"
    for k, e in enumerate(mfx):
        t = e["type"]
        if t == "bgBlur":
            g.append(f"[{bg}]gblur=sigma={_f(e.get('sigma', 18))}[bgb{k}]"); bg = f"bgb{k}"
        elif t == "colorPop":
            g.append(f"[{bg}]hue=s=0[bgc{k}]"); bg = f"bgc{k}"
        elif t == "bgColor":
            g.append(f"color=c={e.get('color', '#111111')}:s={w}x{h}:r={fps}:d={total + 1:.3f}[bgk{k}]"); bg = f"bgk{k}"
        elif t == "bgImage":
            fp = os.path.join(ROOT, e["file"])
            img = fp.lower().endswith((".jpg", ".jpeg", ".png", ".webp"))
            inputs += (["-loop", "1", "-t", f"{total + 1:.3f}", "-i", fp] if img
                       else ["-stream_loop", "-1", "-t", f"{total + 1:.3f}", "-i", fp])
            g.append(f"[{n_in}:v]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},fps={fps},setsar=1[bgi{k}]")
            bg = f"bgi{k}"; n_in += 1
    # teks di belakang orang (di atas latar, di bawah orang)
    behind = [e for e in mfx if e["type"] == "textBehind"]
    if behind:
        texts = []
        for e in behind:
            d = {"size": 260, "y": 0.27, "anim": "rise", "shadow": 0, "font": "Inter", "start": 0, "end": total}
            d.update({k: v for k, v in e.items() if k not in ("type", "model", "matteFps")})
            texts.append(d)
        ass = write_text_ass(texts, w, h, os.path.join(WORK, f"behind_{key}.ass"))
        g.append(f"[{bg}]{subtitles_filter(ass)}[bgt]"); bg = "bgt"
    if gl:
        inputs += ["-i", mt["g"]]
        g.append(f"[{n_in}:v]scale={w}:{h},format=gray,lut=c0='val*{float(gl.get('opacity', 0.8)):.2f}'[gm];"
                 f"color=c={gl.get('color', '#E8C27A')}:s={w}x{h}:r={fps}:d={total + 1:.3f}[gc];"
                 f"[gc][gm]alphamerge[gl];[{bg}][gl]overlay=shortest=1[bgg]")
        bg = "bgg"; n_in += 1
    if ol:
        inputs += ["-i", mt["o"]]
        g.append(f"[{n_in}:v]scale={w}:{h},format=gray[om];"
                 f"color=c={ol.get('color', '#FFFFFF')}:s={w}x{h}:r={fps}:d={total + 1:.3f}[oc];"
                 f"[oc][om]alphamerge[ol];[{bg}][ol]overlay=shortest=1[bgo]")
        bg = "bgo"; n_in += 1
    g.append("[fgsrc][m]alphamerge[fg]")
    g.append(f"[{bg}][fg]overlay=shortest=1,format=yuv420p[vout]")
    cmd = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *inputs, "-filter_complex", ";".join(g),
           "-map", "[vout]", "-an", "-c:v", "libx264", "-preset", "ultrafast" if preview else "veryfast",
           "-crf", "18", "-pix_fmt", "yuv420p", "-r", str(fps), out]
    r = subprocess.run(cmd)
    if r.returncode != 0:
        sys.exit("[ERROR] efek matte gagal (lihat pesan ffmpeg).")
    return out


# ----------------------------------------------------------------------------- CLI
def cmd_list(_):
    print("EFEK KLIP  (edit.json -> clips[i].effects[]; semua boleh punya start/end dtk relatif klip)")
    for k, v in EFFECTS.items():
        print(f"  {k:<11} {v}")
    print("\nTRANSISI PRESET  (clips[i].transition.type; +SFX otomatis, matikan dengan \"sfx\": false)")
    for k, v in TRANSITIONS.items():
        extra = " + ".join(x for x in [v["xfade"], (v.get("edge") or v.get("head") or {}).get("type"), v.get("sfx")] if x)
        print(f"  {k:<9} {v['d']:.2f}s  {extra}")
    print("\nXFADE MENTAH:", " ".join(XFADE_ALL))
    print("\nTEKS ANIMASI  (edit.json -> texts[] global, juga gaya untuk textBehind)")
    for k, v in TEXT.items():
        print(f"  {k}: {v}")


def cmd_coba(a):
    sys.path.insert(0, os.path.dirname(__file__))
    import reditor_edit as RE
    fxl = json.loads(a.fx)
    w, h = RE.dims(a.aspect, a.preview)
    c = {"src": a.src, "in": a.inp, "duration": a.dur, "motion": "none", "effects": fxl}
    edit = {"clips": [c], "lut": None}
    os.makedirs(WORK, exist_ok=True)
    clip = RE.render_clip(0, c, edit, w, h, 30, a.preview)
    os.makedirs(os.path.join(ROOT, "out"), exist_ok=True)
    out = os.path.join(ROOT, "out", "fx_coba.mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", clip, "-c", "copy", out], check=True)
    jpg = out.replace(".mp4", ".jpg")
    n = int(a.dur * 30)
    sel = "+".join(f"eq(n\\,{int(n * f)})" for f in (0.1, 0.35, 0.6, 0.9))
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", out, "-vf", f"select='{sel}',scale=-2:480,tile=4x1",
                    "-frames:v", "1", jpg], check=True)
    print(f"OK: {os.path.relpath(out, ROOT)} + {os.path.relpath(jpg, ROOT)}")


def cmd_matte(a):
    r = make_matte(a.video, a.model, a.fps)
    print(r["m"])


def main():
    ap = argparse.ArgumentParser(description="reditor fx — efek ala CapCut")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("list")
    s = sub.add_parser("coba"); s.add_argument("src"); s.add_argument("--in", dest="inp", type=float, default=0)
    s.add_argument("--dur", type=float, default=3); s.add_argument("--fx", default="[]")
    s.add_argument("--aspect", default="9:16"); s.add_argument("--preview", action="store_true")
    s = sub.add_parser("matte"); s.add_argument("video"); s.add_argument("--model", default="akurat")
    s.add_argument("--fps", type=int, default=8)
    a = ap.parse_args()
    {"list": cmd_list, "coba": cmd_coba, "matte": cmd_matte}[a.cmd](a)


if __name__ == "__main__":
    main()
