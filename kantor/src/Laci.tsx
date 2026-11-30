import { useEffect, useRef, useState, type PointerEvent as RPE } from 'react';
import { LAPORAN } from './config';
import channelJson from './channel.json';

/** Statistik channel dari `reditor yt channel @handle` (kosong sampai kunci YouTube dipasang). */
type Channel = { nama?: string; diambil?: string; subscriber?: number; views?: number; video?: number; median_views_10?: number; terbaru?: { judul: string; views: number; tayang: string }[] };
const CH = channelJson as Channel;
const ribu = (v = 0) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)} jt` : v >= 1e3 ? `${Math.round(v / 1e3)} rb` : String(v));
import type { DeskState } from './office';

/**
 * Laci bawah kantor: SPK (Surat Perintah Kerja) + Chat dengan Kepala Divisi, bisa dinaikkan/diturunkan.
 * Chat menggabungkan chat terminal Claude Code (💻) dan perintah dari web (📱). API: kepala-api.ts (hanya `npm run dev`).
 */
type Ev = { kind: 'user' | 'text' | 'tool' | 'error' | 'result'; text: string; t: number };
type Tm = { who: 'kamu' | 'claude'; text: string; t: number };
export type Posisi = 'turun' | 'naik' | 'penuh';

const token = () => document.querySelector<HTMLMetaElement>('meta[name="kantor-token"]')?.content ?? '';
const api = (p = '', init?: RequestInit) =>
  fetch(`/api/kepala${p}`, { ...init, headers: { 'Content-Type': 'application/json', 'X-Kantor-Token': token(), ...(init?.headers ?? {}) } });

export function useKepala() {
  const [ada, setAda] = useState(false);
  const [running, setRunning] = useState(false);
  const [events, setEvents] = useState<Ev[]>([]);
  const [terminal, setTerminal] = useState<Tm[]>([]);
  useEffect(() => {
    if (!token()) return;
    let stop = false;
    const tick = async () => {
      try {
        const r = await api();
        if (!r.ok) throw new Error(String(r.status));
        const d = (await r.json()) as { running: boolean; events: Ev[]; terminal?: Tm[] };
        if (stop) return;
        setAda(true);
        setRunning(d.running);
        setEvents(d.events);
        setTerminal(d.terminal ?? []);
      } catch {
        if (!stop) setAda(false);
      }
    };
    tick();
    const id = window.setInterval(tick, 2500);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, []);
  return { ada, running, events, terminal };
}

const URUT: Posisi[] = ['turun', 'naik', 'penuh'];
const naik = (p: Posisi) => URUT[Math.min(2, URUT.indexOf(p) + 1)]!;
const turun = (p: Posisi) => URUT[Math.max(0, URUT.indexOf(p) - 1)]!;
const jam = (t: number) => (t ? new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '');

interface Props {
  posisi: Posisi;
  setPosisi: (p: Posisi) => void;
  desks: DeskState[];
  board: { items: { key: string; name: string; color: string; text: string }[]; metrics: { label: string; nilai: string; name: string }[] };
  kepala: ReturnType<typeof useKepala>;
  gaya?: { nama: string; pilihan: { id: string; nama: string }[]; ganti: (id: string) => void; id: string };
}

export function Laci({ posisi, setPosisi, desks, board, kepala, gaya }: Props) {
  const [tab, setTab] = useState<'spk' | 'chat'>('spk');
  const drag = useRef<number | null>(null);
  const onDown = (e: RPE) => {
    drag.current = e.clientY;
  };
  const onUp = (e: RPE) => {
    if (drag.current == null) return;
    const dy = e.clientY - drag.current;
    drag.current = null;
    if (dy < -30) setPosisi(naik(posisi));
    else if (dy > 30) setPosisi(turun(posisi));
    else setPosisi(posisi === 'turun' ? 'naik' : 'turun');
  };
  const nTunggu = board.items.length;
  return (
    <section className="ko-laci" data-pos={posisi} aria-label="SPK dan chat Kepala Divisi">
      <div className="ko-laci-head">
        <button type="button" className="ko-laci-grip" onPointerDown={onDown} onPointerUp={onUp} aria-label="Geser atau ketuk untuk menaikkan/menurunkan">
          <span />
        </button>
        <div className="ko-laci-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'spk'} onClick={() => { setTab('spk'); if (posisi === 'turun') setPosisi('naik'); }}>
            SPK{nTunggu > 0 && <i>{nTunggu}</i>}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'chat'} onClick={() => { setTab('chat'); if (posisi === 'turun') setPosisi('naik'); }}>
            Chat Kepala{kepala.running && <i className="ko-run">●</i>}
          </button>
        </div>
        <div className="ko-laci-ctl">
          <button type="button" onClick={() => setPosisi(turun(posisi))} disabled={posisi === 'turun'} aria-label="Turunkan">▼</button>
          <button type="button" onClick={() => setPosisi(naik(posisi))} disabled={posisi === 'penuh'} aria-label="Naikkan">▲</button>
        </div>
      </div>
      {posisi !== 'turun' && (
        <div className="ko-laci-body">
          {tab === 'spk' ? <Spk desks={desks} board={board} gaya={gaya} bisa={kepala.ada} /> : <Chat kepala={kepala} />}
        </div>
      )}
    </section>
  );
}

function Spk({ desks, board, gaya, bisa }: Pick<Props, 'desks' | 'board' | 'gaya'> & { bisa: boolean }) {
  const k = LAPORAN.kepala ?? {};
  const [galat, setGalat] = useState('');
  const [proses, setProses] = useState('');
  const kirim = async (p: string, body: unknown, id: string) => {
    setGalat('');
    setProses(id);
    const r = await api(p, { method: 'POST', body: JSON.stringify(body) }).catch(() => null);
    setProses('');
    if (!r?.ok) setGalat(((await r?.json().catch(() => ({}))) as { error?: string } | undefined)?.error ?? 'gagal');
  };
  const selesai = (agen: string, jenis: 'menunggu' | 'mendesak', teks: string) => kirim('/selesai', { agen, jenis, teks }, `${agen}|${jenis}|${teks}`);
  const tutup = () => {
    if (window.confirm('Tutup SPK ini? Semua perintah dan butir menunggu/mendesak dipindah ke arsip.')) kirim('/tutup-spk', {}, 'tutup');
  };
  const Ok = ({ agen, jenis, teks }: { agen: string; jenis: 'menunggu' | 'mendesak'; teks: string }) =>
    bisa ? (
      <button type="button" className="ko-ok" disabled={!!proses} onClick={() => selesai(agen, jenis, teks)} title="Tandai selesai">
        {proses === `${agen}|${jenis}|${teks}` ? '…' : '✓ Selesai'}
      </button>
    ) : null;
  const desak = desks.flatMap((d) => d.urgent.map((text) => ({ key: d.agen.key, name: d.agen.nama, color: d.agen.warna, text })));
  const now = new Date();
  const no = `SPK/CTK/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  return (
    <article className="ko-spk">
      <header>
        <h2>Surat Perintah Kerja</h2>
        <small>No. {no} · Dari: Kepala Divisi · Kepada: Tim Studio Cetakinds</small>
      </header>
      {k.ringkasan && <p className="ko-spk-sum">{k.ringkasan}</p>}
      {(k.arahan?.length ?? 0) > 0 && (
        <>
          <h3>Perintah</h3>
          <ol>{k.arahan!.map((x, i) => <li key={i}>{x}</li>)}</ol>
        </>
      )}
      {board.items.length > 0 && (
        <>
          <h3>Menunggu keputusanmu</h3>
          <ul className="ko-spk-tunggu">
            {board.items.map((it, i) => (
              <li key={i}><span><b style={{ color: it.color }}>{it.name}</b> {it.text}</span><Ok agen={it.key} jenis="menunggu" teks={it.text} /></li>
            ))}
          </ul>
        </>
      )}
      {desak.length > 0 && (
        <>
          <h3>Mendesak</h3>
          <ul className="ko-spk-tunggu ko-spk-desak">
            {desak.map((it, i) => (
              <li key={i}><span><b style={{ color: it.color }}>{it.name}</b> {it.text}</span><Ok agen={it.key} jenis="mendesak" teks={it.text} /></li>
            ))}
          </ul>
        </>
      )}
      {board.items.length === 0 && desak.length === 0 && <p className="ko-spk-kosong">✓ Semua pekerjaan selesai. Tidak ada yang menunggu keputusanmu.</p>}
      {galat && <p className="ko-chat-err">⚠ {galat}</p>}
      {CH.nama && (
        <>
          <h3>Channel · {CH.nama} <small>({CH.diambil})</small></h3>
          <dl className="ko-spk-angka">
            <div><dd>{ribu(CH.subscriber)}</dd><dt>Subscriber</dt></div>
            <div><dd>{ribu(CH.views)}</dd><dt>Total views</dt></div>
            <div><dd>{ribu(CH.median_views_10)}</dd><dt>Median 10 video</dt></div>
          </dl>
          <ul className="ko-spk-tim">
            {(CH.terbaru ?? []).slice(0, 5).map((v, i) => (
              <li key={i}><b>{ribu(v.views)}</b> <span>{v.judul}</span></li>
            ))}
          </ul>
        </>
      )}
      <h3>Status tim</h3>
      <ul className="ko-spk-tim">
        {desks.map((d) => (
          <li key={d.desk.key}>
            <span className="ko-dot" style={{ background: d.desk.color }} />
            <b>{d.agen.nama}</b> <span>{d.doing.label}</span>
          </li>
        ))}
      </ul>
      {board.metrics.length > 0 && (
        <dl className="ko-spk-angka">
          {board.metrics.slice(0, 8).map((m, i) => (
            <div key={i}><dd>{m.nilai}</dd><dt>{m.label}</dt></div>
          ))}
        </dl>
      )}
      {bisa && (k.arahan?.length || board.items.length || desak.length) ? (
        <button type="button" className="ko-spk-tutup" disabled={!!proses} onClick={tutup}>
          {proses === 'tutup' ? 'Menutup…' : '✓ Pekerjaan selesai · Tutup SPK'}
        </button>
      ) : null}
      {gaya && (
        <label className="ko-spk-gaya">
          Tampilan 3D{' '}
          <select value={gaya.id} onChange={(e) => gaya.ganti(e.target.value)}>
            {gaya.pilihan.map((x) => <option key={x.id} value={x.id}>{x.nama}</option>)}
          </select>
        </label>
      )}
    </article>
  );
}

function Chat({ kepala }: { kepala: ReturnType<typeof useKepala> }) {
  const [teks, setTeks] = useState('');
  const [mode, setMode] = useState('auto');
  const [galat, setGalat] = useState('');
  const logRef = useRef<HTMLDivElement>(null);
  type Row = { src: 'term' | 'web'; kind: string; text: string; t: number };
  const rows: Row[] = [
    ...kepala.terminal.map((m) => ({ src: 'term' as const, kind: m.who === 'kamu' ? 'user' : 'text', text: m.text, t: m.t })),
    ...kepala.events.map((e) => ({ src: 'web' as const, kind: e.kind, text: e.text, t: e.t })),
  ].sort((a, b) => a.t - b.t);
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [rows.length]);

  const kirim = async () => {
    const pesan = teks.trim();
    if (!pesan) return;
    setGalat('');
    const r = await api('', { method: 'POST', body: JSON.stringify({ pesan, mode }) });
    if (r.ok) setTeks('');
    else setGalat(((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'gagal mengirim');
  };
  const aksi = async (p: string) => {
    const r = await api(p, { method: 'POST' });
    if (!r.ok) setGalat(((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'gagal');
  };

  if (!kepala.ada) return <p className="ko-chat-off">Chat hanya tersedia saat kantor dijalankan dengan <code>reditor kantor dev</code>.</p>;
  return (
    <div className="ko-chat">
      <div className="ko-chat-log" ref={logRef}>
        {rows.length === 0 && <p className="ko-chat-off">Belum ada percakapan.</p>}
        {rows.map((r, i) => (
          <div key={i} className={`ko-msg ko-msg-${r.kind}`} data-src={r.src}>
            {(r.kind === 'user' || r.kind === 'text') && (
              <small>{r.src === 'term' ? '💻 Terminal' : '📱 Web'} · {r.kind === 'user' ? 'Kamu' : r.src === 'term' ? 'Claude' : 'Kepala Divisi'} · {jam(r.t)}</small>
            )}
            <p>{r.kind === 'tool' ? `⚙ ${r.text}` : r.kind === 'error' ? `⚠ ${r.text}` : r.kind === 'result' ? `✓ ${r.text}` : r.text}</p>
          </div>
        ))}
        {kepala.running && <div className="ko-msg ko-msg-tool"><p>⏳ Kepala Divisi sedang bekerja…</p></div>}
      </div>
      {galat && <p className="ko-chat-err">⚠ {galat}</p>}
      <div className="ko-chat-input">
        <textarea value={teks} onChange={(e) => setTeks(e.target.value)} placeholder="Perintah untuk Kepala Divisi…" rows={2}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) kirim(); }} />
        <div className="ko-chat-row">
          <select value={mode} onChange={(e) => setMode(e.target.value)} title="Mode izin Claude Code">
            <option value="auto">otomatis</option>
            <option value="acceptEdits">boleh edit file</option>
            <option value="plan">rencana saja</option>
          </select>
          {kepala.running
            ? <button type="button" onClick={() => aksi('/stop')}>Hentikan</button>
            : <button type="button" onClick={() => aksi('/baru')} title="Mulai percakapan web baru">Baru</button>}
          <button type="button" className="ko-chat-send" disabled={kepala.running || !teks.trim()} onClick={kirim}>Kirim</button>
        </div>
      </div>
    </div>
  );
}
