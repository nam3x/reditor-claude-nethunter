#!/usr/bin/env node
// render.mjs - kompositor ringan Studio Cetakinds (pengganti EffectCraft untuk Kali NetHunter / CPU saja).
//
//   node render.mjs <komposisi.json> [--mode cpu|angle] [--keluar out.mp4] [--pekerja N] [--frame A-B]
//                    [--alpha] [--di-atas footage.mp4] [--jpeg 90] [--skala 0.5]
//   node render.mjs bench <komposisi.json> [--frame 0-59]     ukur ms/frame mode cpu vs angle
//
//   --mode cpu    WebGL lewat SwiftShader bawaan Chromium (--enable-unsafe-swiftshader). Bawaan.
//   --mode angle  WebGL lewat ANGLE-SwiftShader (--use-angle=swiftshader). Kadang lebih cepat untuk efek berat.
//   --alpha       latar transparan -> keluaran .mkv FFV1 RGBA (untuk ditumpuk di footage)
//   --skala 0.5   pratinjau (dailies): 540x960 dari kanvas 1080x1920, kira-kira 3-4x lebih cepat
//   --di-atas F   langsung tumpuk hasil (alpha) di atas footage F -> MP4 H.264 (audio footage ikut bila ada)
//
// Tanpa GPU: Poco X6 Pro (Mali) tidak bisa dipakai Chromium di chroot NetHunter, jadi kedua mode memakai CPU.
// Browser: $REDITOR_BROWSER, lalu /usr/bin/chromium, /usr/bin/chromium-browser, /usr/bin/google-chrome.
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const NM = path.join(HERE, 'node_modules');
const LIB = {
  'pixi.min.js': path.join(NM, 'pixi.js/dist/pixi.min.js'),
  'pixi-filters.js': path.join(NM, 'pixi-filters/dist/pixi-filters.js'),
  'gsap.min.js': path.join(NM, 'gsap/dist/gsap.min.js'),
  'lottie_canvas.min.js': path.join(NM, 'lottie-web/build/player/lottie_canvas.min.js'),
};
const MODE_ARGS = {
  cpu: ['--enable-unsafe-swiftshader'],
  angle: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
};
const COMMON = ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--mute-audio', '--disable-background-timer-throttling'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };

function opsi(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      if (['alpha'].includes(k)) o[k] = true; else o[k] = argv[++i];
    } else o._.push(a);
  }
  return o;
}
const mati = (m) => { console.error(`[kompositor] ${m}`); process.exit(2); };

function browserPath() {
  const c = [process.env.REDITOR_BROWSER, '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].filter(Boolean);
  return c.find((p) => fs.existsSync(p)) || mati('Chromium tidak ditemukan: apt install chromium, atau export REDITOR_BROWSER=/path/chromium');
}

function server(asetDir) {
  const s = http.createServer((req, res) => {
    const u = decodeURIComponent(req.url.split('?')[0]);
    let f = null;
    if (u === '/runtime.html' || u === '/runtime.js') f = path.join(HERE, u.slice(1));
    else if (u.startsWith('/lib/')) f = LIB[u.slice(5)];
    else if (u.startsWith('/aset/')) {
      const p = path.resolve(asetDir, u.slice(6));
      if (p === asetDir || p.startsWith(asetDir + path.sep)) f = p;
    }
    if (!f) { res.writeHead(404); res.end(); return; }
    fs.readFile(f, (e, d) => {
      if (e) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(d);
    });
  }).listen(0, '127.0.0.1');
  return new Promise((r) => s.once('listening', () => r(s)));
}

async function bukaHalaman(browser, port, K) {
  const page = await browser.newPage({ viewport: { width: K.lebar, height: K.tinggi } });
  page.on('pageerror', (e) => console.error('[halaman]', e.message));
  await page.addInitScript(([k]) => { window.__KOMPOSISI = k; window.__ASET = '/aset/'; }, [K]);
  await page.goto(`http://127.0.0.1:${port}/runtime.html`);
  const info = await page.evaluate(() => window.siapkan());
  return { page, info };
}

function ffmpegTulis(out, K, alpha, jpeg) {
  const inp = ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(K.fps), '-c:v', alpha ? 'png' : 'mjpeg', '-i', '-'];
  const enc = alpha ? ['-c:v', 'ffv1', '-level', '3', '-pix_fmt', 'bgra'] : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'];
  const p = spawn('ffmpeg', [...inp, ...enc, out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((r, j) => p.on('close', (c) => (c === 0 ? r() : j(new Error(`ffmpeg exit ${c}`)))));
  return { p, done };
}

async function renderRentang(browser, port, K, a, b, out, o, lapor) {
  const { page, info } = await bukaHalaman(browser, port, K);
  const alpha = !!o.alpha;
  const q = Number(o.jpeg || 92) / 100;
  const { p, done } = ffmpegTulis(out, K, alpha, q);
  const t0 = Date.now();
  for (let f = a; f <= b; f++) {
    const b64 = await page.evaluate(([t, al, qq]) => {
      window.renderAt(t);
      const c = document.querySelector('canvas');
      return c.toDataURL(al ? 'image/png' : 'image/jpeg', qq).split(',')[1];
    }, [f / K.fps, alpha, q]);
    if (!p.stdin.write(Buffer.from(b64, 'base64'))) await new Promise((r) => p.stdin.once('drain', r));
    lapor(f);
  }
  p.stdin.end();
  await done;
  await page.close();
  return { ms: (Date.now() - t0) / (b - a + 1), info };
}

async function render(file, o) {
  const K = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(K.lapisan)) { console.log(`lewati ${path.basename(file)}: bukan komposisi (tidak ada "lapisan"), mis. aset Lottie`); return; }
  const asetDir = path.resolve(path.dirname(file));
  if (o.alpha) K.latar = 'transparan';
  if (o.skala) K.skala = Number(o.skala);
  const W = Math.round(K.lebar * (K.skala || 1)), H = Math.round(K.tinggi * (K.skala || 1));
  const total = Math.round(K.durasi * K.fps);
  let [a, b] = (o.frame || `0-${total - 1}`).split('-').map(Number);
  b = Math.min(b, total - 1);
  const mode = o.mode || process.env.KOMPOSITOR_MODE || 'cpu';
  if (!MODE_ARGS[mode]) mati('mode hanya cpu atau angle');
  const ramGB = os.freemem() / 1e9;
  const pekerja = Math.max(1, Math.min(Number(o.pekerja || 0) || Math.min(4, Math.floor(os.cpus().length / 2), Math.floor((ramGB - 0.8) / 0.6)), b - a + 1));
  const keluar = path.resolve(o.keluar || file.replace(/\.json$/, '') + (o.alpha && !o['di-atas'] ? '.mkv' : '.mp4'));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kompositor-'));
  const srv = await server(asetDir);
  const port = srv.address().port;
  const browser = await chromium.launch({ executablePath: browserPath(), args: [...COMMON, ...MODE_ARGS[mode]] });
  const n = b - a + 1, per = Math.ceil(n / pekerja);
  let selesai = 0; const t0 = Date.now();
  const lapor = () => { selesai++; if (selesai % Math.max(1, Math.floor(n / 10)) === 0 || selesai === n) {
    const el = (Date.now() - t0) / 1000; console.log(`frame ${selesai}/${n} · ${(el / selesai * 1000).toFixed(0)} ms/frame · sisa ${(el / selesai * (n - selesai)).toFixed(0)} dtk`); } };
  console.log(`kompositor: ${W}x${H} ${K.fps}fps, frame ${a}-${b}, mode ${mode}, ${pekerja} pekerja`);
  const ext = o.alpha ? '.mkv' : '.mp4';
  const jobs = [];
  for (let i = 0; i < pekerja; i++) {
    const s = a + i * per, e = Math.min(b, s + per - 1);
    if (s > e) break;
    jobs.push(renderRentang(browser, port, K, s, e, path.join(tmp, `p${i}${ext}`), o, lapor).then((r) => ({ ...r, f: path.join(tmp, `p${i}${ext}`) })));
  }
  const hasil = await Promise.all(jobs);
  await browser.close(); srv.close();
  console.log(`GL: ${hasil[0].info.gl}`);
  const daftar = path.join(tmp, 'daftar.txt');
  fs.writeFileSync(daftar, hasil.map((h) => `file '${h.f}'`).join('\n'));
  const gabung = o['di-atas'] ? path.join(tmp, 'gabung.mkv') : keluar;
  let r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', daftar, '-c', 'copy',
    ...(gabung.endsWith('.mp4') ? ['-movflags', '+faststart'] : []), gabung], { stdio: 'inherit' });
  if (r.status !== 0) mati('gagal menggabung potongan');
  if (o['di-atas']) {
    r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', path.resolve(o['di-atas']), '-i', gabung,
      '-filter_complex', `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1[bg];[bg][1:v]overlay=0:0:shortest=1:format=auto,format=yuv420p[v]`,
      '-map', '[v]', '-map', '0:a?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'aac', '-b:a', '192k',
      '-shortest', '-movflags', '+faststart', keluar], { stdio: 'inherit' });
    if (r.status !== 0) mati('gagal menumpuk di atas footage');
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  const dtk = (Date.now() - t0) / 1000;
  console.log(`selesai: ${keluar} · ${n} frame dalam ${dtk.toFixed(1)} dtk (${(dtk * 1000 / n).toFixed(0)} ms/frame efektif)`);
  return { dtk, n };
}

async function bench(file, o) {
  const K = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (o.skala) K.skala = Number(o.skala);
  const srv = await server(path.resolve(path.dirname(file)));
  const [a, b] = (o.frame || '0-59').split('-').map(Number);
  for (const mode of ['cpu', 'angle']) {
    const browser = await chromium.launch({ executablePath: browserPath(), args: [...COMMON, ...MODE_ARGS[mode]] });
    const out = path.join(os.tmpdir(), `bench-${mode}.mp4`);
    const r = await renderRentang(browser, srv.address().port, K, a, Math.min(b, Math.round(K.durasi * K.fps) - 1), out, o, () => {});
    await browser.close(); fs.rmSync(out, { force: true });
    console.log(`mode ${mode.padEnd(5)} ${r.ms.toFixed(0).padStart(5)} ms/frame · GL: ${r.info.gl}`);
  }
  srv.close();
}

const o = opsi(process.argv.slice(2));
if (o._[0] === 'bench') await bench(o._[1] || mati('pakai: node render.mjs bench <komposisi.json>'), o);
else if (o._[0]) await render(o._[0], o);
else mati('pakai: node render.mjs <komposisi.json> [--mode cpu|angle] [--keluar out.mp4] [--alpha] [--di-atas footage.mp4]');
