// cek_teks.mjs — QC keterbacaan tulisan di adegan kartun-3d TANPA merender (dipanggil gaya.py cek-teks / bangun).
//
//   node editor/gaya/cek_teks.mjs <folder-mesin> <t0> <durasi> [langkah=0.5]
//
// Membuka index.html mesin (folder kerja yang disiapkan prepare_engine), lalu tiap `langkah` detik memanggil
// window.cekTeks(t) (main.js): proyeksi tiap tulisan bertanda (indonesia.js) ke layar 1080x1920 + raycast penutup.
// stdout: satu JSON { sampel: [{ t, shot, teks: [...] }, ...] }. Penilaian (lulus/masalah) di gaya.py nilai_teks().
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const [root, t0s, durs, steps] = process.argv.slice(2);
if (!root) { console.error('pakai: node cek_teks.mjs <folder-mesin> <t0> <durasi> [langkah]'); process.exit(2); }
const ROOT = path.resolve(root), t0 = Number(t0s || 0), dur = Number(durs || 0), langkah = Number(steps || 0.5);
const browserPath = process.env.REDITOR_BROWSER || ['/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].find((p) => fs.existsSync(p));
if (!browserPath) { console.error('Chromium tidak ditemukan: export REDITOR_BROWSER=/usr/bin/chromium'); process.exit(2); }

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  const p = path.resolve(ROOT, '.' + decodeURIComponent(req.url.split('?')[0]));
  if (p !== ROOT && !p.startsWith(ROOT + path.sep)) { res.writeHead(403); res.end(); return; }
  fs.readFile(p, (e, d) => {
    if (e) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); res.end(d);
  });
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));

const browser = await chromium.launch({ executablePath: browserPath, args: ['--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(180000);
  const err = [];
  page.on('pageerror', (e) => err.push(e.message));
  await page.addInitScript(() => { window.NO_CAP = true; });
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html?render=1`, { waitUntil: 'load' });
  const ada = await page.evaluate(async () => {
    for (let i = 0; i < 600 && !(window.renderAt && window.ready); i++) await new Promise((r) => setTimeout(r, 50));
    await window.ready;
    return typeof window.cekTeks === 'function';
  });
  if (!ada) { console.log(JSON.stringify({ sampel: [], catatan: 'mesin lama tanpa cekTeks' })); process.exitCode = 0; }
  else {
    const D = dur > 0 ? dur : await page.evaluate(() => window.DURATION) - t0;   // tanpa durasi: sampai akhir adegan
    const ts = [];
    for (let t = t0; t < t0 + D - 1e-6; t += langkah) ts.push(Math.round(t * 1000) / 1000);
    const sampel = await page.evaluate((ts) => ts.map((t) => window.cekTeks(t)), ts);
    console.log(JSON.stringify({ sampel, error: err }));
  }
} finally {
  await browser.close();
  server.close();
}
