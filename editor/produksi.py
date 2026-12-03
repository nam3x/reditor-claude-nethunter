#!/usr/bin/env python3
"""produksi.py — satu perintah dari VO sampai file final: `reditor produksi <slug> [--paksa] [--galeri]`.

Proyek = studio/projects/<slug>/manifest.json (lihat studio/projects/README.md). Tahap (semua ber-cache hash):
  0 tanpa VO  (pengguna menyatakan tanpa narasi) manifest "vo": null + "teksLayar" [{a, b, teks, sub?, jenis?}] + "durasi":
              tahap 1-3 diganti data kata dari teksLayar (waktu = detik kartu), mix = musik + SFX saja.
  1 vo        cek tempo; < tempoMin -> editor/vo_olah.py (jeda dipendekkan + tempo, maks 1,35x). File asli tidak ditimpa.
  2 transkrip editor/transcribe.py (cache hash audio)
  3 kata      editor/align_naskah.py -> data kata komposisi (manifest "words")
  4 gaya      referensi/active-style.json -> studio/src/kit/style.json (caption, pacing, hook, anim)
  4b segmen   manifest "gaya" (komposisi GayaKombinasi) -> editor/gaya/gaya.py bangun: tiap bagian naskah dirender dengan
              mesin gayanya (2D / 2,5D / 3D / rute), cache per segmen -> studio/public/gaya/<slug>/ + studio/src/gaya/plan.json
  5 render    Remotion --muted, concurrency otomatis (RAM/CPU), cache hash src+aset+data
  6 mix       editor/mix_audio.py (VO jernih, musik carving + ducking, -14 LUFS / -1 dBTP)
  7 mux       out/<slug>.mp4 (satu file kanonik) + cek drift A/V
  8 qc        out/<slug>-qc.json: loudness, keseimbangan VO/musik, resolusi, BT.709, ritme visual (perubahan di area konten tiap <= maxStaticSec)
  9 seo       out/<slug>-seo.json + .md
 10 bersih    file antara dihapus; status ke kantor/laporan.json + .reditor-work/status/<slug>.json (WebUI)
Gagal di tahap mana pun -> pesan jelas + exit != 0, proses anak (ffmpeg/node) dimatikan seluruh grupnya.
"""
import argparse, glob, hashlib, json, os, re, shutil, signal, subprocess, sys, time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
STUDIO = os.path.join(ROOT, "studio")
# bawaan kit untuk gaya animasi (sama dengan studio/src/kit/style.json); dipakai bila profil aktif tidak punya blok `anim`
ANIM_DEFAULT = {"energy": "sedang", "captionIn": {"damping": 13, "stiffness": 260, "fromScale": 0.72}, "transition": {"kind": "flash"}}
WORK = os.path.join(ROOT, ".reditor-work")
OUT = os.path.join(ROOT, "out")
STATUS = os.path.join(WORK, "status")
CHILD = None


# ------------------------------------------------------------------ util
def log(msg, lvl="INFO"):
    print(f"[{time.strftime('%H:%M:%S')}] {lvl:5s} {msg}", flush=True)


def die(msg):
    log(msg, "ERROR")
    status(stage="gagal", error=msg)
    sys.exit(1)


SLUG = None
STATE = {}


def status(**kw):
    STATE.update(kw, updated=time.time())
    if SLUG:
        os.makedirs(STATUS, exist_ok=True)
        tmp = os.path.join(STATUS, f"{SLUG}.json.tmp")
        json.dump(STATE, open(tmp, "w"), indent=1)
        os.replace(tmp, os.path.join(STATUS, f"{SLUG}.json"))


def kill_child(*_):
    if CHILD and CHILD.poll() is None:
        try:
            os.killpg(CHILD.pid, signal.SIGTERM)
            time.sleep(1.5)
            if CHILD.poll() is None:
                os.killpg(CHILD.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass


def on_signal(signum, _frame):
    kill_child()
    status(stage="dibatalkan", error=f"sinyal {signum}")
    sys.exit(130)


def sh(cmd, cwd=ROOT, progress=None, quiet=False):
    """Jalankan perintah di grup proses sendiri (bisa dimatikan bersih). progress(line) dipanggil per baris."""
    global CHILD
    CHILD = subprocess.Popen(cmd, cwd=cwd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
                             start_new_session=True, bufsize=1)
    tail = []
    for line in CHILD.stdout:
        line = line.rstrip()
        tail = (tail + [line])[-40:]
        if progress:
            progress(line)
        elif not quiet:
            print("    " + line, flush=True)
    rc = CHILD.wait()
    CHILD = None
    if rc != 0:
        die(f"perintah gagal (rc={rc}): {' '.join(cmd[:4])} ...\n" + "\n".join(tail[-15:]))


def sha(paths, extra=""):
    h = hashlib.sha256(extra.encode())
    files = []
    for p in paths:
        if os.path.isdir(p):
            files += [f for f in glob.glob(os.path.join(p, "**", "*"), recursive=True) if os.path.isfile(f)]
        elif os.path.isfile(p):
            files.append(p)
    for f in sorted(files):
        h.update(f.encode())
        with open(f, "rb") as fh:
            for b in iter(lambda: fh.read(1 << 20), b""):
                h.update(b)
    return h.hexdigest()[:20]


def probe(path):
    p = subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                        "format=duration,size:stream=codec_type,width,height,r_frame_rate,color_space,color_primaries,color_transfer",
                        "-of", "json", path], capture_output=True, text=True)
    if p.returncode != 0:
        die(f"ffprobe gagal membaca {path}: {p.stderr.strip()[:300]}")
    return json.loads(p.stdout)


def tempo(transcript):
    W = [w for s in transcript["segments"] for w in s.get("words", [])]
    return len(W) / max(0.1, W[-1]["end"] - W[0]["start"]) if W else 0


def auto_concurrency():
    try:
        mem = {l.split(":")[0]: int(l.split()[1]) for l in open("/proc/meminfo")}
        avail_gb = mem.get("MemAvailable", 0) / 1e6
    except OSError:
        avail_gb = 2
    env = os.environ.get("REDITOR_CONCURRENCY")
    if env:
        return int(env)
    cpu = os.cpu_count() or 2
    by_ram = max(1, int((avail_gb - 1.0) / 0.8))   # ±0,8 GB per tab Chromium 1080x1920
    return max(1, min(4, cpu // 2, by_ram))


def visual_rhythm(vid, roi, dur, max_static=2.5):
    """Ritme visual di area konten (roi=[y0,y1] px pada kanvas 1920).
    d(t) = porsi piksel yang berubah > 35 level dibanding 0,5 dtk sebelumnya (10 fps, 108x192).
    Peristiwa = puncak d(t) > max(2%, 2,5x persentil-25 gerak 1,5 dtk sebelumnya) (pop, punch, ganti adegan).
    Rentang DIAM = tanpa peristiwa > max_static dtk DAN gerak rata-ratanya < 3% (animasi kontinu bukan diam)."""
    import numpy as np
    W, H = 108, 192
    raw = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", vid, "-vf", f"fps=10,scale={W}:{H},format=gray", "-f", "rawvideo", "-"],
                         capture_output=True).stdout
    F = np.frombuffer(raw, np.uint8)
    n = F.size // (W * H)
    F = F[: n * W * H].reshape(n, H, W).astype(np.int16)
    y0, y1 = (int(roi[0] / 1920 * H), int(roi[1] / 1920 * H)) if roi else (0, H)
    F = F[:, y0:y1]
    lag = 5
    d = np.array([(np.abs(F[i] - F[i - lag]) > 35).mean() for i in range(lag, n)]) if n > lag else np.zeros(0)
    t = np.arange(lag, n) / 10
    ev = []
    for i in range(1, len(d) - 1):
        base = float(np.percentile(d[max(0, i - 15):i], 25)) if i > 3 else 0.0
        if d[i] > max(0.02, 2.5 * base) and d[i] >= d[i - 1] and d[i] >= d[i + 1] and (not ev or t[i] - ev[-1] > 0.4):
            ev.append(round(float(t[i]), 1))
    starts = [0.0] + ev
    ends = ev + [round(dur, 1)]
    gaps, diam = [], []
    for a, b in zip(starts, ends):
        seg = d[(t >= a) & (t < b)]
        gerak = float(seg.mean()) if seg.size else 0.0
        gaps.append(round(b - a, 2))
        if b - a > max_static and gerak < 0.03:
            diam.append({"mulai": a, "durasi": round(b - a, 2), "gerak_%": round(gerak * 100, 1)})
    terlama = max([x["durasi"] for x in diam], default=0.0)
    return {"perubahanVisual": len(ev), "rataRataDtk": round(dur / max(1, len(ev) + 1), 2), "jarakPeristiwaTerlamaDtk": max(gaps, default=dur),
            "diamTerlamaDtk": terlama, "rentangDiam": diam, "roi_px": roi}


# ------------------------------------------------------------------ tahap
def lengkapi_ekor(vo, tr):
    """Whisper kadang melewatkan kalimat terakhir (mis. CTA) bila didahului jeda. Bila audio masih berbunyi > 1 dtk
    setelah kata terakhir transkrip, transkripsi ulang potongan ekornya saja dan sambungkan ke transkrip."""
    T = json.load(open(tr))
    words = [w for g in T["segments"] for w in g.get("words", [])]
    if not words:
        return
    last = words[-1]["end"]
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", vo],
                               capture_output=True, text=True).stdout.strip() or 0)
    if dur - last < 1.0:
        return
    vol = subprocess.run(["ffmpeg", "-v", "info", "-ss", f"{last + 0.15:.2f}", "-i", vo, "-af", "volumedetect", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    m = re.search(r"max_volume: (-?[\d.]+) dB", vol)
    if not m or float(m.group(1)) < -30:
        return
    t0 = max(0.0, last - 0.3)
    tmp, out = tr + ".ekor.wav", tr + ".ekor.json"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t0:.3f}", "-i", vo, tmp], check=True)
    sh([sys.executable, "editor/transcribe.py", tmp, "--out", out], quiet=True)
    E = json.load(open(out))
    tambah = []
    for g in E["segments"]:
        ws = [{**w, "start": round(w["start"] + t0, 3), "end": round(w["end"] + t0, 3)} for w in g.get("words", [])]
        ws = [w for w in ws if w["start"] >= last - 0.05]
        if ws:
            tambah.append({**g, "start": ws[0]["start"], "end": ws[-1]["end"], "text": " ".join(w["word"].strip() for w in ws), "words": ws})
    for f in (tmp, out):
        if os.path.exists(f):
            os.remove(f)
    if tambah:
        T["segments"] += tambah
        json.dump(T, open(tr, "w"), ensure_ascii=False)
        log(f"transkrip: {sum(len(g['words']) for g in tambah)} kata di ekor VO yang terlewat Whisper ditambahkan")


def main():
    global SLUG
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("slug")
    ap.add_argument("--paksa", action="store_true", help="abaikan cache (render & mix ulang)")
    ap.add_argument("--galeri", action="store_true", help="salin hasil final ke /sdcard/Movies/reditor (mengganti versi lama)")
    ap.add_argument("--sampai", choices=["kata", "render", "mix"], help="berhenti setelah tahap ini")
    a = ap.parse_args()
    signal.signal(signal.SIGTERM, on_signal)
    signal.signal(signal.SIGINT, on_signal)

    if not re.fullmatch(r"[\w-]+", a.slug):
        die(f"slug tidak valid: {a.slug!r} (huruf, angka, - dan _ saja)")
    mpath = os.path.join(STUDIO, "projects", a.slug, "manifest.json")
    if not os.path.exists(mpath):
        die(f"manifest tidak ada: {mpath}")
    try:
        M = json.load(open(mpath))
    except json.JSONDecodeError as e:
        die(f"manifest bukan JSON valid ({mpath}): {e}")
    for k in ("composition", "words") + (("vo", "naskah") if M.get("vo") or not M.get("teksLayar") else ()):
        if k not in M:
            die(f"manifest kurang kolom '{k}'")
    SLUG = a.slug  # status untuk WebUI baru ditulis setelah manifest valid (slug salah tidak muncul sebagai proyek)
    W = os.path.join(WORK, a.slug)
    os.makedirs(W, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    lock = os.path.join(W, "lock")
    if os.path.exists(lock):
        try:
            pid = int(open(lock).read().strip())
            os.kill(pid, 0)
            die(f"produksi {SLUG} sedang berjalan (PID {pid}); tunggu atau matikan dulu")
        except (ValueError, ProcessLookupError, PermissionError):
            pass  # lock basi
    open(lock, "w").write(str(os.getpid()))
    cache_p = os.path.join(W, "cache.json")
    cache = json.load(open(cache_p)) if os.path.exists(cache_p) and not a.paksa else {}
    t0 = time.time()
    STATE.clear()
    status(slug=SLUG, stage="mulai", started=t0, pid=os.getpid(), progress=0, error=None)
    try:
        run_stages(M, W, cache, cache_p, a)
    finally:
        if os.path.exists(lock):
            os.remove(lock)
        kill_child()
    log(f"selesai dalam {time.time() - t0:.0f} dtk")


def run_stages(M, W, cache, cache_p, a):
    def save():
        json.dump(cache, open(cache_p, "w"), indent=1)

    if not M.get("vo"):
        vo_use = tr = tp = None
        dur, data = kata_teks_layar(M)
    else:
        vo_use, tr, tp, dur, data = tahap_vo(M, W, cache, save)
    tahap_lanjut(M, W, cache, save, a, vo_use, tr, tp, dur, data)


def kata_teks_layar(M):
    """Tanpa VO: kartu teks layar -> data kata (satu kartu = satu kalimat, kata dibagi rata di rentang kartu)."""
    status(stage="kata", progress=12)
    TL = M.get("teksLayar") or die("tanpa VO butuh kolom 'teksLayar' [{a, b, teks}] dan 'durasi'")
    fps = 30
    dur = float(M.get("durasi") or TL[-1]["b"])
    words, prev = [], 0.0
    for i, c in enumerate(TL):
        a_, b_ = float(c["a"]), float(c["b"])
        if a_ < prev - 1e-6 or b_ <= a_ or b_ > dur + 1e-6:
            die(f"teksLayar kartu {i + 1}: rentang {a_}-{b_} tumpang tindih/di luar durasi {dur}")
        prev = b_
        ws = c["teks"].replace("·", " ").split()
        # tanda akhir kalimat hanya di kata terakhir kartu, supaya kalimat = kartu (dipakai gaya.py & logo CTA)
        ws = [re.sub(r"[.?!…]+$", "", w) or w for w in ws[:-1]] + [ws[-1] if re.search(r"[.?!…]$", ws[-1]) else ws[-1] + "."]
        step = (b_ - a_) / len(ws)
        words += [{"w": w, "s": round((a_ + k * step) * fps), "e": round((a_ + (k + 1) * step) * fps)} for k, w in enumerate(ws)]
    data = {"fps": fps, "total": round(dur * fps), "words": words, "tanpaVO": True}
    wpath = os.path.join(ROOT, M["words"])
    new = json.dumps(data, ensure_ascii=False)
    if not os.path.exists(wpath) or open(wpath).read() != new:
        open(wpath, "w").write(new)
    log(f"tanpa VO: {len(TL)} kartu teks layar, {len(words)} kata -> {M['words']} ({data['total']} frame)")
    return dur, data


def tahap_vo(M, W, cache, save):
    # 1-2 VO + transkrip (+ olah tempo bila perlu)
    status(stage="transkrip", progress=5)
    vo_src = os.path.join(ROOT, M["vo"])
    if not os.path.exists(vo_src):
        die(f"VO tidak ada: {M['vo']} (taruh file di VO/)")
    tr0 = os.path.join(W, "transcript_asli.json")
    sh([sys.executable, "editor/transcribe.py", vo_src, "--out", tr0], quiet=True)
    T0 = json.load(open(tr0))
    tp0 = tempo(T0)
    vp = M.get("voProcessing", {})
    vo_use, tr = vo_src, tr0
    if vp.get("auto", True) and tp0 < vp.get("tempoMin", 2.6):
        target = 2.75
        fac = round(min(vp.get("tempoMaks", 1.35), max(1.0, target / max(tp0, 0.1) * 0.95)), 2)
        vo_use = os.path.join(ROOT, "VO", "olahan", f"{SLUG}_olah.wav")
        os.makedirs(os.path.dirname(vo_use), exist_ok=True)
        key = sha([vo_src], f"tempo={fac}")
        if cache.get("vo") != key or not os.path.exists(vo_use):
            log(f"tempo {tp0:.2f} kata/dtk < {vp.get('tempoMin', 2.6)} -> olah VO (jeda dipendekkan, tempo x{fac})")
            sh([sys.executable, "editor/vo_olah.py", vo_src, "--out", vo_use, "--pause-min", "0.5", "--pause-to", "0.32", "--tempo", str(fac)], quiet=True)
            cache["vo"] = key; save()
        tr = os.path.join(W, "transcript.json")
        sh([sys.executable, "editor/transcribe.py", vo_use, "--out", tr], quiet=True)
        n0 = sum(len(s["words"]) for s in T0["segments"]); n1 = sum(len(s["words"]) for s in json.load(open(tr))["segments"])
        if abs(n1 - n0) > max(2, n0 * 0.02):
            die(f"olahan VO merusak kata ({n0} -> {n1} kata); kurangi tempo atau rekam ulang")
    lengkapi_ekor(vo_use, tr)
    T = json.load(open(tr))
    tp = tempo(T)
    log(f"VO {os.path.relpath(vo_use, ROOT)} — tempo {tp:.2f} kata/dtk")

    # 3 kata naskah -> data komposisi
    status(stage="kata", progress=12)
    sys.path.insert(0, os.path.join(ROOT, "editor"))
    from align_naskah import align
    npath = os.path.join(ROOT, M["naskah"])
    if not os.path.exists(npath):
        die(f"naskah tidak ada: {M['naskah']}")
    data, nn, nt = align(open(npath, encoding="utf-8").read(), T)
    wpath = os.path.join(ROOT, M["words"])
    old = open(wpath).read() if os.path.exists(wpath) else ""
    new = json.dumps(data, ensure_ascii=False)
    if old != new:
        open(wpath, "w").write(new)
    log(f"kata: {nn} naskah / {nt} transkrip -> {M['words']} ({data['total']} frame)")
    dur = data["total"] / data["fps"]
    return vo_use, tr, tp, dur, data


def tahap_lanjut(M, W, cache, save, a, vo_use, tr, tp, dur, data):

    # 4 gaya referensi aktif
    act = os.path.join(ROOT, "referensi", "active-style.json")
    kit = os.path.join(STUDIO, "src", "kit", "style.json")
    if os.path.exists(act):
        S = json.load(open(act))
        ks = json.load(open(kit))
        for k in ("caption", "pacing", "hook"):
            if isinstance(S.get(k), dict):
                ks[k].update({kk: vv for kk, vv in S[k].items() if kk in ks[k]})
        # gaya animasi: profil lama tanpa blok `anim` kembali ke bawaan kit
        ks["anim"] = {**ANIM_DEFAULT, **{k: v for k, v in (S.get("anim") or {}).items() if k in ANIM_DEFAULT}}
        ks["slug"] = S.get("slug", ks["slug"])
        if json.dumps(ks, sort_keys=True) != json.dumps(json.load(open(kit)), sort_keys=True):
            json.dump(ks, open(kit, "w"), indent=1, ensure_ascii=False)
        log(f"gaya referensi aktif: {ks['slug']}")
    if a.sampai == "kata":
        return

    # 4b segmen gaya animasi (komposisi GayaKombinasi): tiap bagian naskah dirender dengan mesinnya sendiri (ber-cache per segmen)
    extra_keys = []
    if M.get("gaya"):
        if M["composition"] != "GayaKombinasi":
            die("kolom 'gaya' hanya untuk composition GayaKombinasi")
        if os.path.normpath(M["words"]) != os.path.normpath("studio/src/gaya/words.json"):
            die("GayaKombinasi butuh words = studio/src/gaya/words.json")
        status(stage="gaya", progress=14)

        def gprog(line):
            m = re.search(r"job(\d+) frame (\d+)/(\d+) (\d+)ms", line)
            if m:
                j, f, n = int(m.group(1)), int(m.group(2)), int(m.group(3))
                status(stage="gaya", job=j, frame=f, frames=n)
                if f == n or f % max(15, n // 10 // 15 * 15) == 0:
                    log(f"gaya job {j}: {f}/{n} frame ({m.group(4)} ms/frame)")
            if line.startswith("[gaya]") or "[gagal]" in line or "[pageerror]" in line:
                log(line.strip(), "WARN" if "gagal" in line or "error" in line else "INFO")
        sh([sys.executable, os.path.join(ROOT, "editor", "gaya", "gaya.py"), "bangun", SLUG], progress=gprog)
        extra_keys = sorted(glob.glob(os.path.join(STUDIO, "public", "gaya", SLUG, "*.key")))

    # 5 render (muted)
    vid = os.path.join(W, "video.mp4")
    rkey = sha([os.path.join(STUDIO, "src")] + [os.path.join(ROOT, p) for p in M.get("aset", [])] + extra_keys,
               M["composition"] + os.environ.get("REDITOR_CRF", "18"))
    if cache.get("render") == rkey and os.path.exists(vid):
        log("render: cache cocok, dilewati")
    else:
        conc = auto_concurrency()
        status(stage="render", progress=15, frame=0, frames=data["total"], concurrency=conc)
        log(f"render {M['composition']} ({data['total']} frame, concurrency {conc}) ...")
        rt0 = time.time()

        def prog(line):
            m = re.search(r"Rendered (\d+)/(\d+)", line)
            if m:
                f, n = int(m.group(1)), int(m.group(2))
                el = time.time() - rt0
                eta = el / max(f, 1) * (n - f)
                status(stage="render", frame=f, frames=n, progress=15 + int(60 * f / n), eta=round(eta))
            elif re.search(r"error|Error", line):
                log(line, "WARN")

        tmpv = vid + ".part.mp4"
        sh(["npx", "remotion", "render", "src/index.ts", M["composition"], tmpv, "--muted", f"--concurrency={conc}",
            "--log=info"], cwd=STUDIO, progress=prog)
        os.replace(tmpv, vid)
        cache["render"] = rkey; save()
        log(f"render selesai {time.time() - rt0:.0f} dtk")
    if a.sampai == "render":
        return

    # 6 mix
    status(stage="mix", progress=80)
    cues = os.path.join(W, "cues.json")
    json.dump(M.get("sfx", []), open(cues, "w"))
    mix = os.path.join(W, "mix.wav")
    qa = os.path.join(W, "audio_qc.json")
    sfx_files = sorted({os.path.join(ROOT, c["file"]) for c in M.get("sfx", []) if os.path.exists(os.path.join(ROOT, c["file"]))})
    mkey = sha([p for p in [vo_use, cues, os.path.join(ROOT, "editor", "mix_audio.py")] if p] + sfx_files
               + ([os.path.join(ROOT, M["musik"])] if M.get("musik") else []), f"{dur}")
    if cache.get("mix") == mkey and os.path.exists(mix) and os.path.exists(qa):
        log("mix: cache cocok, dilewati")
    else:
        cmd = [sys.executable, "editor/mix_audio.py", "--dur", f"{dur:.3f}", "--cues", cues, "--out", mix, "--report", qa]
        cmd += ["--vo", vo_use, "--transcript", tr] if vo_use else []
        if M.get("musik"):
            cmd += ["--music", os.path.join(ROOT, M["musik"])]
        p = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
        if p.returncode not in (0, 3):
            die("mix gagal:\n" + p.stderr[-1200:])
        cache["mix"] = mkey; save()
    AQ = json.load(open(qa))
    if a.sampai == "mix":
        return

    # 7 mux -> satu file kanonik
    status(stage="mux", progress=88)
    final = os.path.join(OUT, f"{SLUG}.mp4")
    tmp = final + ".part.mp4"
    sh(["ffmpeg", "-hide_banner", "-nostdin", "-v", "error", "-y", "-i", vid, "-i", mix, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-shortest", "-movflags", "+faststart", "-metadata", f"title={M.get('judulKerja', SLUG)}", tmp])
    os.replace(tmp, final)
    P = probe(final)
    vs = next(s for s in P["streams"] if s["codec_type"] == "video")
    au = [s for s in P["streams"] if s["codec_type"] == "audio"]
    vdur = float(probe(vid)["format"]["duration"])
    drift = abs(float(P["format"]["duration"]) - vdur)

    # 8 QC visual: ritme perubahan gambar di area konten (selisih frame 0,5 dtk, ambang relatif gerak dasar) + spesifikasi
    status(stage="qc", progress=92)
    pacing = json.load(open(os.path.join(STUDIO, "src", "kit", "style.json")))["pacing"]
    ritme = visual_rhythm(vid, M.get("qcRoi"), vdur, pacing["maxStaticSec"])
    qc = {
        "file": os.path.relpath(final, ROOT), "ukuranMB": round(int(P["format"]["size"]) / 1e6, 2),
        "durasi": round(float(P["format"]["duration"]), 2), "resolusi": f"{vs['width']}x{vs['height']}", "fps": vs.get("r_frame_rate"),
        "warna": {k: vs.get(k) for k in ("color_space", "color_primaries", "color_transfer")}, "audio": bool(au),
        "driftAV_dtk": round(drift, 3), "tempoVO": round(tp, 2) if tp else None, "audioQC": AQ,
        "ritme": ritme,
    }
    qc["lulus"] = {**AQ.get("lulus", {}), "resolusi_1080x1920": qc["resolusi"] in ("1080x1920", "1920x1080"),
                   "bt709": vs.get("color_space") == "bt709", "drift_<0.1": drift < 0.1,
                   f"tidak_diam_> {pacing['maxStaticSec']}s": not ritme["rentangDiam"]}
    # QC tulisan adegan kartun-3d (gaya.py cek-teks, ditulis saat `bangun` sebelum render): hanya bila adegan memakai
    # tulisan indonesia.js; proyek lama tanpa tulisan bertanda tidak dinilai
    tq = os.path.join(ROOT, ".reditor-work", "teks-qc", f"{SLUG}.json")
    if any(s.get("gaya") == "kartun-3d" for s in (M.get("gaya") or {}).get("segmen", [])) and os.path.exists(tq):
        TQ = json.load(open(tq))
        if TQ.get("dipakai"):
            qc["teksAdegan"] = TQ
            qc["lulus"]["teks_adegan_terbaca"] = bool(TQ.get("lulus"))
    json.dump(qc, open(os.path.join(OUT, f"{SLUG}-qc.json"), "w"), indent=1, ensure_ascii=False)

    # 9 SEO
    seo = dict(M.get("seo", {}))
    seo["sumber"] = M.get("sources", [])
    json.dump(seo, open(os.path.join(OUT, f"{SLUG}-seo.json"), "w"), indent=1, ensure_ascii=False)
    md = [f"# {M.get('judulKerja', SLUG)}", "", f"Jadwal: {M.get('jadwal', '-')}", "", "## Judul (5 variasi)"]
    md += [f"{i}. {t}" for i, t in enumerate(seo.get("judul", []), 1)]
    th = seo.get("thumbnail", {})
    th = th if isinstance(th, dict) else {"konsep": str(th)}
    teks = th.get("teks", [])
    md += ["", "## Thumbnail", th.get("konsep", ""), "Teks: " + " / ".join([teks] if isinstance(teks, str) else teks)]
    hk = seo.get("hook3dtk", {})
    hk = hk if isinstance(hk, dict) else {"evaluasi": str(hk)}
    md += ["", "## Hook 3 detik", f"> {hk.get('kalimat', '')}", hk.get("evaluasi", "")]
    md += ["", "## Deskripsi", seo.get("deskripsi", ""), "", "Sumber:"]
    md += [f"{i}. {s.get('full', s.get('short'))} — {s.get('url', '')}" for i, s in enumerate(seo["sumber"], 1)]
    if seo.get("kredit"):
        md += ["", seo["kredit"]]
    md += ["", " ".join(seo.get("hashtags", [])), "", "Tag: " + ", ".join(seo.get("tags", []))]
    open(os.path.join(OUT, f"{SLUG}-seo.md"), "w").write("\n".join(md) + "\n")

    # 10 bersih + laporan
    for f in (cues, mix + ".part", tmp):
        if os.path.exists(f):
            os.remove(f)
    for d in glob.glob(os.path.join(STUDIO, "out", "*")):  # sisa render lama Remotion
        if os.path.basename(d).startswith(("chunk", "tmp")):
            shutil.rmtree(d, ignore_errors=True)
    if a.galeri:
        dst = os.environ.get("REDITOR_EXPORT", "/sdcard/Movies/reditor")
        os.makedirs(dst, exist_ok=True)
        for old in M.get("galeriLama", []):
            p = os.path.join(dst, old)
            if os.path.exists(p):
                os.remove(p)
        shutil.copyfile(final, os.path.join(dst, f"{SLUG}.mp4"))
        shutil.copyfile(os.path.join(OUT, f"{SLUG}-seo.md"), os.path.join(dst, f"{SLUG}-seo.md"))
        log(f"galeri: {dst}/{SLUG}.mp4")
    ok = all(qc["lulus"].values())
    gagal = [k for k, v in qc["lulus"].items() if not v]
    m = AQ.get("master", {})
    ringkas = f"{SLUG}: {qc['durasi']} dtk, {m.get('I')} LUFS / {m.get('TP')} dBTP, VO-musik {AQ.get('music', {}).get('vo_minus_music_saat_bicara_db')} dB, QC {'LULUS' if ok else 'GAGAL: ' + ', '.join(gagal)}"
    subprocess.run([sys.executable, os.path.join(ROOT, "editor", "lapor.py"), "editor", ringkas], cwd=ROOT, capture_output=True)
    status(stage="selesai" if ok else "selesai-dengan-catatan", progress=100, qc=os.path.relpath(os.path.join(OUT, f"{SLUG}-qc.json"), ROOT),
           file=qc["file"], gagal=gagal)
    log(ringkas, "INFO" if ok else "WARN")


if __name__ == "__main__":
    main()
