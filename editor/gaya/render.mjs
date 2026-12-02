// render.mjs — renderer universal gaya animasi (editor/gaya). Dipanggil oleh gaya.py, bukan langsung oleh pengguna.
//
//   node editor/gaya/render.mjs <batch.json>
//
// batch = { workers, gl: "swiftshader"|"gpu", minChunk, jobs: [job, ...] }
// job   = {
//   dir, entry: "index.html",          folder yang disajikan (server HTTP lokal 127.0.0.1, satu prefix per job)
//   mode: "hf" | "renderAt" | "frame", protokol seek: hf = timeline GSAP (window.__timelines) + event hf-seek (three.js);
//                                      renderAt = window.renderAt(t); frame = window.renderFrame(f)
//   t0, frames, fps,                   rentang yang dirender (detik awal, jumlah frame)
//   width, height, scale,              ukuran halaman/keluaran; skala resolusi WebGL (window.__RSCALE)
//   hold,                              detik frame terakhir ditahan (tpad ffmpeg, TIDAK dirender)
//   globals, css,                      variabel window sebelum halaman jalan; CSS tambahan
//   gl: "cpu" | "angle"               jalur grafis (lihat GL_ARGS); default cpu
//   jpeg, crf, out                     kualitas tangkapan, kualitas x264 antara, mp4 keluaran
//   capture: "canvas"                   ambil JPEG langsung dari <canvas> (engine kanvas murni; lebih murah dari screenshot)
//   minChunk                           frame minimal per potongan untuk job ini (dari biaya muat halaman terukur)
// }
// Efisiensi: POOL browser — tiap worker membuka Chromium SEKALI lalu dipakai untuk semua potongan semua job (pindah job =
// muat halaman, bukan buka browser). Job dipecah jadi potongan >= minChunk frame supaya biaya muat halaman tertutup.
// stdout: "siap w<k> <ms>", "frame <job> <i>/<n> <ms>ms/frame", "statistik <job> buka=<ms> muat=<ms> frame=<ms>", "selesai <job> <out> <dtk>".
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const batch = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const jobs = batch.jobs;
const minChunk = batch.minChunk || 45;
const browserPath = process.env.REDITOR_BROWSER || ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find((p) => fs.existsSync(p));
if (!browserPath) { console.error('Chromium tidak ditemukan: export REDITOR_BROWSER=/usr/bin/chromium'); process.exit(2); }

// ---- server statis: /j<idx>/... -> jobs[idx].dir (hanya di bawah folder itu; symlink fonts/vendor diikuti)
const ROOTS = jobs.map((j) => path.resolve(j.dir));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  const m = decodeURIComponent(req.url.split('?')[0]).match(/^\/j(\d+)\/(.*)$/);
  const root = m && ROOTS[Number(m[1])];
  if (!root) { res.writeHead(404); res.end(); return; }
  const p = path.resolve(root, m[2]);
  if (p !== root && !p.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
  fs.readFile(p, (e, d) => {
    if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); res.end(d);
  });
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const PORT = server.address().port;

// Jalur grafis per job (dipilih bench per gaya, terukur di HP ini):
//   cpu/vulkan: hanya --enable-unsafe-swiftshader — kanvas 2D & DOM dirasterisasi CPU (2-4x lebih cepat), WebGL lewat SwiftShader-Vulkan
//   angle     : paksa ANGLE-SwiftShader — lebih cepat untuk sebagian WebGL berat (voxel, kartun-3d), lambat untuk 2D
//   gpu       : GPU sungguhan (REDITOR_GL=gpu)
const GL_ARGS = {
  cpu: ['--enable-unsafe-swiftshader'],
  vulkan: ['--enable-unsafe-swiftshader'],
  angle: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  gpu: ['--enable-gpu', '--ignore-gpu-blocklist'],
};
const glOf = (j) => (batch.gl === 'gpu' ? 'gpu' : (j.gl === 'angle' ? 'angle' : 'cpu'));
const baseArgs = ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--hide-scrollbars', '--disable-extensions'];

// ---- tugas: potongan frame tiap job. Job berat (WebGL) dulu supaya tidak jadi ekor panjang di akhir.
const workers = Math.max(1, batch.workers || 1);
const tasks = [];
jobs.forEach((j, ji) => {
  const n = Math.max(1, j.frames | 0);
  const pieces = Math.max(1, Math.min(workers, Math.floor(n / (j.minChunk || minChunk)) || 1));
  const size = Math.ceil(n / pieces);
  for (let a = 0, k = 0; a < n; a += size, k++) tasks.push({ ji, k, a, b: Math.min(n, a + size), last: a + size >= n, weight: (j.cost || 1) * (Math.min(n, a + size) - a) });
  j._parts = [];
  j._done = 0;
  j._stat = { load: [], frameMs: [] };
});
tasks.sort((x, y) => y.weight - x.weight);

async function seek(page, mode, t, f) {
  return page.evaluate(async ([mode, t, f]) => {
    if (mode === 'frame') { window.renderFrame(f); return; }
    if (mode === 'renderAt') { window.renderAt(t); return; }
    window.__hfThreeTime = t;
    for (const tl of Object.values(window.__timelines || {})) tl.seek(t, false);
    window.dispatchEvent(new CustomEvent('hf-seek', { detail: { time: t } }));
  }, [mode, t, f]);
}

async function load(page, ji) {
  const j = jobs[ji];
  const t = Date.now();
  await page.setViewportSize({ width: j.width || 1080, height: j.height || 1920 });
  await page.goto(`http://127.0.0.1:${PORT}/j${ji}/${j.entry || 'index.html'}?render=1`, { waitUntil: 'load' });
  if (j.css) await page.addStyleTag({ content: j.css });
  await page.evaluate(async (mode) => {
    await document.fonts.ready;
    await Promise.all(Object.values((window.__hf && window.__hf.buildReady) || {}));
    if (mode === 'renderAt') {
      for (let i = 0; i < 600 && !(window.renderAt && window.ready); i++) await new Promise((r) => setTimeout(r, 50));
      await window.ready;
    }
    if (mode === 'frame') for (let i = 0; i < 600 && !window.renderFrame; i++) await new Promise((r) => setTimeout(r, 50));
  }, j.mode);
  j._stat.load.push(Date.now() - t);
}

// ffmpeg per potongan: input JPEG lewat pipa, x264 cepat (berkas antara; komposisi akhir meng-encode ulang).
function encoder(j, out, holdSec) {
  const thr = String(Math.max(1, Math.floor(os.cpus().length / (workers * 2))));
  const vf = [`scale=${j.width || 1080}:${j.height || 1920}:flags=bicubic`, 'format=yuv420p'];
  if (holdSec > 0) vf.push(`tpad=stop_mode=clone:stop_duration=${holdSec.toFixed(3)}`);
  const fps = j.fps || 30;
  return spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-vf', vf.join(','), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(j.crf ?? 16), '-threads', thr,
    '-r', String(fps), '-video_track_timescale', String(fps * 512), out], { stdio: ['pipe', 'inherit', 'inherit'] });
}

async function runTask(page, task) {
  const j = jobs[task.ji];
  const fps = j.fps || 30;
  const part = `${j.out}.p${task.k}.mp4`;
  j._parts[task.k] = part;
  const ff = encoder(j, part, task.last ? (j.hold || 0) : 0);
  const closed = new Promise((r) => ff.on('close', r));
  const t0ms = Date.now();
  try {
  for (let i = task.a; i < task.b; i++) {
    if (failed) break;   // worker lain gagal: berhenti cepat, jangan habiskan CPU
    const t = (j.t0 || 0) + i / fps, f = Math.round((j.t0 || 0) * fps) + i;
    let buf;
    if (j.capture === 'canvas') {
      // kanvas murni: seek + ambil JPEG langsung dari kanvas dalam SATU panggilan (tanpa komposit ulang halaman)
      const d = await page.evaluate(([mode, t, f, q]) => {
        if (mode === 'frame') window.renderFrame(f); else window.renderAt(t);
        return document.querySelector('canvas').toDataURL('image/jpeg', q);
      }, [j.mode, t, f, (j.jpeg || 90) / 100]);
      buf = Buffer.from(d.slice(d.indexOf(',') + 1), 'base64');
    } else {
      await seek(page, j.mode, t, f);
      buf = await page.screenshot({ type: 'jpeg', quality: j.jpeg || 90, clip: { x: 0, y: 0, width: j.width || 1080, height: j.height || 1920 } });
    }
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    j._done++;
    if (j._done % 15 === 0 || j._done === j.frames) console.log(`frame ${task.ji} ${j._done}/${j.frames} ${((Date.now() - t0ms) / (i - task.a + 1)).toFixed(0)}ms/frame`);
  }
  } catch (e) {
    ff.kill('SIGKILL');   // jangan tinggalkan ffmpeg menunggu input selamanya
    throw e;
  }
  j._stat.frameMs.push((Date.now() - t0ms) / Math.max(1, task.b - task.a));
  ff.stdin.end();
  if ((await closed) !== 0) throw new Error(`ffmpeg gagal (job ${task.ji} potongan ${task.k})`);
}

const T0 = Date.now();
const launchMs = [];
let failed = null;
async function launch(gl) {
  const browser = await chromium.launch({ executablePath: browserPath, args: [...baseArgs, ...GL_ARGS[gl]] });
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  page.setDefaultTimeout(180000);   // frame 3D berat di CPU bisa > 30 dtk saat semua core sibuk
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) console.log('[page]', m.text()); });
  return { browser, page };
}

async function worker(w) {
  let cur = -1, gl = null, browser = null, page = null;
  try {
    while (tasks.length && !failed) {
      // urutan pilihan: potongan job yang halamannya sudah termuat > job lain di jalur grafis yang sama > apa saja
      let idx = tasks.findIndex((x) => x.ji === cur);
      if (idx < 0) idx = tasks.findIndex((x) => glOf(jobs[x.ji]) === gl);
      if (idx < 0) idx = 0;
      const task = tasks.splice(idx, 1)[0];
      const need = glOf(jobs[task.ji]);
      if (need !== gl) {
        if (browser) await browser.close();
        const t = Date.now();
        ({ browser, page } = await launch(need));
        gl = need; cur = -1;
        launchMs.push(Date.now() - t);
        console.log(`siap w${w} ${gl} ${Date.now() - t}`);
      }
      if (task.ji !== cur) {
        const g = jobs[task.ji].globals || {};
        await page.addInitScript((s) => Object.assign(window, s), { NO_CAP: false, __NOAA: false, ...g, __RSCALE: jobs[task.ji].scale || 1 });
        await load(page, task.ji);
        cur = task.ji;
      }
      await runTask(page, task);
    }
  } catch (e) {
    failed = e;
  } finally {
    if (browser) await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 10000))]);
  }
}

try {
  await Promise.all(Array.from({ length: Math.min(workers, tasks.length) }, (_, w) => worker(w)));
  if (failed) throw failed;
  for (const [ji, j] of jobs.entries()) {
    const parts = j._parts.filter(Boolean);
    const list = `${j.out}.list.txt`;
    fs.writeFileSync(list, parts.map((p) => `file '${path.resolve(p).replace(/'/g, "'\\''")}'`).join('\n') + '\n');
    await new Promise((res, rej) => {
      const c = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', j.out], { stdio: 'inherit' });
      c.on('close', (code) => (code === 0 ? res() : rej(new Error('concat gagal'))));
    });
    for (const p of parts) fs.rmSync(p, { force: true });
    fs.rmSync(list, { force: true });
    const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
    console.log(`statistik ${ji} buka=${avg(launchMs).toFixed(0)} muat=${avg(j._stat.load).toFixed(0)} frame=${avg(j._stat.frameMs).toFixed(0)} potongan=${parts.length}`);
    console.log(`selesai ${ji} ${j.out} ${((Date.now() - T0) / 1000).toFixed(1)}`);
  }
} catch (e) {
  console.error('[gagal]', e.message);
  process.exitCode = 1;
} finally {
  server.close();
}
