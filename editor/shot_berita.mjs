#!/usr/bin/env node
// Screenshot potongan berita asli + stabilo kalimat fakta, lewat Chromium headless (Chrome DevTools Protocol).
//   node editor/shot_berita.mjs <url> <outdir> <spec.json>
// spec.json: [{ "name": "judul", "find": "kalimat persis di halaman", "mode": "block"|"headline", "pad": 24, "ctx": 70 }]
//   block: potongan = kalimat yang distabilo + ctx px konteks di atas/bawahnya
//   mode "headline": ambil judul (h1) + baris tanggal/penulis; "block": paragraf yang memuat `find`, kalimatnya distabilo.
// Hasil: <outdir>/<name>.png (lebar 1080 px; viewport ponsel SHOT_VW px, default 540, skala 1080/SHOT_VW). Tanpa unduhan aset, tanpa login.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [url, outdir, specPath] = process.argv.slice(2);
if (!url || !outdir || !specPath) { console.error('pakai: shot_berita.mjs <url> <outdir> <spec.json>'); process.exit(2); }
const spec = JSON.parse(readFileSync(specPath, 'utf8'));
mkdirSync(outdir, { recursive: true });
const PORT = 9300 + Math.floor(Math.random() * 500);
const BROWSER = process.env.REDITOR_BROWSER || '/usr/bin/chromium';
const chrome = spawn(BROWSER, ['--headless=new', `--remote-debugging-port=${PORT}`, '--no-sandbox', '--disable-gpu',
  '--hide-scrollbars', '--mute-audio', '--no-first-run', '--user-data-dir=' + join(tmpdir(), 'shot_berita_profile'), 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/json/list`); const l = await r.json(); const p = l.find((t) => t.type === 'page'); if (p) return p; } catch {}
    await sleep(250);
  }
  throw new Error('chromium tidak siap');
}

const t = await target();
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0; const pend = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id); } });
const cmd = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pend.set(i, (m) => (m.error ? rej(new Error(method + ': ' + m.error.message)) : res(m.result))); ws.send(JSON.stringify({ id: i, method, params })); });
const evalJs = async (fn, arg) => (await cmd('Runtime.evaluate', { expression: `(${fn})(${JSON.stringify(arg)})`, returnByValue: true, awaitPromise: true })).result.value;

await cmd('Page.enable');
const VW = Number(process.env.SHOT_VW || 540); // lebar viewport CSS; lebih sempit = huruf lebih besar di 1080 px
await cmd('Emulation.setDeviceMetricsOverride', { width: VW, height: 1100, deviceScaleFactor: 1080 / VW, mobile: true });
await cmd('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' });
await cmd('Page.navigate', { url });
await sleep(9000);

// bersihkan lapisan pengganggu (iklan melayang, banner cookie, gerbang konten) tanpa mengubah isi artikel
await evalJs(() => {
  for (const el of [...document.querySelectorAll('body *')]) {
    const cs = getComputedStyle(el);
    if ((cs.position === 'fixed' || cs.position === 'sticky') && !el.querySelector('h1')) el.remove();
  }
  document.querySelectorAll('iframe, [class*="ads"], [id*="ads"], [class*="banner"], [class*="popup"], [class*="modal"], [class*="overlay"]').forEach((e) => { if (!e.querySelector('h1, p')) e.remove(); });
  document.documentElement.style.overflow = 'auto'; document.body.style.overflow = 'auto';
  document.body.style.filter = 'none';
  document.querySelectorAll('*').forEach((e) => { const f = getComputedStyle(e).filter; if (f && f.includes('blur')) e.style.filter = 'none'; });
});

const meta = { url, title: await evalJs(() => document.title), shots: [] };
for (const s of spec) {
  const r = await evalJs((s) => {
    const norm = (x) => x.replace(/\s+/g, ' ').trim().toLowerCase();
    let el = null;
    // lepas stabilo dari potongan sebelumnya
    document.querySelectorAll('mark[data-shot]').forEach((m) => { m.replaceWith(...m.childNodes); });
    document.body.normalize();
    if (s.mode === 'headline') {
      el = document.querySelector('h1');
    } else {
      const want = norm(s.find);
      const cands = [...document.querySelectorAll('p, li, h2, h3, blockquote, div')].filter((e) => norm(e.innerText || '').includes(want));
      cands.sort((a, b) => (a.innerText.length - b.innerText.length));
      el = cands[0] || null;
      if (el) {
        // stabilo: bungkus kalimat yang dicari
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let full = ''; const nodes = [];
        while (walker.nextNode()) { nodes.push([walker.currentNode, full.length]); full += walker.currentNode.nodeValue; }
        const low = full.toLowerCase().replace(/\s/g, ' ');
        const key = s.find.toLowerCase().replace(/\s+/g, ' ');
        const at = low.indexOf(key);
        if (at >= 0) {
          const range = document.createRange();
          const pos = (off) => { for (let i = nodes.length - 1; i >= 0; i--) if (nodes[i][1] <= off) return [nodes[i][0], off - nodes[i][1]]; return [nodes[0][0], 0]; };
          const [sn, so] = pos(at); const [en, eo] = pos(at + key.length);
          range.setStart(sn, so); range.setEnd(en, Math.min(eo, en.nodeValue.length));
          const mark = document.createElement('mark');
          mark.setAttribute('data-shot', s.name);
          mark.style.cssText = 'background:#FFE45C;color:inherit;padding:0 2px;box-decoration-break:clone;-webkit-box-decoration-break:clone';
          try { range.surroundContents(mark); } catch { mark.appendChild(range.extractContents()); range.insertNode(mark); }
        }
      }
    }
    if (!el) return null;
    const mk = s.mode === 'headline' ? null : el.querySelector('mark[data-shot]');
    (mk || el).scrollIntoView({ block: 'center' });
    const b = (mk || el).getBoundingClientRect();
    const ctx = mk ? (s.ctx ?? 70) : 0;
    let top = b.top - ctx, bottom = b.bottom + ctx;
    if (s.mode === 'headline') {
      // ikutkan baris tanggal/penulis di bawah judul bila ada
      const dateEl = [...document.querySelectorAll('time, [class*="date"], [class*="time"], [class*="author"]')]
        .map((e) => e.getBoundingClientRect()).filter((r) => r.top > b.top && r.top < b.bottom + 260 && r.height > 0);
      for (const r of dateEl) bottom = Math.max(bottom, r.bottom);
    }
    return { x: 0, y: top + window.scrollY, w: document.documentElement.clientWidth, h: bottom - top, text: (el.innerText || '').slice(0, 400) };
  }, s);
  if (!r) { console.error(`GAGAL ${s.name}: teks tidak ditemukan -> ${s.find || 'h1'}`); meta.shots.push({ name: s.name, ok: false }); continue; }
  const pad = s.pad ?? 20;
  const clip = { x: 0, y: Math.max(0, r.y - pad), width: r.w, height: Math.min(1400, r.h + pad * 2), scale: 1 };
  const shot = await cmd('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: true });
  writeFileSync(`${outdir}/${s.name}.png`, Buffer.from(shot.data, 'base64'));
  meta.shots.push({ name: s.name, ok: true, text: r.text });
  console.log(`OK ${s.name}.png  (${Math.round(clip.height * 1080 / VW)} px)  ${r.text.slice(0, 90).replace(/\n/g, ' ')}`);
}
writeFileSync(`${outdir}/_meta_${spec[0].name}.json`, JSON.stringify(meta, null, 1));
ws.close(); chrome.kill('SIGKILL');
process.exit(0);
