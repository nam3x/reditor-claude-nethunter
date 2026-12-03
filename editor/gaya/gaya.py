#!/usr/bin/env python3
"""gaya.py — pustaka gaya animasi + rekomendasi per naskah + render hemat CPU (`reditor gaya ...`).

  reditor gaya list                                   katalog gaya (dimensi, mesin, biaya terukur, cocok untuk)
  reditor gaya siapkan                                pasang playwright-core, three, gsap ke editor/gaya/node_modules
  reditor gaya bench [id ...] [--frame 20]            ukur ms/frame & jumlah worker terbaik per gaya di perangkat ini
  reditor gaya rekomendasi <slug|naskah.txt>          gaya per kalimat, perlu kombinasi atau tidak, perkiraan waktu render
  reditor gaya proyek <slug> <kartun-3d|kartun-cerah> salin mesin adegan-kode ke studio/projects/<slug>/<gaya>/ untuk ditulis
  reditor gaya coba <id> [spec.json] [--snap 1.5,3]   render satu gaya (spek bawaan bila tanpa file) -> out/gaya-<id>.mp4
  reditor gaya bangun <slug>                          (dipanggil `reditor produksi`) render semua segmen manifest "gaya"
  reditor gaya cek-teks <slug> | --proyek <dir>       QC keterbacaan tulisan adegan kartun-3d tanpa merender (detik)

Sumber gaya: github.com/artemnovitckii/claude-animation-skills (MIT, lihat LICENSE-claude-animation-skills.txt).
Nama gaya dibuat generik; yang ditiru pola gerak, bukan karakter/merek pihak lain.

Prinsip efisiensi:
  - segmen template dirender sepanjang animasinya saja; sisa durasi = frame terakhir ditahan ffmpeg (tpad), 0 biaya render
  - WebGL dirender di skala resolusi lebih kecil (3D 0,67 = 44% piksel) lalu diperbesar; 2D tetap penuh
  - worker paralel dipilih dari hasil `bench` (bukan tebakan), dibatasi RAM; ffmpeg dibatasi thread-nya
  - cache per segmen (hash template + spek + rentang + mesin): ubah satu segmen = render satu segmen
"""
import argparse, hashlib, json, os, re, shutil, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
STUDIO = os.path.join(ROOT, "studio")
WORK = os.path.join(ROOT, ".reditor-work", "gaya")
BENCH = os.path.join(ROOT, ".reditor-work", "gaya-bench.json")
NM = os.path.join(HERE, "node_modules")
FPS = 30
WPS = 2.7  # kata/dtk VO Cetakinds setelah olah tempo (perkiraan durasi bila belum ada data kata)

# ------------------------------------------------------------------ katalog
# dimensi: 2d | 2.5d | 3d | rute.  mesin: hf (template GSAP/three.js) | renderAt (kartun-3d) | frame (kartun-cerah) | remotion
# kode: True = templatnya SATU adegan contoh; topik baru perlu adegan baru ditulis (biaya kerja Claude, bukan CPU).
# ms: perkiraan ms/frame awal (SwiftShader, 8 core) sebelum `bench` dijalankan. skala: resolusi WebGL.
KATALOG = {
    "garis-grafik": {"kuat": ["persen", "%", "kali lipat", "grafik", "statistik", "pertumbuhan"], "nama": "Grafik garis", "dimensi": "2d", "mesin": "hf", "templat": "garis-grafik", "durasi": 4.0, "ms": 180, "skala": 1,
                     "deskripsi": "satu garis halus menggambar diri, satu angka besar menghitung naik; hitam di putih",
                     "cocok": "angka nyata yang berubah dari waktu ke waktu (pertumbuhan, harga, evolusi)",
                     "kata": ["persen", "%", "juta", "miliar", "ribu", "naik", "turun", "meningkat", "menurun", "lipat", "grafik", "data",
                              "statistik", "harga", "pertumbuhan", "tumbuh", "anjlok", "melonjak", "tahun ke tahun", "rekor"],
                     "spec": {"label": "Pengguna", "values": [1, 2, 3.5, 6, 11, 25, 52, 80, 100], "labels": [], "final": 100000,
                              "prefix": "", "suffix": "", "decimals": 0, "dark": False}},
    "garis-minimal": {"kuat": ["sedikit demi sedikit", "kebiasaan", "konsisten"], "nama": "Garis minimal (tangga)", "dimensi": "2d", "mesin": "hf", "templat": "garis-minimal", "durasi": None, "ms": 120, "skala": 1,
                      "deskripsi": "hitam pekat, garis tipis putih, satu titik naik tangga, satu baris teks",
                      "cocok": "progres bertahap, kebiasaan, konsistensi (penutup reflektif)",
                      "kata": ["kebiasaan", "sedikit demi sedikit", "perlahan", "langkah", "konsisten", "setiap hari", "pelan-pelan", "bertahap", "progres"],
                      "spec": {"lines": ["tiap langkah terasa kecil.", "sampai kamu menoleh."], "steps": 5, "light": False}},
    "garis-cabang": {"kuat": ["bercabang", "berantai", "eksponensial", "menyebar"], "nama": "Garis bercabang", "dimensi": "2d", "mesin": "hf", "templat": "garis-cabang", "durasi": None, "ms": 150, "skala": 1,
                     "deskripsi": "satu titik tumbuh jadi pohon garis yang membelah dua tiap tingkat",
                     "cocok": "satu hal jadi banyak: pilihan, penyebaran, berantai, viral",
                     "kata": ["pilihan", "bercabang", "keputusan", "berlipat", "menyebar", "berantai", "viral", "jaringan", "berkembang biak", "eksponensial"],
                     "spec": {"lines": ["satu pilihan.", "lalu berikutnya."], "depth": 9, "seed": 5, "light": False}},
    "vektor-angkasa": {"kuat": ["planet", "galaksi", "tata surya", "orbit", "luar angkasa", "angkasa"], "nama": "Vektor angkasa", "dimensi": "2d", "mesin": "hf", "templat": "vektor-angkasa", "durasi": 4.0, "ms": 220, "skala": 1, "kode": True,
                       "deskripsi": "gradien ungu tua, bintang berkelip, benda datar bersisi gelap + halo, label pil cerah",
                       "cocok": "skala, ukuran, jarak, angkasa (adegan contoh: planet di antara Bumi-Bulan)",
                       "kata": ["planet", "bulan", "matahari", "bintang", "galaksi", "angkasa", "orbit", "diameter", "bumi", "satelit", "tata surya", "skala", "cahaya"],
                       "spec": {"lines": ["Muatkah semua planet", "di antara Bumi dan Bulan?", "Saat terjauh, muat."], "tag": "Semua muat"}},
    "peta-rute": {"kuat": ["rute", "titik nol", "kilometer", "peta", "perjalanan", "mudik"], "nama": "Peta rute 3D", "dimensi": "rute", "mesin": "hf", "templat": "peta-rute", "durasi": 4.0, "ms": 900, "skala": 0.75,
                  "deskripsi": "kota blok putih, rute menggambar diri + kamera mengikuti, pin jatuh, kartu tujuan & ETA",
                  "cocok": "lokasi, perjalanan, jarak antar-tempat, titik nol, rute",
                  "kata": ["rute", "perjalanan", "jarak", "kilometer", "km", "menuju", "lokasi", "peta", "stasiun", "alamat", "berangkat",
                           "tujuan", "titik nol", "jalan raya", "mudik", "kota", "terminal", "bandara"],
                  "spec": {"destination": "Stasiun Tujuan", "minutes": 9, "distance": 2.8, "unit": "km",
                           "places": ["Pasar Lama", "Taman Kota", "Balai Kota", "Taman Barat", "Kali"], "accent": "#2f7cf6", "seed": 7}},
    "urai-lapisan": {"kuat": ["komponen", "mikrofon", "speaker", "baki", "kartu sim", "baterai", "prosesor", "chip", "papan logika", "sensor", "antena", "lensa", "motor getar", "dibongkar", "bagian dalam"], "nama": "Urai lapisan 2,5D", "dimensi": "2.5d", "mesin": "hf", "templat": "urai-lapisan", "durasi": 4.2, "ms": 800, "skala": 0.75,
                     "deskripsi": "HP terurai per lapis, garis penunjuk ke label bernomor 01-06, latar gelap",
                     "cocok": "isi/bagian dalam gadget, komponen, 'di balik' produk (model HP sudah ada)",
                     "kata": ["komponen", "lapisan", "bagian dalam", "dibongkar", "terdiri", "baterai", "chip", "prosesor", "papan", "layar",
                              "kamera", "casing", "sensor", "mesin", "rangka", "kaca", "mikrofon", "speaker", "baki", "kartu sim", "port",
                              "antena", "lensa", "motor getar", "colokan"],
                     "spec": {"title": "HP", "subtitle": "Tampilan urai",
                              "labels": [["Kaca pelindung", "diperkeras · 0,6 mm"], ["Layar OLED", "6,3 in · 120 Hz"], ["Rangka", "aluminium"],
                                         ["Papan logika", "chip 3 nm"], ["Baterai", "4.500 mAh"], ["Tutup belakang", "kaca doff"]],
                              "time": "9:41", "date": "Sabtu 1 November", "accent": "#F08A5D"}},
    "voxel": {"kuat": ["blok demi blok", "dibangun", "membangun", "menyusun"], "nama": "Voxel blok 3D", "dimensi": "3d", "mesin": "hf", "templat": "voxel", "durasi": 4.0, "ms": 1100, "skala": 0.67, "kode": True,
              "deskripsi": "bangunan blok tersusun sendiri di bukit rumput, tekstur digambar kode 16x16",
              "cocok": "proses membangun/menyusun sesuatu dengan satu payoff (adegan contoh: pondok)",
              "kata": ["membangun", "dibangun", "blok", "bata", "menyusun", "konstruksi", "rumah", "gedung", "tumpuk", "pondasi"],
              "spec": {"lines": ["blok demi blok", "rumah."]}},
    "low-poly": {"kuat": ["setia menunggu", "legenda", "bertahun-tahun", "konon"], "nama": "Low-poly retro 3D", "dimensi": "3d", "mesin": "hf", "templat": "low-poly", "durasi": 4.8, "ms": 450, "skala": 1, "kode": True,
                 "deskripsi": "3D poligon rendah ala konsol lama, piksel kasar, dithering, takarir kuning kecil",
                 "cocok": "kisah nyata yang sedikit sedih/aneh: hewan, sejarah, legenda (adegan contoh: anjing di stasiun)",
                 "kata": ["kisah", "setia", "menunggu", "bertahun", "legenda", "anjing", "kucing", "hewan", "sedih", "zaman dulu", "konon"],
                 "spec": {"lines": ["ia menunggu tiap hari", "hampir 10 tahun"], "sign": "SHIBUYA", "prev": "EBISU", "next": "HARAJUKU", "snow": True}},
    "kartun-3d": {"kuat": ["benturan", "peluru", "menghantam", "tembus", "zirah", "meledak", "retak", "remuk", "penyok"], "peran": "pembawa", "nama": "Kartun 3D · stickman Cetakinds", "dimensi": "3d", "mesin": "renderAt", "engine": "kartun-3d", "durasi": None, "ms": 10000, "skala": 1, "kode": True,
                  "lebar": 1080, "tinggi": 1920,
                  "deskripsi": "orang kartun & properti 3D prosedural, slow-mo benturan, percikan, riak merah, DOF + bloom",
                  "cocok": "pertanyaan 'bagaimana kalau' yang fisik: benturan, jatuh, pecah, tembus, tahan tekanan",
                  "kata": ["benturan", "peluru", "menembak", "ditembak", "jatuh", "pecah", "retak", "meledak", "hancur", "tabrak", "pukul",
                           "dilempar", "menghantam", "tembus", "zirah", "tekanan", "gaya", "remuk", "penyok", "bengkok"]},
    "kartun-cerah": {"kuat": [], "peran": "pembawa", "nama": "Kartun cerah (stickman kanvas)", "dimensi": "2d", "mesin": "frame", "engine": "kartun-cerah", "durasi": None, "ms": 160, "skala": 1, "kode": True,
                     "deskripsi": "dunia kartun terang, stickman kepala besar, whip blur, vignette + grain",
                     "cocok": "explainer 'kok bisa' bertokoh, cerita sehari-hari (adegan ditulis di shots.js)",
                     "kata": ["orang", "kamu", "kita", "bayangkan", "dia", "mereka", "kenapa", "kok bisa", "ternyata", "dulu"]},
    "remotion-kit": {"kuat": [], "nama": "Komposisi Remotion yang ada", "dimensi": "2d", "mesin": "remotion", "durasi": None, "ms": 350, "skala": 1,
                     "deskripsi": "GridKisah, WaChat, ArsipSepia, RetroPC, StickExplainer (studio/src)",
                     "cocok": "seluruh video satu gaya Cetakinds yang sudah ada (tidak dicampur di GayaKombinasi)",
                     "kata": []},
}
for _k, _v in KATALOG.items():
    _v.setdefault("peran", "sisipan" if _v["mesin"] == "hf" else "pembawa")
TEMPLATE_STYLES = [k for k, v in KATALOG.items() if v["mesin"] == "hf"]
MIXABLE = [k for k, v in KATALOG.items() if v["mesin"] != "remotion"]


def natural(gid, spec):
    """Durasi animasi bawaan (dtk) — sisa segmen ditahan. Rumus sama dengan templatnya."""
    K = KATALOG[gid]
    if gid == "garis-minimal":
        n = int(spec.get("steps", 5))
        step = min(.5, max(.3, 1.6 / (n - 1)))
        return .42 + step * (n - 2) + .58 + 1.6
    if gid == "garis-cabang":
        return .3 + (int(spec.get("depth", 9)) - 1) * .25 + .27 + 1.43
    return K["durasi"] or 0


# ------------------------------------------------------------------ util
def log(m):
    print(f"[gaya] {m}", flush=True)


def ram_mb():
    try:
        mem = {ln.split(":")[0]: int(ln.split()[1]) for ln in open("/proc/meminfo")}
        return mem.get("MemAvailable", 2_000_000) // 1024
    except OSError:
        return 2000


def bench_data():
    try:
        return json.load(open(BENCH))
    except (OSError, ValueError):
        return {}


def cost(gid):
    """(ms per frame pada throughput penuh, worker, dtk buka browser, dtk muat halaman). Dari bench bila ada."""
    b = bench_data().get(gid)
    if b and {"frame", "worker", "buka", "muat"} <= set(b):
        return b["frame"] / b["worker"], b["worker"], b["buka"] / 1000, b["muat"] / 1000
    K = KATALOG[gid]
    w = default_workers(gid)
    heavy = K["dimensi"] != "2d"
    return K["ms"] / (w * 0.7 if w > 1 else 1), w, 1.0, 15.0 if heavy else 1.0


def proc_mb(gid):
    return 700 if KATALOG[gid]["dimensi"] != "2d" else 450       # RAM per proses Chromium


def default_workers(gid):
    cpu = os.cpu_count() or 2
    heavy = KATALOG[gid]["dimensi"] != "2d"
    by_ram = max(1, (ram_mb() - 800) // proc_mb(gid))
    want = 2 if heavy else max(1, min(4, cpu // 2))   # SwiftShader sudah multi-thread: WebGL jarang untung > 2 proses
    env = os.environ.get("REDITOR_CONCURRENCY")
    if env:
        return max(1, int(env))
    return int(max(1, min(want, by_ram)))


MIN_CHUNK = 45   # frame minimal per potongan: muat halaman harus tertutup oleh kerja render
FORCE_CHUNK = 0  # dipakai bench untuk memaksa pembagian ke semua worker
FORCE_GL = ""    # dipakai bench untuk menguji jalur grafis tertentu


def pool_workers(gids, frames):
    """Jumlah proses Chromium untuk satu batch: terbaik terukur per gaya (bench), dibatasi RAM & jumlah kerja."""
    env = os.environ.get("REDITOR_CONCURRENCY")
    if env:
        return max(1, int(env))
    best = max(cost(g)[1] for g in gids)
    by_ram = max(1, (ram_mb() - 800) // max(proc_mb(g) for g in gids))
    by_work = max(1, -(-frames // MIN_CHUNK))
    return int(max(1, min(best, by_ram, by_work)))


def need_deps():
    if not os.path.exists(os.path.join(NM, "playwright-core")):
        sys.exit("mesin gaya belum dipasang: reditor gaya siapkan")


def sha(*parts):
    h = hashlib.sha256()
    for p in parts:
        if isinstance(p, str) and os.path.isdir(p):
            for d, _, fs in sorted(os.walk(p)):
                for f in sorted(fs):
                    fp = os.path.join(d, f)
                    h.update(fp.encode()); h.update(open(fp, "rb").read())
        elif isinstance(p, str) and os.path.isfile(p):
            h.update(open(p, "rb").read())
        else:
            h.update(json.dumps(p, sort_keys=True, ensure_ascii=False).encode())
    return h.hexdigest()[:16]


def link(src, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if os.path.lexists(dst):
        os.remove(dst)
    os.symlink(src, dst)


# ------------------------------------------------------------------ siapkan folder render
def prepare_template(gid, spec, dur, work):
    shutil.rmtree(work, ignore_errors=True)
    os.makedirs(work)
    html = open(os.path.join(HERE, "templates", KATALOG[gid]["templat"] + ".html")).read()
    data = json.dumps(spec, ensure_ascii=False).replace("</", "<\\/")
    open(os.path.join(work, "index.html"), "w").write(html.replace("__SPEC__", data).replace("__DURATION__", f"{dur:.3f}"))
    link(os.path.join(HERE, "fonts"), os.path.join(work, "fonts"))
    link(os.path.join(NM, "gsap", "dist", "gsap.min.js"), os.path.join(work, "vendor", "gsap.min.js"))
    link(os.path.join(NM, "three", "build", "three.module.js"), os.path.join(work, "vendor", "three", "three.module.js"))
    link(os.path.join(NM, "three", "examples", "jsm", "environments", "RoomEnvironment.js"),
         os.path.join(work, "vendor", "three", "addons", "environments", "RoomEnvironment.js"))


def prepare_engine(gid, proj, work):
    """Proyek adegan-kode (salinan mesin di studio/projects/<slug>/<gid>/) disajikan lewat symlink + paket bersama."""
    shutil.rmtree(work, ignore_errors=True)
    os.makedirs(work)
    for f in os.listdir(proj):
        link(os.path.join(proj, f), os.path.join(work, f))
    if gid == "kartun-3d":
        link(os.path.join(NM, "three"), os.path.join(work, "node_modules", "three"))
        link(os.path.join(HERE, "fonts"), os.path.join(work, "fonts"))


def run_batch(jobs, workers, progress=None):
    """Satu proses render.mjs untuk banyak job: browser dibuka sekali per worker dan dipakai ulang lintas segmen."""
    os.makedirs(WORK, exist_ok=True)
    bp = os.path.join(WORK, f"batch-{os.getpid()}-{int(time.time() * 1000)}.json")
    json.dump({"workers": workers, "gl": os.environ.get("REDITOR_GL", "swiftshader"), "minChunk": MIN_CHUNK, "jobs": jobs}, open(bp, "w"))
    p = subprocess.Popen(["node", os.path.join(HERE, "render.mjs"), bp], cwd=HERE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1)
    tail, stats = [], {}
    for line in p.stdout:
        line = line.rstrip()
        tail = (tail + [line])[-20:]
        m = re.match(r"statistik (\d+) buka=(\d+) muat=(\d+) frame=(\d+)", line)
        if m:
            stats[int(m.group(1))] = {"buka": int(m.group(2)), "muat": int(m.group(3)), "frame": int(m.group(4))}
        if progress:
            progress(line)
        elif line.startswith(("frame", "siap", "selesai", "[gagal]", "[pageerror]")):
            print("  " + line, flush=True)
    p.wait()
    os.remove(bp)
    if p.returncode != 0 or not all(os.path.exists(j["out"]) for j in jobs):
        raise RuntimeError("render gagal:\n" + "\n".join(tail))
    return stats


def plan_job(seg, out, draft=False):
    """Satu segmen -> job render (atau None bila cache cocok). Kembalikan (job|None, info)."""
    gid = seg["gaya"]
    K = KATALOG[gid]
    if K["mesin"] == "remotion":
        raise ValueError("remotion-kit tidak bisa dicampur: pakai komposisinya sendiri untuk seluruh video")
    dur = float(seg["dur"])
    key = sha(gid, seg.get("spec"), dur, seg.get("t0", 0), draft,
              os.path.join(HERE, "templates", K.get("templat", "") + ".html") if K["mesin"] == "hf" else os.path.join(ROOT, seg.get("proyek") or ""),
              os.path.join(HERE, "render.mjs"))
    info = {"gaya": gid, "out": out, "stamp": out + ".key", "key": key}
    if os.path.exists(out) and os.path.exists(info["stamp"]) and open(info["stamp"]).read() == key:
        info.update(cache=True, frame=0, tahan_dtk=0)
        return None, info
    work = os.path.join(WORK, key)
    job = {"dir": work, "fps": FPS, "width": K.get("lebar", 1080), "height": K.get("tinggi", 1920), "out": out,
           "jpeg": 88 if draft else 92, "crf": 20 if draft else 16, "cost": max(1, round(K["ms"] / 100))}
    if K["mesin"] == "hf":
        spec = {**K.get("spec", {}), **(seg.get("spec") or {})}
        nat = natural(gid, spec)
        anim = min(dur, nat) if nat else dur
        prepare_template(gid, spec, anim, work)
        frames = max(1, round(anim * FPS))
        job.update({"mode": "hf", "t0": 0, "frames": frames, "hold": round(max(0.0, dur - frames / FPS), 3),
                    "scale": 0.5 if draft and K["dimensi"] != "2d" else K["skala"], "globals": {"__NOAA": True} if draft else {}})
    else:
        proj = os.path.join(ROOT, seg.get("proyek") or "")
        if not seg.get("proyek") or not os.path.isdir(proj):
            raise ValueError(f"proyek {gid} tidak ada: {seg.get('proyek')} (buat dengan: reditor gaya proyek <slug> {gid})")
        prepare_engine(gid, proj, work)
        frames = max(1, round(dur * FPS))
        job.update({"mode": K["mesin"], "t0": float(seg.get("t0", 0)), "frames": frames, "hold": 0, "scale": 1,
                    "globals": {"NO_CAP": True}, "css": "#cap,#hud{display:none!important}" if gid == "kartun-3d" else "",
                    # kartun-cerah = kanvas murni -> tangkap langsung; kartun-3d punya overlay DOM (dip hitam) -> screenshot
                    "capture": "canvas" if gid == "kartun-cerah" else "screen"})
    b = bench_data().get(gid) or {}
    job["gl"] = FORCE_GL or b.get("jalur") or "cpu"
    if FORCE_CHUNK:
        job["minChunk"] = FORCE_CHUNK
    elif b.get("muat") and b.get("frame"):
        # pecah job ke worker lain hanya bila kerja render >= 3x biaya muat halaman yang terulang di worker itu
        job["minChunk"] = max(MIN_CHUNK, -(-3 * b["muat"] // b["frame"]))
    info.update(cache=False, frame=frames, tahan_dtk=job["hold"], work=work)
    return job, info


def expand(seg, out):
    """Segmen templat berisi beberapa spek -> sub-segmen (durasi dibagi rata) yang nanti disambung."""
    if KATALOG[seg["gaya"]]["mesin"] == "hf" and isinstance(seg.get("spec"), list):
        specs = seg["spec"]
        if len(specs) == 1:
            return [({**seg, "spec": specs[0]}, out)], None
        each = round(float(seg["dur"]) / len(specs), 3)
        return [({**seg, "spec": sp_, "dur": each}, f"{out}.i{j}.mp4") for j, sp_ in enumerate(specs)], out
    return [(seg, out)], None


def render_many(pairs, draft=False, progress=None, workers=None):
    """[(seg, out)] -> statistik per segmen. Semua job dirender dalam SATU batch (pool browser dipakai ulang)."""
    need_deps()
    plans = []
    for seg, out in pairs:
        os.makedirs(os.path.dirname(out), exist_ok=True)
        subs, joined = expand(seg, out)
        plans.append(([plan_job(s_, o_, draft) for s_, o_ in subs], joined))
    jobs = [j for items, _ in plans for j, _ in items if j]
    t = time.time()
    stats, w = {}, 0
    if jobs:
        w = workers or pool_workers({j_info["gaya"] for items, _ in plans for _, j_info in items if not j_info["cache"]},
                                    sum(j["frames"] for j in jobs))
        stats = run_batch(jobs, w, progress)
    el = round(time.time() - t, 1)
    res = []
    for items, joined in plans:
        for j, info in items:
            if j:
                open(info["stamp"], "w").write(info["key"])
                shutil.rmtree(info["work"], ignore_errors=True)
        if joined:
            lst = joined + ".list.txt"
            open(lst, "w").write("".join(f"file '{os.path.abspath(i['out'])}'\n" for _, i in items))
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", "-movflags", "+faststart", joined], check=True)
            os.remove(lst)
        infos = [i for _, i in items]
        res.append({"gaya": infos[0]["gaya"], "cache": all(i["cache"] for i in infos), "frame": sum(i["frame"] for i in infos),
                    "tahan_dtk": round(sum(i["tahan_dtk"] for i in infos), 2), "worker": w, "dtk_batch": el})
    res_stats = list(stats.values())
    return res, res_stats


def render_segment(seg, out, workers=None, draft=False, progress=None):
    return render_many([(seg, out)], draft, progress, workers)[0][0]


# ------------------------------------------------------------------ naskah -> kalimat
def naskah_text(src):
    sys.path.insert(0, os.path.join(ROOT, "editor"))
    from align_naskah import naskah_words  # noqa: E402
    return naskah_words(open(src).read())


def sentences(words):
    """Kelompokkan daftar kata naskah jadi kalimat (akhiran . ? !). Kembalikan [(i_awal, i_akhir_eksklusif, teks)]."""
    out, a = [], 0
    for i, w in enumerate(words):
        if re.search(r"[.?!…]+[\"')]*$", w) or i == len(words) - 1:
            out.append((a, i + 1, " ".join(words[a:i + 1])))
            a = i + 1
    return out


CTA_RE = re.compile(r"\b(ikuti|follow|subscribe|langganan)\b", re.I)


def cta_window(opt, sents, times, total):
    """Rentang (dtk) kartu CTA tempat logo tampil: kolom `gaya.cta` = false | nomor kalimat; bawaan = kalimat
    terakhir yang berisi ajakan ikuti/subscribe. Logo hanya di CTA (aturan proyek: tanpa watermark)."""
    if opt is False:
        return None
    k = opt if isinstance(opt, int) else next((i + 1 for i in range(len(sents) - 1, -1, -1) if CTA_RE.search(sents[i][2])), None)
    if not k or not 1 <= k <= len(sents):
        return None
    return {"a": round(times[k - 1][0], 3), "b": round(total, 3)}


def sentence_times(words_json, sents, nwords):
    """Waktu (dtk) tiap kalimat dari data kata produksi; tanpa data -> perkiraan WPS."""
    W = None
    if words_json and os.path.exists(words_json):
        d = json.load(open(words_json))
        if len(d.get("words", [])) == nwords:
            W = d
    res, t = [], 0.0
    for a, b, _ in sents:
        if W:
            fps = W["fps"]
            s = W["words"][a]["s"] / fps
            e = (W["words"][b]["s"] / fps) if b < nwords else W["total"] / fps
        else:
            s, e = t, t + (b - a) / WPS
            t = e
        res.append((round(s, 3), round(e, 3)))
    return res, bool(W)


# ------------------------------------------------------------------ rekomendasi
def score(text):
    """Skor per gaya: kata kunci biasa = 1, kata kunci kuat (sangat spesifik) = 2. Kalimat dianggap berbukti kuat bila skor >= 2."""
    low = " " + re.sub(r"[^\w%\s-]", " ", text.lower()) + " "
    low += " ".join(re.sub(r"(nya|mu|ku)$", "", w) for w in low.split()) + " "   # bakinya -> baki, suaramu -> suara
    sc = {}
    for gid in MIXABLE:
        K = KATALOG[gid]
        kuat = [k for k in K.get("kuat", []) if (" " + k + " ") in low or (k == "%" and "%" in low)]
        biasa = [k for k in K["kata"] if k not in kuat and ((" " + k + " ") in low or (k == "%" and "%" in low))]
        if gid == "garis-grafik" and re.search(r"\d+([.,]\d+)?\s*(%|persen|juta|miliar|ribu|kali)", low):
            biasa.append("angka")
        n = 2 * len(kuat) + len(biasa)
        if n:
            sc[gid] = (n, kuat + biasa)
    return sc


def rekomendasi(sents, times, min_seg=3.0, maks_gaya=3, default="kartun-cerah"):
    rows = []
    for (_a, _b, txt), (s, e) in zip(sents, times):
        sc = score(txt)
        rows.append({"teks": txt, "a": s, "b": e, "skor": {k: v[0] for k, v in sc.items()}, "kata": {k: v[1] for k, v in sc.items()}})
    # Gaya PEMBAWA (bisa membawa seluruh cerita: kartun-cerah, kartun-3d) vs SISIPAN (templat satu animasi ~4 dtk untuk
    # bagian tertentu). Pembawa = kartun-3d bila kalimat berbukti kuat (>= 2 kata kunci) menguasai >= 40% durasi; selain itu
    # bawaan kartun-cerah (2D, paling murah). Sisipan hanya dipakai di kalimat berbukti kuat.
    dur_total = max(1e-6, rows[-1]["b"] - rows[0]["a"]) if rows else 1
    utama = default
    for k in (g for g in MIXABLE if KATALOG[g].get("peran") == "pembawa" and g != default):
        cover = sum(r["b"] - r["a"] for r in rows if r["skor"].get(k, 0) >= 2)
        if cover / dur_total >= 0.4:
            utama = k
    for r in rows:
        best = max(r["skor"].items(), key=lambda x: x[1], default=(None, 0))
        r["gaya"] = best[0] if best[0] and best[0] != utama and best[1] >= 2 else utama
        r["alasan"] = (f"kata kunci {', '.join(r['kata'][best[0]])}" if r["gaya"] != utama else "ikut gaya utama")
    # gabung kalimat bersebelahan bergaya sama, lalu segmen pendek dilebur ke gaya utama
    segs = []
    for n, r in enumerate(rows, 1):
        if segs and segs[-1]["gaya"] == r["gaya"]:
            segs[-1]["b"] = r["b"]; segs[-1]["kalimat"][1] = n; segs[-1]["teks"] += " " + r["teks"]
        else:
            segs.append({"gaya": r["gaya"], "a": r["a"], "b": r["b"], "kalimat": [n, n], "teks": r["teks"], "alasan": r["alasan"]})
    for s in segs:
        if s["gaya"] != utama and s["b"] - s["a"] < min_seg:
            s["alasan"] = f"terlalu pendek ({s['b'] - s['a']:.1f} dtk < {min_seg}) untuk ganti gaya -> {utama}"
            s["gaya"] = utama
    for s in segs:
        if s["gaya"] != utama and KATALOG[s["gaya"]]["mesin"] == "hf":
            n = instances(s["gaya"], s["b"] - s["a"])
            if n > 1:
                s["alasan"] += f"; {s['b'] - s['a']:.1f} dtk -> {n} spek (satu animasi per <= {natural(s['gaya'], KATALOG[s['gaya']].get('spec', {})) + HOLD_MAX:.1f} dtk)"
    # batasi jumlah gaya: buang gaya sekunder yang paling sedikit durasinya
    while len({s["gaya"] for s in segs}) > maks_gaya:
        dur_by = {}
        for s in segs:
            if s["gaya"] != utama:
                dur_by[s["gaya"]] = dur_by.get(s["gaya"], 0) + s["b"] - s["a"]
        drop = min(dur_by, key=dur_by.get)
        for s in segs:
            if s["gaya"] == drop:
                s["gaya"], s["alasan"] = utama, f"maks {maks_gaya} gaya per video -> {utama}"
    merged = []
    for s in segs:
        if merged and merged[-1]["gaya"] == s["gaya"]:
            m = merged[-1]; m["b"] = s["b"]; m["kalimat"][1] = s["kalimat"][1]; m["teks"] += " " + s["teks"]
        else:
            merged.append(dict(s))
    return utama, rows, merged


HOLD_MAX = 2.0  # dtk frame terakhir templat boleh ditahan (push-in Remotion tetap memberi gerak); lebih lama -> spek tambahan


def instances(gid, dur):
    """Jumlah spek (animasi) templat yang dibutuhkan untuk mengisi segmen tanpa menahan frame > HOLD_MAX."""
    nat = natural(gid, KATALOG[gid].get("spec", {}))
    if not nat:
        return 1
    n = 1
    while dur / n > nat + HOLD_MAX:
        n += 1
    return n


def estimasi(segs):
    """Perkiraan detik render: buka browser sekali per batch + per segmen (muat halaman + frame / throughput).
    Templat = frame animasi saja (sisanya ditahan); mesin adegan-kode = seluruh durasi."""
    tot, rinci, overhead = 0.0, [], 0.0
    for s in segs:
        K = KATALOG[s["gaya"]]
        dur = s["b"] - s["a"]
        n = 1
        if K["mesin"] == "hf":
            nat = natural(s["gaya"], K.get("spec", {}))
            n = instances(s["gaya"], dur)
            frames = min(dur / n, nat) * FPS * n if nat else dur * FPS
        else:
            frames = dur * FPS
        ms, w, buka, muat = cost(s["gaya"])
        overhead = max(overhead, buka)
        sec = frames * ms / 1000 + muat * (n if K["mesin"] == "hf" else 1)   # tiap spek templat = satu muat halaman
        tot += sec
        rinci.append({"gaya": s["gaya"], "frame": int(frames), "ms_frame": round(ms), "worker": w, "dtk": round(sec)})
    return round(tot + overhead), rinci


def cmd_rekomendasi(a):
    src, wj, slug = a.sumber, None, None
    mp = os.path.join(STUDIO, "projects", src, "manifest.json")
    if os.path.exists(mp):
        slug = src
        M = json.load(open(mp))
        src = os.path.join(ROOT, M["naskah"])
        wj = os.path.join(ROOT, M["words"]) if M.get("words") else None
    if not os.path.exists(src):
        sys.exit(f"naskah tidak ada: {src}")
    words = naskah_text(src)
    sents = sentences(words)
    times, real = sentence_times(wj, sents, len(words))
    utama, rows, segs = rekomendasi(sents, times, min_seg=a.min_seg, maks_gaya=a.maks)
    est, rinci = estimasi(segs)
    single_est, _ = estimasi([{"gaya": utama, "a": rows[0]["a"], "b": rows[-1]["b"]}]) if rows else (0, [])
    kombinasi = len({s["gaya"] for s in segs}) > 1
    hasil = {"naskah": os.path.relpath(src, ROOT), "waktu_dari": "data kata produksi" if real else f"perkiraan {WPS} kata/dtk",
             "gaya_utama": utama, "kombinasi": kombinasi, "segmen": segs, "estimasi_render_dtk": est, "rinci": rinci,
             "estimasi_satu_gaya_dtk": single_est, "kalimat": rows,
             "catatan": sorted({f"{s['gaya']}: templatnya satu adegan contoh -> adegan baru ditulis per topik" for s in segs if KATALOG[s["gaya"]].get("kode")})}
    if slug:
        out = os.path.join(STUDIO, "projects", slug, "gaya-rekomendasi.json")
        json.dump(hasil, open(out, "w"), indent=1, ensure_ascii=False)
    print(f"Naskah: {hasil['naskah']} · {len(rows)} kalimat · waktu dari {hasil['waktu_dari']}")
    print(f"Gaya utama: {utama} ({KATALOG[utama]['nama']})")
    print("Kombinasi: " + ("YA" if kombinasi else "TIDAK — satu gaya cukup untuk isi naskah ini"))
    for s in segs:
        print(f"  kal {s['kalimat'][0]:>2}-{s['kalimat'][1]:<2} {s['a']:6.1f}-{s['b']:6.1f} dtk  {s['gaya']:<15} {s['alasan']}")
    for r in rinci:
        print(f"  render {r['gaya']:<15} {r['frame']:>5} frame × {r['ms_frame']} ms ({r['worker']} worker) ≈ {r['dtk'] // 60} mnt {r['dtk'] % 60} dtk")
    print(f"Perkiraan render: {est // 60} mnt {est % 60} dtk" + (f" (satu gaya {utama}: {single_est // 60} mnt {single_est % 60} dtk)" if kombinasi else ""))
    for c in hasil["catatan"]:
        print("  catatan: " + c)
    if not bench_data():
        print("  (biaya masih perkiraan; jalankan `reditor gaya bench` untuk angka perangkat ini)")
    if slug:
        print(f"-> studio/projects/{slug}/gaya-rekomendasi.json (Claude memeriksa isi naskah sebelum dipakai di manifest)")


# ------------------------------------------------------------------ bench
def cmd_bench(a):
    """Ukur per gaya: buka browser, muat halaman, ms/frame stabil per worker untuk 1/2/4 worker (frame tetap)."""
    global FORCE_CHUNK, FORCE_GL
    need_deps()
    ids = a.id or list(TEMPLATE_STYLES)
    res = bench_data()
    cpu = os.cpu_count() or 2
    for gid in ids:
        K = KATALOG.get(gid) or sys.exit(f"gaya tidak dikenal: {gid}")
        if K["mesin"] == "remotion":
            continue
        if K["mesin"] == "hf":
            seg = {"gaya": gid, "dur": natural(gid, K.get("spec", {}))}
        elif a.proyek:
            seg = {"gaya": gid, "proyek": a.proyek, "t0": a.mulai, "dur": a.frame / FPS}
        else:
            log(f"{gid}: dilewati (adegan-kode: reditor gaya bench {gid} --proyek studio/projects/<slug>/{gid} --mulai <dtk>)")
            continue
        n = round(seg["dur"] * FPS)
        best = None
        jalur_uji = ["cpu", "angle"] if K["dimensi"] != "2d" else ["cpu"]   # WebGL: uji kedua jalur grafis
        for jalur in jalur_uji:
            for w in sorted({1, 2, min(4, max(1, cpu // 2))}):
                if w > 1 and (ram_mb() - 800) // proc_mb(gid) < w:
                    log(f"{gid}: {w} worker dilewati (RAM)")
                    break
                out = os.path.join(WORK, f"bench-{gid}-{jalur}-{w}.mp4")
                FORCE_CHUNK, FORCE_GL = max(10, n // w), jalur
                try:
                    _, st = render_many([(seg, out)], workers=w)
                except RuntimeError as e:
                    log(f"{gid} {jalur} {w} worker: gagal: {str(e)[-200:]}")
                    break
                finally:
                    FORCE_CHUNK, FORCE_GL = 0, ""
                    for f in (out, out + ".key"):
                        if os.path.exists(f):
                            os.remove(f)
                st = st[0]
                thr = st["frame"] / w                           # ms per frame pada throughput penuh
                log(f"{gid}: {jalur} {w} worker -> buka {st['buka']} ms, muat {st['muat']} ms, {st['frame']} ms/frame/worker = {thr:.0f} ms/frame efektif")
                if best is None or thr < best[0] * 0.9:
                    best = (thr, w, st, jalur)
        if best:
            thr, w, st, jalur = best
            res[gid] = {"frame": st["frame"], "worker": w, "jalur": jalur, "buka": st["buka"], "muat": st["muat"], "ms_efektif": round(thr),
                        "diukur": time.strftime("%Y-%m-%d %H:%M"), "cpu": cpu, "frame_uji": n}
            os.makedirs(os.path.dirname(BENCH), exist_ok=True)
            json.dump(res, open(BENCH, "w"), indent=1)
    cmd_list(None)


# ------------------------------------------------------------------ list / siapkan / coba / proyek
def cmd_list(_a):
    b = bench_data()
    print(f"{'gaya':<15} {'dim':<5} {'mesin':<8} {'ms/frame':>9} {'w':>2}  cocok untuk")
    for gid, K in KATALOG.items():
        ms, w, _, _ = cost(gid)
        tag = "" if gid in b else "~"
        kode = " [adegan ditulis per topik]" if K.get("kode") else ""
        print(f"{gid:<15} {K['dimensi']:<5} {K['mesin']:<8} {tag + str(round(ms)):>9} {w:>2}  {K['cocok']}{kode}")
    print("~ = perkiraan (belum di-bench). Rincian: editor/gaya/README.md")


def cmd_siapkan(_a):
    subprocess.run(["npm", "install", "--no-audit", "--no-fund"], cwd=HERE, check=True)
    log("siap: playwright-core, three, gsap di editor/gaya/node_modules (Chromium sistem dipakai, tidak diunduh)")


def cmd_coba(a):
    K = KATALOG.get(a.id) or sys.exit(f"gaya tidak dikenal: {a.id}")
    spec = json.load(open(a.spec)) if a.spec else {}
    out = os.path.join(ROOT, "out", f"gaya-{a.id}.mp4")
    if K["mesin"] == "hf":
        seg = {"gaya": a.id, "spec": spec, "dur": a.durasi or natural(a.id, {**K.get("spec", {}), **spec}) + 0.5}
    else:
        proj = a.proyek or sys.exit("gaya adegan-kode butuh --proyek studio/projects/<slug>/<gaya>")
        seg = {"gaya": a.id, "proyek": proj, "t0": a.mulai, "dur": a.durasi or 3.0}
    if a.snap:
        seg["dur"] = max(float(x) for x in a.snap.split(",")) + 1 / FPS
    st = render_segment(seg, out, draft=a.draf)
    if a.snap:
        for t in a.snap.split(","):
            p = out.replace(".mp4", f"-{t}.jpg")
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", t, "-i", out, "-frames:v", "1", p], check=True)
            print("still:", os.path.relpath(p, ROOT))
    print(json.dumps(st, ensure_ascii=False), "->", os.path.relpath(out, ROOT))


def belajar_biaya(res, stats):
    """Biaya render terukur dari produksi -> gaya-bench.json, supaya perkiraan waktu (rekomendasi/ETA) ikut kenyataan.
    Pilihan worker & jalur grafis dari `reditor gaya bench` dipertahankan; hanya ms/frame, buka & muat yang diperbarui
    (rata-rata bergerak antar-produksi). Adegan produksi biasanya lebih berat dari adegan uji bench."""
    baru = [r for r in res if not r["cache"]]
    if not baru or len(baru) != len(stats):
        return
    B = bench_data()
    for r, st in zip(baru, stats):
        if r["frame"] < 60 or not st.get("frame"):
            continue
        lama = B.get(r["gaya"]) or {}
        fr = round(0.5 * lama["frame"] + 0.5 * st["frame"]) if lama.get("sumber") == "produksi" else st["frame"]
        w = lama.get("worker") or r["worker"]
        B[r["gaya"]] = {**lama, "frame": fr, "worker": w, "buka": st["buka"], "muat": st["muat"],
                        "ms_efektif": round(fr / max(1, w)), "sumber": "produksi"}
        log(f"biaya {r['gaya']} dipelajari dari produksi: {fr} ms/frame/worker x {w} worker")
    os.makedirs(os.path.dirname(BENCH), exist_ok=True)
    json.dump(B, open(BENCH, "w"), indent=1)


def cmd_proyek(a):
    if a.gaya not in ("kartun-3d", "kartun-cerah"):
        sys.exit("proyek adegan-kode hanya untuk kartun-3d / kartun-cerah")
    dst = os.path.join(STUDIO, "projects", a.slug, a.gaya)
    if os.path.exists(dst):
        sys.exit(f"sudah ada: {os.path.relpath(dst, ROOT)} (edit langsung; hapus dulu bila ingin mulai ulang)")
    shutil.copytree(os.path.join(HERE, "engine", a.gaya), dst)
    f = "src/shots.js" if a.gaya == "kartun-3d" else "shots.js"
    print(f"-> {os.path.relpath(dst, ROOT)}  (tulis adegan di {f}; waktu dalam detik VO)")
    if a.gaya == "kartun-3d":
        print("   gaya terkunci: stickman Cetakinds (src/cetakinds.js, referensi/stickman-cetakinds.md); contoh = adegan k3-10")


# ------------------------------------------------------------------ bangun (untuk produksi)
# ------------------------------------------------------------------ QC keterbacaan tulisan (kartun-3d + indonesia.js)
TEKS_HURUF_MIN = 22      # px tinggi huruf kapital minimum pada 1080x1920 (≈1,1% tinggi layar: masih terbaca di HP)
TEKS_TERLIHAT_MIN = 0.9  # bagian permukaan tulisan yang harus tampak (tidak tertutup / di luar bingkai)
TEKS_PER_SHOT = 2        # aturan stickman-cetakinds.md: minimal 2 tulisan terbaca per shot
TEKS_ZONA_ATAS = 640     # px: sepertiga atas = zona kartu/teks layar Remotion
TEKS_QC_DIR = os.path.join(ROOT, ".reditor-work", "teks-qc")


def nilai_teks(sampel, langkah=0.5, huruf_min=TEKS_HURUF_MIN, per_shot=TEKS_PER_SHOT, kecuali=()):
    """Sampel window.cekTeks (cek_teks.mjs) -> laporan {dipakai, lulus, shot:[...], masalah:[...], peringatan:[...]}.
    Tulisan 'terbaca' di satu sampel bila terlihat >= 90% dan huruf >= huruf_min px. Satu tulisan dihitung terbaca di
    shot bila terbaca selama >= min(1 dtk, setengah durasi shot). Gagal: shot dengan < per_shot tulisan wajib terbaca,
    atau tulisan wajib yang tampil tapi tidak pernah terbaca (tertutup / terlalu kecil). Tulisan latar (latar=True, mis.
    papan ruko) ikut dihitung bila terbaca, tapi tidak dianggap masalah bila tertutup."""
    if not any(s["teks"] for s in sampel):
        return {"dipakai": False, "lulus": True, "shot": [], "masalah": [], "peringatan": []}
    shots = {}
    for s in sampel:
        d = shots.setdefault(s["shot"], {"sampel": 0, "label": {}})
        d["sampel"] += 1
        for x in s["teks"]:
            L = d["label"].setdefault(x["label"], {"wajib": x.get("wajib", True), "latar": x.get("latar", False), "tampil": 0, "terbaca": 0, "tertutup": 0,
                                                   "kecil": 0, "sebagian": 0, "zonaAtas": 0, "hurufMaks": 0.0})
            if x["diBingkai"] < 0.5 or not x["menghadap"]:
                continue
            L["tampil"] += 1
            L["hurufMaks"] = max(L["hurufMaks"], x["hurufPx"])
            if x["terlihat"] < 0.5:
                L["tertutup"] += 1
            elif x["hurufPx"] < huruf_min:
                L["kecil"] += 1
            elif x["terlihat"] < TEKS_TERLIHAT_MIN:
                L["sebagian"] += 1
            if x["terlihat"] >= TEKS_TERLIHAT_MIN and x["hurufPx"] >= huruf_min:
                L["terbaca"] += 1
            if x["yPx"] < TEKS_ZONA_ATAS:
                L["zonaAtas"] += 1
    laporan, masalah, peringatan = [], [], []
    for idx in sorted(shots):
        d = shots[idx]
        butuh = max(1, round(min(1.0, d["sampel"] * langkah / 2) / langkah))
        terbaca = sorted(k for k, L in d["label"].items() if L["wajib"] and L["terbaca"] >= butuh)
        bebas = idx in kecuali
        laporan.append({"shot": idx, "detik": round(d["sampel"] * langkah, 2), "terbaca": terbaca, "bebas": bebas,
                        "lulus": bebas or len(terbaca) >= per_shot})
        if not bebas and len(terbaca) < per_shot:
            masalah.append(f"shot {idx}: hanya {len(terbaca)} tulisan terbaca (minimal {per_shot})")
        for k, L in sorted(d["label"].items()):
            if not L["wajib"] or L["latar"] or L["tampil"] < 2:   # latar (ruko) boleh tertutup benda di depannya
                continue
            if L["terbaca"] < butuh:
                sebab = max(("tertutup", "kecil", "sebagian"), key=lambda c: L[c])
                pct = round(100 * L[sebab] / L["tampil"])
                masalah.append(f"shot {idx}: '{k}' " + {
                    "tertutup": f"tertutup objek lain ({pct}% waktu tampil)",
                    "kecil": f"hurufnya terlalu kecil (maks {L['hurufMaks']:.1f} px < {huruf_min} px)",
                    "sebagian": f"hanya sebagian terlihat: terpotong bingkai atau tertutup sebagian ({pct}% waktu tampil)"}[sebab])
            elif L["tertutup"] / L["tampil"] >= 0.3:
                peringatan.append(f"shot {idx}: '{k}' sering tertutup ({round(100 * L['tertutup'] / L['tampil'])}% waktu tampil)")
            if L["zonaAtas"] / L["tampil"] >= 0.5:
                peringatan.append(f"shot {idx}: '{k}' di sepertiga atas layar, bisa tertimpa teks layar")
    return {"dipakai": True, "lulus": not masalah, "shot": laporan, "masalah": masalah, "peringatan": peringatan}


def cek_teks(proj, t0=0.0, dur=0.0, langkah=0.5):
    """Jalankan cek_teks.mjs pada salinan mesin kartun-3d di `proj` -> daftar sampel (tanpa render; beberapa detik)."""
    need_deps()
    work = os.path.join(WORK, "cek-teks-" + sha(proj, time.time())[:8])
    prepare_engine("kartun-3d", proj, work)
    try:
        r = subprocess.run(["node", os.path.join(HERE, "cek_teks.mjs"), work, str(t0), str(dur), str(langkah)],
                           cwd=HERE, capture_output=True, text=True, timeout=900)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    if r.returncode != 0:
        raise RuntimeError("cek-teks gagal: " + (r.stderr or r.stdout)[-400:])
    out = json.loads(r.stdout.strip().splitlines()[-1])
    for e in out.get("error") or []:
        log(f"[cek-teks] pageerror: {e}")
    return out["sampel"]


def qc_teks(slug, pairs, M, langkah=0.5):
    """QC tulisan semua segmen kartun-3d -> .reditor-work/teks-qc/<slug>.json (dibaca QC produksi). Kembalikan laporan."""
    q = M.get("qcTeks") or {}
    sampel = []
    for seg, _ in pairs:
        if seg["gaya"] != "kartun-3d" or not seg.get("proyek"):
            continue
        sampel += cek_teks(os.path.join(ROOT, seg["proyek"]), seg.get("t0", 0), seg["dur"], langkah)
    rep_ = nilai_teks(sampel, langkah, q.get("hurufMin", TEKS_HURUF_MIN), q.get("perShot", TEKS_PER_SHOT), tuple(q.get("kecualiShot", ())))
    os.makedirs(TEKS_QC_DIR, exist_ok=True)
    json.dump(rep_, open(os.path.join(TEKS_QC_DIR, f"{slug}.json"), "w"), indent=1, ensure_ascii=False)
    return rep_


def lapor_teks(rep_):
    if not rep_["dipakai"]:
        log("cek-teks: adegan tidak memakai tulisan indonesia.js, dilewati")
        return
    for sh in rep_["shot"]:
        log(f"cek-teks shot {sh['shot']} ({sh['detik']} dtk): {len(sh['terbaca'])} terbaca" + (" [bebas]" if sh["bebas"] else "")
            + (": " + ", ".join(sh["terbaca"]) if sh["terbaca"] else ""))
    for m in rep_["masalah"]:
        log(f"PERINGATAN cek-teks: {m}")
    for m in rep_["peringatan"]:
        log(f"catatan cek-teks: {m}")
    log("cek-teks: " + ("LULUS" if rep_["lulus"] else f"GAGAL ({len(rep_['masalah'])} masalah) — perbaiki posisi kamera/properti sebelum render panjang"))


def cmd_cek_teks(a):
    if a.proyek:
        rep_ = nilai_teks(cek_teks(os.path.join(ROOT, a.proyek), a.mulai, a.durasi or 0.0, a.langkah), a.langkah)
    else:
        a.slug or sys.exit("pakai: reditor gaya cek-teks <slug>  atau  --proyek studio/projects/<slug>/kartun-3d")
        M, pairs, _, _ = rencana_segmen(a.slug)
        rep_ = qc_teks(a.slug, pairs, M, a.langkah)
    lapor_teks(rep_)
    if a.json:
        print(json.dumps(rep_, ensure_ascii=False, indent=1))
    sys.exit(0 if rep_["lulus"] else 1)


def rencana_segmen(slug):
    """Manifest "gaya" -> (M, [(seg, out)], plan, waktu) dengan waktu tiap segmen dari data kata (dipakai bangun & cek-teks).
    waktu = {"total": dtk, "sents": kalimat, "times": [(awal, akhir), ...]}."""
    mp = os.path.join(STUDIO, "projects", slug, "manifest.json")
    M = json.load(open(mp))
    G = M.get("gaya") or sys.exit("manifest tidak punya kolom 'gaya'")
    wj = os.path.join(ROOT, M["words"])
    if M.get("teksLayar"):  # tanpa VO: kata dari kartu teks layar (ditulis produksi.py, satu kartu = satu kalimat)
        words = [w["w"] for w in json.load(open(wj))["words"]] if os.path.exists(wj) else []
    else:
        words = naskah_text(os.path.join(ROOT, M["naskah"]))
    sents = sentences(words)
    times, real = sentence_times(wj, sents, len(words))
    if not real:
        sys.exit("data kata belum sesuai naskah: jalankan dulu `reditor produksi <slug> --sampai kata`")
    total = json.load(open(wj))["total"] / FPS
    pub = os.path.join(STUDIO, "public", "gaya", slug)
    os.makedirs(pub, exist_ok=True)
    plan, pairs = [], []
    for i, s in enumerate(G["segmen"]):
        k0, k1 = s["kalimat"]
        if not (1 <= k0 <= k1 <= len(sents)):
            sys.exit(f"segmen {i + 1}: kalimat {k0}-{k1} di luar 1-{len(sents)}")
        if i and k0 != G["segmen"][i - 1]["kalimat"][1] + 1:
            sys.exit(f"segmen {i + 1}: harus mulai di kalimat {G['segmen'][i - 1]['kalimat'][1] + 1} (segmen bersambung tanpa celah)")
        if s["gaya"] not in MIXABLE:
            sys.exit(f"segmen {i + 1}: gaya '{s['gaya']}' tidak bisa dipakai di GayaKombinasi")
        start = 0.0 if i == 0 else times[k0 - 1][0]
        nxt = G["segmen"][i + 1]["kalimat"][0] if i + 1 < len(G["segmen"]) else None
        end = times[nxt - 1][0] if nxt else total
        seg = {"gaya": s["gaya"], "spec": s.get("spec"), "proyek": s.get("proyek"), "t0": start, "dur": round(end - start, 3)}
        if KATALOG[s["gaya"]]["mesin"] == "hf":
            n_need = instances(s["gaya"], end - start)
            n_have = len(s["spec"]) if isinstance(s.get("spec"), list) else 1
            if n_have < n_need:
                log(f"PERINGATAN segmen {i + 1}: {end - start:.1f} dtk butuh {n_need} spek {s['gaya']} (ada {n_have}); frame akhir ditahan lama, QC ritme bisa gagal")
        name = f"{i + 1:02d}-{s['gaya']}.mp4"
        log(f"segmen {i + 1}/{len(G['segmen'])} {s['gaya']} {start:.2f}-{end:.2f} dtk")
        pairs.append((seg, os.path.join(pub, name)))
        plan.append({"a": round(start, 3), "b": round(end, 3), "src": f"gaya/{slug}/{name}", "gaya": s["gaya"], "zoom": s.get("zoom", True)})
    return M, pairs, plan, {"total": total, "sents": sents, "times": times}


def cmd_bangun(a):
    """Render semua segmen manifest "gaya" -> studio/public/gaya/<slug>/NN.mp4 + studio/src/gaya/plan.json."""
    t_all = time.time()
    M, pairs, plan, waktu = rencana_segmen(a.slug)
    G, total, sents, times = M["gaya"], waktu["total"], waktu["sents"], waktu["times"]
    pub = os.path.join(STUDIO, "public", "gaya", a.slug)
    # QC tulisan adegan SEBELUM render panjang: tanpa render, beberapa detik
    if any(seg["gaya"] == "kartun-3d" for seg, _ in pairs):
        try:
            lapor_teks(qc_teks(a.slug, pairs, M))
        except (RuntimeError, ValueError, subprocess.TimeoutExpired) as e:
            log(f"PERINGATAN cek-teks tidak jalan: {str(e)[-200:]}")

    def prog(line):
        if line.startswith(("frame", "siap", "[gagal]", "[pageerror]")):
            m = re.match(r"frame (\d+) (.*)", line)
            print(f"  job{int(m.group(1)) + 1} frame {m.group(2)}" if m else "  " + line, flush=True)
    res, stats = render_many(pairs, progress=prog)
    for k, st in enumerate(stats):
        log(f"job {k + 1}: buka browser {st['buka']} ms, muat halaman {st['muat']} ms, {st['frame']} ms/frame/worker")
    for i, st in enumerate(res):
        log(f"segmen {i + 1}: " + ("cache" if st["cache"] else f"{st['frame']} frame dirender, {st['tahan_dtk']} dtk ditahan gratis"))
    belajar_biaya(res, stats)
    used = [os.path.basename(o) for _, o in pairs]
    for f in os.listdir(pub):
        if not any(f == u or f.startswith(u + ".") for u in used):
            os.remove(os.path.join(pub, f))
    P = {"_catatan": "Ditulis `reditor produksi` (editor/gaya/gaya.py bangun). Jangan diedit manual.", "slug": a.slug,
         "fps": FPS, "total": round(total * FPS), "segments": plan, "chips": M["gaya"].get("chip", []), "captionTop": M["gaya"].get("captionTop", 1300),
         "cta": cta_window(G.get("cta"), sents, times, total), "disclaimer": M.get("disclaimer") or "",
         "teks": M.get("teksLayar") or []}
    pj = os.path.join(STUDIO, "src", "gaya", "plan.json")
    new = json.dumps(P, indent=1, ensure_ascii=False)
    if not os.path.exists(pj) or open(pj).read() != new:
        open(pj, "w").write(new)
    log(f"rencana -> studio/src/gaya/plan.json ({len(plan)} segmen, {time.time() - t_all:.0f} dtk)")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    sp.add_parser("list")
    sp.add_parser("siapkan")
    b = sp.add_parser("bench"); b.add_argument("id", nargs="*"); b.add_argument("--frame", type=int, default=90)
    b.add_argument("--proyek"); b.add_argument("--mulai", type=float, default=0.0)
    r = sp.add_parser("rekomendasi"); r.add_argument("sumber"); r.add_argument("--min-seg", type=float, default=3.0); r.add_argument("--maks", type=int, default=3)
    p = sp.add_parser("proyek"); p.add_argument("slug"); p.add_argument("gaya")
    c = sp.add_parser("coba"); c.add_argument("id"); c.add_argument("spec", nargs="?"); c.add_argument("--snap"); c.add_argument("--durasi", type=float)
    c.add_argument("--proyek"); c.add_argument("--mulai", type=float, default=0.0); c.add_argument("--draf", action="store_true")
    g = sp.add_parser("bangun"); g.add_argument("slug")
    k = sp.add_parser("cek-teks"); k.add_argument("slug", nargs="?"); k.add_argument("--proyek"); k.add_argument("--mulai", type=float, default=0.0)
    k.add_argument("--durasi", type=float, default=0.0); k.add_argument("--langkah", type=float, default=0.5); k.add_argument("--json", action="store_true")
    a = ap.parse_args()
    {"list": cmd_list, "siapkan": cmd_siapkan, "bench": cmd_bench, "rekomendasi": cmd_rekomendasi, "proyek": cmd_proyek,
     "coba": cmd_coba, "bangun": cmd_bangun, "cek-teks": cmd_cek_teks}[a.cmd](a)


if __name__ == "__main__":
    main()
