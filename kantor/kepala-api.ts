/**
 * Plugin Vite: kotak perintah ke Kepala Divisi dari kantor web.
 * Perintah pengguna dijalankan sebagai `claude -p` (stream-json) di root repo dengan peran Kepala Divisi,
 * sesi dilanjutkan (--resume) supaya Kepala ingat percakapan sebelumnya.
 *
 * Keamanan: server dev hanya di 127.0.0.1 (lihat `reditor kantor dev`). Semua API butuh header X-Kantor-Token;
 * token disisipkan ke HTML (halaman situs lain tidak bisa membacanya, dan header khusus memicu preflight CORS yang ditolak).
 * Status disimpan di kantor/.kepala/ (di-.gitignore).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

type Ev = { kind: 'user' | 'text' | 'tool' | 'error' | 'result'; text: string; t: number };
type Tm = { who: 'kamu' | 'claude'; text: string; t: number };

/** Sembunyikan token/kunci yang mungkin pernah ditempel di chat. */
const redact = (x: string) => x.replace(/(github_pat_|ghp_|gho_|sk-ant-)[A-Za-z0-9_\-]{8,}/g, '$1•••');

/**
 * Chat terminal Claude Code (sesi interaktif terbaru) supaya panel web sinkron dengan chat di terminal.
 * Folder transkrip: KANTOR_SESI_DIR (default ~/.claude/projects/-, sesi yang dibuka dari "/"). Dibaca ulang hanya bila berubah.
 */
function terminalChat() {
  const dir = process.env.KANTOR_SESI_DIR ?? path.join(os.homedir(), '.claude/projects/-');
  let cache = { file: '', mtime: 0, items: [] as Tm[] };
  return (n = 60): Tm[] => {
    let file = '';
    let best = 0;
    try {
      for (const f of fs.readdirSync(dir)) {
        if (!f.endsWith('.jsonl')) continue;
        const m = fs.statSync(path.join(dir, f)).mtimeMs;
        if (m > best) { best = m; file = path.join(dir, f); }
      }
    } catch { return []; }
    if (!file) return [];
    if (file === cache.file && best === cache.mtime) return cache.items.slice(-n);
    const items: Tm[] = [];
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      if (!line.includes('"type":"user"') && !line.includes('"type":"assistant"')) continue;
      let m: any;
      try { m = JSON.parse(line); } catch { continue; }
      if (m.isSidechain || m.isMeta || (m.type !== 'user' && m.type !== 'assistant')) continue;
      const t = Date.parse(m.timestamp ?? '') || 0;
      const c = m.message?.content;
      const parts: string[] = typeof c === 'string' ? [c] : Array.isArray(c) ? c.filter((x: any) => x?.type === 'text').map((x: any) => String(x.text)) : [];
      const text = parts.filter((x) => x.trim() && !x.trimStart().startsWith('<')).join('\n').trim();
      if (!text) continue;
      items.push({ who: m.type === 'user' ? 'kamu' : 'claude', text: redact(text.length > 2500 ? `${text.slice(0, 2500)}…` : text), t });
    }
    cache = { file, mtime: best, items };
    return items.slice(-n);
  };
}


const MODES = ['auto', 'acceptEdits', 'plan'] as const;
const SYS = [
  'Kamu adalah KEPALA DIVISI Studio Cetakinds. Pengguna memberi perintah lewat kotak perintah di Kantor 3D (browser HP), bukan terminal.',
  'Ikuti CLAUDE.md dan .claude/skills/reditor-nethunter/references/tim-agen.md bagian "Kepala Divisi": terjemahkan kemauan pengguna jadi arahan',
  '(`reditor lapor kepala "<ringkasan>" --arahan ...`), bagi tugas ke agen (ide, niche, naskah, editor, vfx, sfx) sesuai urutan, cek tiap serah terima,',
  'dan pastikan tiap agen menjalankan `reditor lapor <agen> ...` supaya kantor ikut berubah. Aturan Keras skill tetap berlaku (berhenti setelah naskah, Gerbang Aset, Sumber Fakta).',
  'Pengguna TIDAK bisa menjawab prompt izin atau AskUserQuestion: bila butuh keputusan, tulis pertanyaan singkat dengan pilihan bernomor lalu berhenti,',
  'dan catat juga sebagai `--menunggu` di laporan kepala. Render panjang jalankan di latar (nohup … &) dan sebutkan file log-nya.',
  'Jawab ringkas dalam Bahasa Indonesia, seperti kepala divisi melapor ke atasannya.',
].join(' ');

function claudeBin() {
  const cands = [path.join(os.homedir(), '.local/bin/claude'), '/usr/local/bin/claude', '/usr/bin/claude'];
  return cands.find((p) => fs.existsSync(p)) ?? 'claude';
}

function summary(name: string, inp: Record<string, unknown> = {}) {
  for (const k of ['description', 'command', 'file_path', 'pattern', 'url', 'query', 'prompt']) {
    const v = inp[k];
    if (typeof v === 'string' && v.trim()) return `${name}: ${v.replace(/\s+/g, ' ').slice(0, 140)}`;
  }
  return name;
}

export function kepalaApi(): Plugin {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const root = path.resolve(here, '..');
  const dir = path.join(here, '.kepala');
  fs.mkdirSync(dir, { recursive: true });
  const tokenFile = path.join(dir, 'token');
  if (!fs.existsSync(tokenFile)) fs.writeFileSync(tokenFile, randomBytes(18).toString('base64url'), { mode: 0o600 });
  const token = fs.readFileSync(tokenFile, 'utf8').trim();
  const logFile = path.join(dir, 'log.jsonl');
  const sessFile = path.join(dir, 'session');
  const lapFile = path.join(here, 'src', 'laporan.json');
  const arsipFile = path.join(dir, 'arsip.jsonl');
  const bacaLap = () => JSON.parse(fs.readFileSync(lapFile, 'utf8')) as Record<string, Record<string, any>>;
  const tulisLap = (d: unknown) => {
    fs.writeFileSync(`${lapFile}.tmp`, `${JSON.stringify(d, null, 2)}\n`);
    fs.renameSync(`${lapFile}.tmp`, lapFile); // Vite memuat ulang kantor otomatis (HMR)
  };
  const arsip = (x: unknown) => fs.appendFileSync(arsipFile, `${JSON.stringify({ t: Date.now(), ...(x as object) })}\n`);
  let proc: ChildProcess | null = null;
  const terminal = terminalChat();

  const append = (e: Omit<Ev, 't'>) => fs.appendFileSync(logFile, `${JSON.stringify({ ...e, t: Date.now() })}\n`);
  const history = (n = 80): Ev[] => {
    if (!fs.existsSync(logFile)) return [];
    return fs.readFileSync(logFile, 'utf8').trim().split('\n').slice(-n).flatMap((l) => {
      try { return [JSON.parse(l) as Ev]; } catch { return []; }
    });
  };

  function run(pesan: string, mode: string) {
    const ctx = terminal(10).map((m) => `${m.who === 'kamu' ? 'Pengguna' : 'Claude'}: ${m.text.replace(/\s+/g, ' ').slice(0, 400)}`).join('\n');
    const sys = ctx ? `${SYS}\n\nKonteks: 10 pesan terakhir chat pengguna dengan Claude Code di terminal (supaya kamu nyambung):\n${ctx}` : SYS;
    const argv = ['-p', pesan, '--output-format', 'stream-json', '--verbose', '--permission-mode', mode, '--append-system-prompt', sys];
    const sid = fs.existsSync(sessFile) ? fs.readFileSync(sessFile, 'utf8').trim() : '';
    if (sid) argv.push('--resume', sid);
    append({ kind: 'user', text: pesan });
    const p = spawn(claudeBin(), argv, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
    proc = p;
    let buf = '';
    let err = '';
    let gotResult = false;
    p.stdout!.setEncoding('utf8');
    p.stdout!.on('data', (chunk: string) => {
      buf += chunk;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        let m: any;
        try { m = JSON.parse(line); } catch { continue; }
        if (m.session_id && (m.type === 'system' || m.type === 'result')) fs.writeFileSync(sessFile, m.session_id);
        if (m.type === 'assistant') {
          for (const c of m.message?.content ?? []) {
            if (c.type === 'text' && c.text?.trim()) append({ kind: 'text', text: c.text });
            else if (c.type === 'tool_use') append({ kind: 'tool', text: summary(c.name ?? '?', c.input) });
          }
        } else if (m.type === 'result') {
          gotResult = true;
          if (m.is_error || (m.subtype && m.subtype !== 'success')) append({ kind: 'error', text: String(m.result ?? m.subtype ?? 'gagal').slice(0, 600) });
          append({ kind: 'result', text: `selesai ${Math.round((m.duration_ms ?? 0) / 1000)} dtk` });
        }
      }
    });
    p.stderr!.on('data', (d) => { err += String(d); });
    p.on('close', (code) => {
      if (!gotResult) append({ kind: 'error', text: (err.trim() || `claude keluar dengan kode ${code}`).slice(-600) });
      proc = null;
    });
    p.on('error', (e) => { append({ kind: 'error', text: `gagal menjalankan claude: ${e.message}` }); proc = null; });
  }

  const json = (res: any, code: number, body: unknown) => {
    res.statusCode = code;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(body));
  };

  return {
    name: 'kepala-api',
    apply: 'serve',
    transformIndexHtml: (html) => html.replace('</head>', `<meta name="kantor-token" content="${token}"></head>`),
    configureServer(server) {
      server.middlewares.use('/api/kepala', (req, res) => {
        if (req.headers['x-kantor-token'] !== token) return json(res, 401, { error: 'token salah' });
        const url = new URL(req.url ?? '/', 'http://x');
        if (req.method === 'GET') return json(res, 200, { running: !!proc, events: history().map((e) => ({ ...e, text: redact(e.text) })), terminal: terminal(), modes: MODES });
        if (req.method === 'POST' && url.pathname === '/stop') {
          if (proc) proc.kill('SIGINT');
          return json(res, 200, { ok: true });
        }
        if (req.method === 'POST' && (url.pathname === '/selesai' || url.pathname === '/tutup-spk')) {
          let body = '';
          req.on('data', (d) => { body += d; });
          req.on('end', () => {
            try {
              const data = JSON.parse(body || '{}') as { agen?: string; jenis?: string; teks?: string };
              const lap = bacaLap();
              if (url.pathname === '/selesai') {
                const jenis = data.jenis === 'mendesak' ? 'mendesak' : 'menunggu';
                const r0 = lap[data.agen ?? ''];
                const list: string[] = r0?.[jenis] ?? [];
                if (!r0 || !list.includes(data.teks ?? '')) return json(res, 404, { error: 'butir tidak ditemukan' });
                r0[jenis] = list.filter((x) => x !== data.teks);
                tulisLap(lap);
                arsip({ aksi: 'selesai', agen: data.agen, jenis, teks: data.teks });
                append({ kind: 'result', text: `Selesai: [${data.agen}] ${data.teks}` });
              } else {
                const k = lap.kepala ?? {};
                arsip({ aksi: 'tutup-spk', ringkasan: k.ringkasan, arahan: k.arahan, menunggu: Object.fromEntries(Object.entries(lap).map(([a, v]) => [a, v.menunggu ?? []])) });
                for (const v of Object.values(lap)) { v.menunggu = []; v.mendesak = []; }
                lap.kepala = { ...k, ringkasan: 'SPK sebelumnya selesai & diarsipkan. Siap menerima perintah baru.', arahan: [] };
                tulisLap(lap);
                append({ kind: 'result', text: 'SPK ditutup: semua perintah & butir menunggu diarsipkan (kantor/.kepala/arsip.jsonl)' });
              }
              json(res, 200, { ok: true });
            } catch (e) {
              json(res, 500, { error: String((e as Error).message ?? e) });
            }
          });
          return;
        }
        if (req.method === 'POST' && url.pathname === '/baru') {
          if (proc) return json(res, 409, { error: 'Kepala Divisi masih mengerjakan perintah' });
          fs.rmSync(sessFile, { force: true });
          append({ kind: 'result', text: 'percakapan baru dimulai' });
          return json(res, 200, { ok: true });
        }
        if (req.method === 'POST') {
          let body = '';
          req.on('data', (d) => { body += d; if (body.length > 20000) req.destroy(); });
          req.on('end', () => {
            let data: { pesan?: string; mode?: string } = {};
            try { data = JSON.parse(body || '{}'); } catch { return json(res, 400, { error: 'JSON tidak valid' }); }
            const pesan = (data.pesan ?? '').trim();
            if (!pesan) return json(res, 400, { error: 'perintah kosong' });
            if (proc) return json(res, 409, { error: 'Kepala Divisi masih mengerjakan perintah sebelumnya' });
            const mode = (MODES as readonly string[]).includes(data.mode ?? '') ? data.mode! : 'auto';
            run(pesan, mode);
            json(res, 200, { ok: true });
          });
          return;
        }
        json(res, 405, { error: 'metode tidak didukung' });
      });
    },
  };
}
