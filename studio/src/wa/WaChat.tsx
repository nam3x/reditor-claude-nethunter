// UI chat penuh layar 9:16 (tiruan aplikasi chat generik, tanpa logo/merek asli) + takarir satu kata.
// Proyek 02 "centang WA". Data kata: src/wa/wa02.json (editor/align_naskah.py). Audio di-mux terpisah.
import React from 'react';
import { AbsoluteFill, Easing, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import data from './wa02.json';

const D = data as { fps: number; total: number; words: { w: string; s: number; e: number }[] };
export const WA_TOTAL = D.total;

const FONT = 'Inter, sans-serif';
const HEAD = '#1F5F55';
const WALL = '#EAE3D9';
const MINE = '#D8F5C4';
const GREY = '#8A9299';
const BLUE = '#34B7F1';
const RED = '#E5383B';
const YEL = '#FFD23F';
const GREEN = '#2FBF71';
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const eOut = Easing.out(Easing.cubic);
const sec = (s: number) => Math.round(s * 30);

const useSp = (from: number, damping = 14) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - from, fps, config: { damping, stiffness: 180 } });
};

// ------------------------------------------------------------- takarir satu kata
const Caption: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const W = D.words;
  let idx = -1;
  for (let i = 0; i < W.length; i++) {
    const end = i + 1 < W.length ? Math.min(W[i + 1].s, W[i].e + 10) : W[i].e + 8;
    if (f >= W[i].s && f < end) idx = i;
  }
  if (idx < 0) return null;
  const w = W[idx];
  const text = w.w.replace(/[.,:?!"]+$/g, '').replace(/^"/, '');
  const sp = spring({ frame: f - w.s, fps, config: { damping: 13, stiffness: 260 } });
  return (
    <div style={{
      position: 'absolute', top: 1400, left: 0, width: 1080, textAlign: 'center', fontFamily: FONT, fontWeight: 800,
      fontSize: text.length > 10 ? 96 : 116, color: '#fff', WebkitTextStroke: '16px #000', paintOrder: 'stroke fill',
      transform: `scale(${interpolate(sp, [0, 1], [0.72, 1])})`, textShadow: '0 6px 18px rgba(0,0,0,0.5)',
    }}>{text}</div>
  );
};

// ------------------------------------------------------------- komponen UI
const Ticks: React.FC<{ n: 1 | 2; color: string; size?: number }> = ({ n, color, size = 34 }) => (
  <svg width={size * 1.5} height={size} viewBox="0 0 36 24" style={{ verticalAlign: 'middle' }}>
    <path d="M2 13 L8 19 L20 5" stroke={color} strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    {n === 2 && <path d="M13 17 L15 19 L27 5" stroke={color} strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
  </svg>
);

const StatusBar: React.FC<{ dark?: boolean }> = ({ dark = true }) => (
  <div style={{ height: 70, background: dark ? HEAD : '#f6f6f6', color: dark ? '#fff' : '#111', display: 'flex',
    alignItems: 'center', justifyContent: 'space-between', padding: '0 40px', fontFamily: FONT, fontWeight: 600, fontSize: 30 }}>
    <span>18.30</span><span>▮▮▮ 87%</span>
  </div>
);

const ChatHeader: React.FC<{ name: string; sub?: string; color?: string }> = ({ name, sub, color = '#9b59b6' }) => (
  <div style={{ height: 150, background: HEAD, display: 'flex', alignItems: 'center', gap: 26, padding: '0 34px', fontFamily: FONT, color: '#fff' }}>
    <span style={{ fontSize: 54, fontWeight: 500 }}>‹</span>
    <div style={{ width: 96, height: 96, borderRadius: 999, background: color, display: 'flex', alignItems: 'center',
      justifyContent: 'center', fontSize: 48, fontWeight: 800 }}>{name[0]}</div>
    <div>
      <div style={{ fontSize: 46, fontWeight: 700 }}>{name}</div>
      {sub && <div style={{ fontSize: 32, opacity: 0.9, marginTop: 4 }}>{sub}</div>}
    </div>
  </div>
);

const Bubble: React.FC<{ text: string; mine?: boolean; ticks?: { n: 1 | 2; color: string } | null; time?: string; p?: number; sender?: string; scale?: number }> = ({ text, mine = true, ticks, time = '18.29', p = 1, sender, scale = 1 }) => (
  <div style={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', padding: '10px 34px',
    opacity: p, transform: `translateY(${(1 - p) * 40}px) scale(${scale})`, transformOrigin: mine ? 'right center' : 'left center' }}>
    <div style={{ maxWidth: 760, background: mine ? MINE : '#fff', borderRadius: 26, padding: '20px 26px 14px',
      fontFamily: FONT, color: '#111', boxShadow: '0 2px 4px rgba(0,0,0,0.12)' }}>
      {sender && <div style={{ color: '#d35400', fontWeight: 700, fontSize: 32, marginBottom: 4 }}>{sender}</div>}
      <div style={{ fontSize: 54, lineHeight: 1.25 }}>{text}</div>
      <div style={{ textAlign: 'right', fontSize: 32, color: '#667', marginTop: 6 }}>
        {time} {ticks && <Ticks n={ticks.n} color={ticks.color} size={38} />}
      </div>
    </div>
  </div>
);

const Phone: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const f = useCurrentFrame();
  const dx = 4 * Math.sin(f / 27), dy = 3 * Math.cos(f / 31);
  return (
    <AbsoluteFill style={{ background: WALL, transform: `translate(${dx}px,${dy}px)` }}>
      <StatusBar />
      {children}
    </AbsoluteFill>
  );
};

const InputBar: React.FC = () => (
  <div style={{ position: 'absolute', bottom: 40, left: 26, right: 26, height: 110, background: '#fff', borderRadius: 999,
    display: 'flex', alignItems: 'center', padding: '0 40px', fontFamily: FONT, fontSize: 38, color: '#999' }}>Ketik pesan</div>
);

const Banner: React.FC<{ text: string; p: number; color?: string; fg?: string; top?: number; size?: number }> = ({ text, p, color = RED, fg = '#fff', top = 300, size = 64 }) => (
  <div style={{ position: 'absolute', top, left: 540, transform: `translate(-50%,0) scale(${interpolate(p, [0, 1], [0.6, 1])}) rotate(-2deg)`,
    opacity: Math.min(1, p * 1.5), background: color, color: fg, fontFamily: FONT, fontWeight: 800, fontSize: size,
    padding: '18px 36px', borderRadius: 18, whiteSpace: 'nowrap', boxShadow: '0 10px 0 rgba(0,0,0,0.85)' }}>{text}</div>
);

const Tap: React.FC<{ x: number; y: number; at: number }> = ({ x, y, at }) => {
  const f = useCurrentFrame();
  const appear = interpolate(f, [at - 14, at - 4], [0, 1], clamp);
  const ring = interpolate(f, [at, at + 12], [0, 1], clamp);
  if (f > at + 16 || appear <= 0) return null;
  return (
    <>
      <div style={{ position: 'absolute', left: x - 45, top: y - 45 + (1 - appear) * 120, width: 90, height: 90, borderRadius: 999,
        background: 'rgba(255,255,255,0.85)', border: '6px solid #111', opacity: appear }} />
      {ring > 0 && <div style={{ position: 'absolute', left: x - 45 - ring * 50, top: y - 45 - ring * 50, width: 90 + ring * 100,
        height: 90 + ring * 100, borderRadius: 999, border: `6px solid ${YEL}`, opacity: 1 - ring }} />}
    </>
  );
};

const Dim: React.FC<{ p: number }> = ({ p }) => <AbsoluteFill style={{ background: `rgba(0,0,0,${0.5 * p})` }} />;

const Chip: React.FC<{ text: string; from: number; dur: number }> = ({ text, from, dur }) => {
  const f = useCurrentFrame();
  const op = interpolate(f, [from, from + 8, from + dur - 8, from + dur], [0, 1, 1, 0], clamp);
  if (op <= 0) return null;
  return (
    <div style={{ position: 'absolute', top: 1600, left: 540, transform: 'translateX(-50%)', opacity: op,
      background: 'rgba(10,10,12,0.75)', color: '#fff', fontFamily: 'Poppins, Inter, sans-serif', fontWeight: 700, fontSize: 30,
      padding: '10px 24px', borderRadius: 999, whiteSpace: 'nowrap' }}>{text}</div>
  );
};

// ------------------------------------------------------------- adegan (frame lokal)
const SceneOpen: React.FC<{ stamp?: number }> = ({ stamp }) => {
  const f = useCurrentFrame();
  const pulse = 1 + 0.08 * Math.sin(f / 4);
  const st = useSp(stamp ?? 99999, 10);
  const online = 0.6 + 0.4 * Math.sin(f / 6);
  return (
    <Phone>
      <ChatHeader name="Dia" sub="online" />
      <div style={{ position: 'absolute', top: 178, left: 312, width: 16, height: 16, borderRadius: 99, background: '#7CFC9A', opacity: online }} />
      <div style={{ paddingTop: 260 }}>
        <Bubble text="Udah dibaca belum?" ticks={null} time="18.28" />
        <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '0 60px' }}>
          <div style={{ transform: `scale(${pulse})`, background: '#fff', borderRadius: 20, padding: '8px 16px' }}><Ticks n={2} color={GREY} size={54} /></div>
        </div>
      </div>
      <InputBar />
      {stamp !== undefined && f >= stamp - 2 && (<><Dim p={st} /><Banner text="BELUM TENTU!" p={st} color={YEL} fg="#111" top={760} size={96} /></>)}
    </Phone>
  );
};

const SceneTicks: React.FC<{ t2: number; t3: number }> = ({ t2, t3 }) => {
  const f = useCurrentFrame();
  const st = f < t2 ? 0 : f < t3 ? 1 : 2;
  const labels = ['TERKIRIM', 'SAMPAI KE HP-NYA', 'SUDAH DIBUKA'];
  const cols = ['#555', '#555', '#1683b8'];
  const p = useSp(st === 0 ? 0 : st === 1 ? t2 : t3, 11);
  const z = interpolate(f, [0, 20], [1, 1.4], { ...clamp, easing: eOut });
  return (
    <Phone>
      <ChatHeader name="Dia" sub="online" />
      <AbsoluteFill style={{ transform: `scale(${z})`, transformOrigin: '1046px 400px' }}>
        <div style={{ paddingTop: 300 }}>
          <Bubble text="Udah dibaca belum?" ticks={{ n: st === 0 ? 1 : 2, color: st === 2 ? BLUE : GREY }} />
        </div>
      </AbsoluteFill>
      <div style={{ position: 'absolute', top: 870, left: 540, transform: `translateX(-50%) scale(${interpolate(p, [0, 1], [0.7, 1])})`,
        display: 'flex', alignItems: 'center', gap: 24, background: '#fff', borderRadius: 26, padding: '22px 36px',
        boxShadow: '0 10px 30px rgba(0,0,0,0.2)', fontFamily: FONT, fontWeight: 800, fontSize: 58, color: cols[st], whiteSpace: 'nowrap' }}>
        <Ticks n={st === 0 ? 1 : 2} color={st === 2 ? BLUE : GREY} size={64} /> {labels[st]}
      </div>
    </Phone>
  );
};

const Toggle: React.FC<{ on: boolean; p?: number; w?: number }> = ({ on, p = on ? 1 : 0, w = 130 }) => (
  <div style={{ width: w, height: w * 0.55, borderRadius: 999, background: p > 0.5 ? '#25A366' : '#b7bcc2', position: 'relative' }}>
    <div style={{ position: 'absolute', top: w * 0.06, left: w * 0.06 + p * w * 0.45, width: w * 0.43, height: w * 0.43,
      borderRadius: 999, background: '#fff', boxShadow: '0 2px 6px rgba(0,0,0,0.3)' }} />
  </div>
);

const SceneSwitch: React.FC<{ off: number }> = ({ off }) => {
  const f = useCurrentFrame();
  const p = interpolate(f, [off, off + 8], [1, 0], clamp);
  const a = useSp(0, 12);
  return (
    <AbsoluteFill style={{ background: '#0f1a18', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ transform: `scale(${a})`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 60 }}>
        <div style={{ opacity: 0.25 + 0.75 * p }}><Ticks n={2} color={p > 0.5 ? BLUE : GREY} size={260} /></div>
        <Toggle on p={p} w={300} />
      </div>
    </AbsoluteFill>
  );
};

const Row: React.FC<{ label: string; sub?: string; right?: React.ReactNode; hi?: number }> = ({ label, sub, right, hi = 0 }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '34px 50px',
    borderBottom: '1px solid #e4e4e4', background: `rgba(255,210,63,${0.35 * hi})`, fontFamily: FONT }}>
    <div>
      <div style={{ fontSize: 44, color: '#111' }}>{label}</div>
      {sub && <div style={{ fontSize: 30, color: '#777', marginTop: 6 }}>{sub}</div>}
    </div>
    {right}
  </div>
);

const SettingsHeader: React.FC<{ title: string }> = ({ title }) => (
  <div style={{ height: 150, background: HEAD, display: 'flex', alignItems: 'center', gap: 26, padding: '0 40px', color: '#fff', fontFamily: FONT }}>
    <span style={{ fontSize: 54 }}>‹</span><span style={{ fontSize: 50, fontWeight: 700 }}>{title}</span>
  </div>
);

// Pengaturan -> Privasi -> Laporan dibaca (nama menu resmi bahasa Indonesia)
const SceneSettings: React.FC<{ tapPriv: number; hiLap: number; off?: number; dur: number }> = ({ tapPriv, hiLap, off, dur }) => {
  const f = useCurrentFrame();
  const slide = interpolate(f, [tapPriv + 4, tapPriv + 14], [0, 1], { ...clamp, easing: eOut });
  const hi = f >= hiLap ? 0.6 + 0.4 * Math.sin((f - hiLap) / 4) : 0;
  const tp = off !== undefined ? interpolate(f, [off, off + 8], [1, 0], clamp) : 1;
  return (
    <AbsoluteFill style={{ background: '#fff', overflow: 'hidden' }}>
      <StatusBar />
      <AbsoluteFill style={{ top: 70, transform: `translateX(${-slide * 1080}px)` }}>
        <SettingsHeader title="Pengaturan" />
        {['Akun', 'Privasi', 'Chat', 'Notifikasi', 'Penyimpanan dan data', 'Bantuan'].map((r) => (
          <Row key={r} label={r} hi={r === 'Privasi' && f > tapPriv - 10 && f < tapPriv + 6 ? 1 : 0} />
        ))}
      </AbsoluteFill>
      <AbsoluteFill style={{ top: 70, transform: `translateX(${(1 - slide) * 1080}px)` }}>
        <SettingsHeader title="Privasi" />
        <Row label="Terakhir dilihat & online" sub="Semua orang" />
        <Row label="Foto profil" sub="Semua orang" />
        <Row label="Info" sub="Semua orang" />
        <Row label="Status" sub="Kontak saya" />
        <Row label="Laporan dibaca" sub="Jika dimatikan, Anda tidak bisa melihat laporan dibaca pengguna lain" hi={hi}
          right={<Toggle on p={tp} />} />
      </AbsoluteFill>
      <Tap x={300} y={70 + 150 + 112 * 1 + 56} at={tapPriv} />
      {off !== undefined && <Tap x={950} y={1010} at={off} />}
    </AbsoluteFill>
  );
};

// laporan dibaca mati: dia sudah baca, tapi centangmu tetap abu-abu
const SceneReadGrey: React.FC<{ eye: number }> = ({ eye }) => {
  const e = useSp(eye, 12);
  return (
    <Phone>
      <ChatHeader name="Dia" sub="online" />
      <div style={{ paddingTop: 260 }}>
        <Bubble text="Udah dibaca belum?" ticks={{ n: 2, color: GREY }} />
      </div>
      <div style={{ position: 'absolute', top: 640, left: 540, transform: `translateX(-50%) scale(${e})`, background: '#111',
        color: '#fff', borderRadius: 24, padding: '22px 34px', fontFamily: FONT, fontWeight: 800, fontSize: 52, whiteSpace: 'nowrap' }}>
        Sudah dibaca, <span style={{ color: '#bbb' }}>tetap abu-abu</span>
      </div>
      <InputBar />
    </Phone>
  );
};

const SceneHarga: React.FC = () => {
  const p = useSp(0, 10);
  return (
    <Phone>
      <ChatHeader name="Dia" sub="online" />
      <div style={{ paddingTop: 260 }}><Bubble text="Udah dibaca belum?" ticks={{ n: 2, color: GREY }} /></div>
      <Dim p={p} />
      <Banner text="TAPI ADA HARGANYA" p={p} top={760} size={84} />
    </Phone>
  );
};

// sisi si dia: pesannya ke orang lain juga tidak pernah biru
const SceneHisSide: React.FC = () => {
  const f = useCurrentFrame();
  const a = useSp(4), b = useSp(16);
  const q = useSp(40, 10);
  return (
    <Phone>
      <ChatHeader name="Kamu" color="#2e86de" />
      <div style={{ position: 'absolute', top: 92, right: 40, background: YEL, color: '#111', fontFamily: FONT, fontWeight: 800,
        fontSize: 30, padding: '6px 16px', borderRadius: 10 }}>HP si dia</div>
      <div style={{ paddingTop: 240 }}>
        <Bubble text="Iya udah kubaca kok" ticks={{ n: 2, color: GREY }} p={a} time="18.31" />
        <Bubble text="Kamu udah baca belum?" ticks={{ n: 2, color: GREY }} p={b} time="18.32" />
      </div>
      <div style={{ position: 'absolute', top: 720, left: 540, transform: `translateX(-50%) scale(${q})`, background: '#fff',
        borderRadius: 26, padding: '24px 34px', fontFamily: FONT, fontWeight: 800, fontSize: 50, color: '#111', textAlign: 'center',
        boxShadow: '0 10px 30px rgba(0,0,0,0.2)', width: 900, boxSizing: 'border-box' }}>
        Dia juga <span style={{ color: RED }}>nggak bisa lihat</span><br />centang biru orang lain
      </div>
      {f < 0 && null}
      <InputBar />
    </Phone>
  );
};

const SceneGroup: React.FC = () => {
  const a = useSp(0), b = useSp(10), l = useSp(26, 11);
  return (
    <Phone>
      <ChatHeader name="Grup Keluarga" sub="Ibu, Kakak, Kamu" color="#16a085" />
      <div style={{ paddingTop: 260 }}>
        <Bubble mine={false} sender="Ibu" text="Nanti malam kumpul ya" p={a} time="18.20" />
        <Bubble text="Siap, Bu!" ticks={{ n: 2, color: BLUE }} p={b} time="18.21" />
      </div>
      <Banner text="GRUP: TETAP BIRU" p={l} color={BLUE} top={1050} size={72} />
      <InputBar />
    </Phone>
  );
};

const ScenePoll: React.FC = () => {
  const a = useSp(0), b = useSp(8), c = useSp(14);
  const card = (p: number): React.CSSProperties => ({ opacity: p, transform: `translateY(${(1 - p) * 60}px)` });
  return (
    <AbsoluteFill style={{ background: '#0f1a18' }}>
      <div style={{ position: 'absolute', top: 360, left: 90, width: 900, boxSizing: 'border-box', ...card(a), background: '#fff',
        borderRadius: 34, padding: '40px', fontFamily: FONT, color: '#111' }}>
        <div style={{ fontSize: 38, color: '#666', fontWeight: 600 }}>Laporan dibaca</div>
        <div style={{ fontSize: 64, fontWeight: 800, marginTop: 10 }}>Kamu tim mana?</div>
      </div>
      <div style={{ position: 'absolute', top: 720, left: 90, width: 900, display: 'flex', gap: 30 }}>
        {[['TIM NYALAIN', '#25A366', b], ['TIM MATIIN', '#5f6b75', c]].map(([t, col, p]) => (
          <div key={t as string} style={{ flex: 1, ...card(p as number), background: col as string, color: '#fff', fontFamily: FONT,
            fontWeight: 800, fontSize: 50, textAlign: 'center', padding: '34px 0', borderRadius: 26 }}>{t as string}</div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const SceneFollow: React.FC<{ tap: number }> = ({ tap }) => {
  const f = useCurrentFrame();
  const a = useSp(0);
  const pressed = f >= tap;
  const press = interpolate(f, [tap - 4, tap, tap + 6], [1, 0.9, 1], clamp);
  return (
    <AbsoluteFill style={{ background: '#0f1a18' }}>
      <div style={{ position: 'absolute', left: 90, top: 380, width: 900, boxSizing: 'border-box', opacity: a,
        transform: `scale(${interpolate(a, [0, 1], [0.85, 1])})`, background: '#16181d', border: '2px solid #2c313a',
        borderRadius: 40, padding: 44, fontFamily: FONT, color: '#fff', display: 'flex', alignItems: 'center', gap: 30 }}>
        <div style={{ width: 150, height: 150, borderRadius: 999, background: RED, fontWeight: 800, fontSize: 84,
          display: 'flex', alignItems: 'center', justifyContent: 'center' }}>C</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 800, fontSize: 56 }}>Cetakinds</div>
          <div style={{ fontWeight: 500, fontSize: 34, color: '#b8bec8', marginTop: 6 }}>1 "kok bisa" tiap hari</div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 240, top: 720, width: 600, transform: `scale(${press})`,
        background: pressed ? '#3a3f48' : RED, color: '#fff', fontFamily: FONT, fontWeight: 800, fontSize: 64,
        textAlign: 'center', padding: '34px 0', borderRadius: 999 }}>{pressed ? 'DIIKUTI' : 'IKUTI'}</div>
      <Tap x={640} y={790} at={tap} />
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------- susunan
type Sc = { from: number; to: number; el: (dur: number) => React.ReactNode };
const SCENES: Sc[] = [
  { from: 0, to: sec(2.83), el: () => <SceneOpen /> },
  { from: sec(2.83), to: sec(5.03), el: () => <SceneOpen stamp={sec(3.47) - sec(2.83)} /> },
  { from: sec(5.03), to: sec(13.23), el: () => <SceneTicks t2={sec(7.63) - sec(5.03)} t3={sec(10.57) - sec(5.03)} /> },
  { from: sec(13.23), to: sec(15.67), el: () => <SceneSwitch off={sec(14.73) - sec(13.23)} /> },
  { from: sec(15.67), to: sec(18.97), el: (d) => <SceneSettings tapPriv={sec(16.6) - sec(15.67)} hiLap={sec(17.63) - sec(15.67)} dur={d} /> },
  { from: sec(18.97), to: sec(20.43), el: (d) => <SceneSettings tapPriv={-30} hiLap={0} off={sec(19.23) - sec(18.97)} dur={d} /> },
  { from: sec(20.43), to: sec(23.03), el: () => <SceneReadGrey eye={sec(21.53) - sec(20.43)} /> },
  { from: sec(23.03), to: sec(24.43), el: () => <SceneHarga /> },
  { from: sec(24.43), to: sec(27.03), el: () => <SceneHisSide /> },
  { from: sec(27.03), to: sec(28.97), el: () => <SceneGroup /> },
  { from: sec(28.97), to: sec(32.33), el: () => <ScenePoll /> },
  { from: sec(32.33), to: sec(36.67), el: () => <SceneFollow tap={sec(32.6) - sec(32.33)} /> },
  { from: sec(36.67), to: D.total, el: () => <SceneOpen /> },
];

const Hook: React.FC = () => {
  const f = useCurrentFrame();
  const op = interpolate(f, [0, 2, sec(2.6), sec(2.83)], [1, 1, 1, 0], clamp);
  const op2 = interpolate(f, [sec(36.67), sec(36.8)], [0, 1], clamp);
  const o = Math.max(op, op2);
  if (o <= 0) return null;
  return <Banner text="CENTANG ABU-ABU TERUS?" p={o} color="#111" top={760} size={70} />;
};

export const WaChat: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {SCENES.map((s, i) => (
        <Sequence key={i} from={s.from} durationInFrames={Math.max(1, s.to - s.from)} layout="none">
          <AbsoluteFill>{s.el(s.to - s.from)}</AbsoluteFill>
        </Sequence>
      ))}
      {SCENES.slice(1).map((s, i) => {
        const o = interpolate(f, [s.from - 1, s.from, s.from + 4], [0, 0.3, 0], clamp);
        return o > 0 ? <AbsoluteFill key={i} style={{ background: '#fff', opacity: o }} /> : null;
      })}
      <Hook />
      <Caption />
      <Chip text="Sumber: Pusat Bantuan WhatsApp · Cara Memeriksa Laporan Dibaca" from={sec(5.03)} dur={sec(8)} />
      <Chip text="Sumber: Pusat Bantuan WhatsApp · Laporan dibaca" from={sec(15.67)} dur={sec(13.3)} />
      <div style={{ position: 'absolute', right: 40, bottom: 30, color: '#fff', opacity: 0.55, fontFamily: FONT, fontWeight: 800,
        fontSize: 34, textShadow: '0 2px 6px #000' }}>cetakinds</div>
    </AbsoluteFill>
  );
};
